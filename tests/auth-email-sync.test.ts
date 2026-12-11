import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockSendMail = vi.hoisted(() => vi.fn());
const mockCreateTransport = vi.hoisted(() =>
  vi.fn((...args: unknown[]) => {
    void args;
    return { sendMail: mockSendMail };
  })
);

const mockPrisma = vi.hoisted(() => ({
  $transaction: vi.fn(),
  user: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  account: {
    create: vi.fn(),
  },
  emailVerificationOtp: {
    deleteMany: vi.fn(),
    create: vi.fn(),
  },
  product: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
  },
  productVariant: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
  },
  cartItem: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    upsert: vi.fn(),
    deleteMany: vi.fn(),
  },
  wishlistItem: {
    findMany: vi.fn(),
    upsert: vi.fn(),
    deleteMany: vi.fn(),
  },
  address: {
    findFirst: vi.fn(),
  },
}));

const mockGetServerAuthSession = vi.hoisted(() => vi.fn());
const mockCheckRateLimit = vi.hoisted(() => vi.fn());
const mockLogActivityEvent = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const mockSignOut = vi.hoisted(() => vi.fn());
const mockRedirect = vi.hoisted(() =>
  vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  })
);

vi.mock('nodemailer', () => ({
  default: {
    createTransport: mockCreateTransport,
  },
}));
vi.mock('@/lib/prisma', () => ({ default: mockPrisma }));
vi.mock('@/lib/auth', () => ({ getServerAuthSession: mockGetServerAuthSession }));
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: mockCheckRateLimit }));
vi.mock('@/lib/events', () => ({ logActivityEvent: mockLogActivityEvent }));
vi.mock('@/lib/auth-client', () => ({
  useSession: () => ({ data: null, isPending: false }),
  signOut: mockSignOut,
}));
vi.mock('next/navigation', () => ({
  redirect: mockRedirect,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import { sendPasswordResetOtpEmail } from '@/lib/email';
import { POST as registerPOST } from '@/app/api/account/register/route';
import { GET as syncGET, POST as syncPOST } from '@/app/api/account/sync/route';
import { POST as cartPOST, PATCH as cartPATCH, DELETE as cartDELETE } from '@/app/api/account/cart/route';
import { POST as wishlistPOST, DELETE as wishlistDELETE } from '@/app/api/account/wishlist/route';
import { GET as profileGET, PATCH as profilePATCH } from '@/app/api/account/profile/route';
import { GET as addressGET } from '@/app/api/account/address/route';
import {
  AUTH_USER_STORAGE_KEY,
  CART_STORAGE_KEY,
  CHECKOUT_DRAFT_KEY,
  WISHLIST_STORAGE_KEY,
  setActiveAuthUserId,
} from '@/lib/account-session';
import { useCartStore } from '@/store/cart-store';
import { useWishlistStore } from '@/store/wishlist-store';
import { clearClientAccountState, performClientSignOut } from '@/lib/client-logout';
import { signOut } from '@/lib/auth-client';

const OID_USER = '507f1f77bcf86cd799439011';
const OID_PROD = '507f1f77bcf86cd799439012';
const OID_VAR = '507f1f77bcf86cd799439013';

function makeReq(url: string, method: string, body?: unknown) {
  return new Request(url, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe('Email Resilience, Auth UI Flows, Logout Wipe & Cross-Device Account Sync', () => {
  const origEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckRateLimit.mockResolvedValue({ success: true, remaining: 4, resetAt: Date.now() + 60_000 });
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof mockPrisma) => Promise<unknown>) =>
      cb(mockPrisma)
    );
  });

  afterEach(() => {
    process.env = { ...origEnv };
    vi.unstubAllGlobals();
  });

  describe('Email dispatch resilience', () => {
    it('strips surrounding quotes from SMTP credentials and retries Gmail STARTTLS 587 on connection timeout', async () => {
      const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
      process.env.SMTP_USER = '"gallery@kcartworks.test"';
      process.env.SMTP_PASS = '"abcd efgh ijkl mnop"';
      delete process.env.SMTP_HOST;

      const timeoutErr = Object.assign(new Error('Connection timeout'), { code: 'ETIMEDOUT' });
      mockSendMail.mockRejectedValueOnce(timeoutErr).mockResolvedValueOnce({ messageId: 'ok_587' });

      await sendPasswordResetOtpEmail({ email: 'patron@example.com', otp: '123456' });

      expect(mockCreateTransport).toHaveBeenCalledTimes(2);
      expect(mockCreateTransport.mock.calls[0][0]).toMatchObject({
        service: 'gmail',
        auth: { user: 'gallery@kcartworks.test', pass: 'abcdefghijklmnop' },
      });
      expect(mockCreateTransport.mock.calls[1][0]).toMatchObject({
        host: 'smtp.gmail.com',
        port: 587,
        secure: false,
      });
      logSpy.mockRestore();
    });

    it('falls back to Resend HTTP API when SMTP credentials are absent and RESEND_API_KEY is set', async () => {
      const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
      delete process.env.SMTP_USER;
      delete process.env.SMTP_PASS;
      process.env.RESEND_API_KEY = '"re_test_123"';

      const mockFetch = vi.fn().mockResolvedValue({ ok: true, text: async () => '' });
      vi.stubGlobal('fetch', mockFetch);

      await sendPasswordResetOtpEmail({ email: 'patron@example.com', otp: '654321' });

      expect(mockCreateTransport).not.toHaveBeenCalled();
      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.resend.com/emails',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({ Authorization: 'Bearer re_test_123' }),
        })
      );
      logSpy.mockRestore();
    });

    it('rolls back unverified user and OTP if initial registration email dispatch fails', async () => {
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      process.env.SMTP_USER = 'gallery@kcartworks.test';
      process.env.SMTP_PASS = 'secret';

      mockPrisma.user.findUnique.mockResolvedValueOnce(null);
      mockPrisma.user.create.mockResolvedValueOnce({ id: OID_USER, email: 'patron@example.com' });
      mockPrisma.account.create.mockResolvedValueOnce({ id: 'acc_1' });
      mockPrisma.emailVerificationOtp.deleteMany.mockResolvedValue({ count: 1 });
      mockPrisma.emailVerificationOtp.create.mockResolvedValueOnce({ id: 'otp_1' });
      mockPrisma.user.delete.mockResolvedValueOnce({ id: OID_USER });
      mockSendMail.mockRejectedValueOnce(new Error('SMTP Auth Failed'));

      const res = await registerPOST(
        makeReq('http://localhost/api/account/register', 'POST', {
          name: 'Radha',
          email: 'patron@example.com',
          phone: '9876543210',
          password: 'Password123',
        })
      );

      expect(res.status).toBe(500);
      expect(mockPrisma.user.delete).toHaveBeenCalledWith({ where: { id: OID_USER } });
      expect(mockLogActivityEvent).not.toHaveBeenCalled();
      errSpy.mockRestore();
    });
  });

  describe('Auth UI requirements', () => {
    it('register page does not show Account Created confirmation before OTP and redirects straight to verifyEmail', () => {
      const source = fs.readFileSync(
        path.join(process.cwd(), 'src/app/(shop)/account/register/page.tsx'),
        'utf8'
      );
      expect(source).not.toContain('Account Created');
      expect(source).toContain('router.push(PATHS.account.verifyEmail(');
    });

    it('verify-email page locks the initial email with readOnly and shows confirmation only after verification', () => {
      const source = fs.readFileSync(
        path.join(process.cwd(), 'src/app/(shop)/account/verify-email/page.tsx'),
        'utf8'
      );
      expect(source).toContain('readOnly={isEmailLocked}');
      expect(source).toContain('aria-readonly={isEmailLocked || undefined}');
      expect(source).toContain('Account Created &amp; Email Verified');
    });

    it('forgot-password page omits the 1. Email / 2. Code / 3. Reset step indicator', () => {
      const source = fs.readFileSync(
        path.join(process.cwd(), 'src/app/(shop)/account/forgot-password/page.tsx'),
        'utf8'
      );
      expect(source).not.toContain('1. Email');
      expect(source).not.toContain('2. Code');
      expect(source).not.toContain('3. Reset');
      expect(source).not.toContain('Password Reset Progress');
    });
  });

  describe('Account Cart, Wishlist & Profile DB Sync + Logout Wipe', () => {
    it('enforces auth on sync/cart/wishlist/profile APIs and hydrates cross-device cart & wishlist on login', async () => {
      mockGetServerAuthSession.mockResolvedValueOnce(null);
      expect((await syncGET()).status).toBe(401);

      mockGetServerAuthSession.mockResolvedValueOnce({ user: { id: OID_USER } });
      mockPrisma.productVariant.findMany.mockResolvedValueOnce([
        { id: OID_VAR, productId: OID_PROD, stock: 5, product: { id: OID_PROD, status: 'ACTIVE' } },
      ]);
      mockPrisma.cartItem.findUnique.mockResolvedValueOnce({ id: 'ci_1', quantity: 1 });
      mockPrisma.cartItem.upsert.mockResolvedValueOnce({ id: 'ci_1' });
      mockPrisma.product.findMany.mockResolvedValueOnce([{ id: OID_PROD }]);
      mockPrisma.wishlistItem.upsert.mockResolvedValueOnce({ id: 'wi_1' });
      mockPrisma.cartItem.findMany.mockResolvedValueOnce([
        {
          id: 'ci_1',
          productId: OID_PROD,
          variantId: OID_VAR,
          quantity: 3,
          product: {
            title: 'Kamal Talai Pichwai',
            slug: 'kamal-talai-pichwai',
            status: 'ACTIVE',
            images: [{ url: '/artworks/kamal.jpg' }],
          },
          variant: {
            size: '24 x 36 in',
            frame: 'Teak Frame',
            price: 150000,
            mrp: 180000,
            stock: 5,
          },
        },
      ]);
      mockPrisma.wishlistItem.findMany.mockResolvedValueOnce([
        {
          id: 'wi_1',
          productId: OID_PROD,
          product: {
            title: 'Kamal Talai Pichwai',
            slug: 'kamal-talai-pichwai',
            status: 'ACTIVE',
            defaultPrice: 150000,
            images: [{ url: '/artworks/kamal.jpg' }],
            variants: [{ price: 150000 }],
          },
        },
      ]);

      const syncRes = await syncPOST(
        makeReq('http://localhost/api/account/sync', 'POST', {
          cartItems: [{ productId: OID_PROD, variantId: OID_VAR, quantity: 2 }],
          wishlistProductIds: [OID_PROD],
        })
      );
      expect(syncRes.status).toBe(200);
      const syncData = await syncRes.json();
      expect(syncData.cartItems).toHaveLength(1);
      expect(syncData.cartItems[0]).toMatchObject({
        id: `${OID_PROD}-${OID_VAR}`,
        quantity: 3,
        maxStock: 5,
      });
      expect(syncData.wishlistItems).toHaveLength(1);
      expect(syncData.wishlistItems[0].productId).toBe(OID_PROD);
    });

    it('persists cart, wishlist, and personal profile updates to MongoDB', async () => {
      mockGetServerAuthSession.mockResolvedValue({ user: { id: OID_USER } });

      mockPrisma.productVariant.findUnique.mockResolvedValue({
        id: OID_VAR,
        productId: OID_PROD,
        stock: 4,
        product: { id: OID_PROD, status: 'ACTIVE' },
      });
      mockPrisma.cartItem.findUnique.mockResolvedValueOnce(null);
      mockPrisma.cartItem.upsert.mockResolvedValueOnce({ id: 'ci_1', quantity: 2 });

      const addCartRes = await cartPOST(
        makeReq('http://localhost/api/account/cart', 'POST', {
          productId: OID_PROD,
          variantId: OID_VAR,
          quantity: 2,
        })
      );
      expect(addCartRes.status).toBe(200);
      expect((await addCartRes.json()).quantity).toBe(2);

      const patchCartRes = await cartPATCH(
        makeReq('http://localhost/api/account/cart', 'PATCH', {
          variantId: OID_VAR,
          quantity: 99,
        })
      );
      expect(patchCartRes.status).toBe(200);
      expect((await patchCartRes.json()).quantity).toBe(4);

      const delCartRes = await cartDELETE(
        makeReq(`http://localhost/api/account/cart?variantId=${OID_VAR}`, 'DELETE')
      );
      expect(delCartRes.status).toBe(200);
      expect(mockPrisma.cartItem.deleteMany).toHaveBeenCalledWith({
        where: { userId: OID_USER, variantId: OID_VAR },
      });

      mockPrisma.product.findUnique.mockResolvedValueOnce({ id: OID_PROD, status: 'ACTIVE' });
      mockPrisma.wishlistItem.upsert.mockResolvedValueOnce({ id: 'wi_1' });
      const addWishRes = await wishlistPOST(
        makeReq('http://localhost/api/account/wishlist', 'POST', { productId: OID_PROD })
      );
      expect(addWishRes.status).toBe(200);

      const delWishRes = await wishlistDELETE(
        makeReq('http://localhost/api/account/wishlist?all=true', 'DELETE')
      );
      expect(delWishRes.status).toBe(200);
      expect(mockPrisma.wishlistItem.deleteMany).toHaveBeenCalledWith({
        where: { userId: OID_USER },
      });

      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: OID_USER,
        name: 'Radha',
        email: 'radha@example.com',
        phone: '9876543210',
        emailVerified: true,
      });
      expect((await profileGET()).status).toBe(200);

      mockPrisma.user.update.mockResolvedValueOnce({
        id: OID_USER,
        name: 'Radha Sharma',
        email: 'radha@example.com',
        phone: '9876543211',
        emailVerified: true,
      });
      const patchProfRes = await profilePATCH(
        makeReq('http://localhost/api/account/profile', 'PATCH', {
          name: 'Radha Sharma',
          phone: '+91 98765-43211',
        })
      );
      expect(patchProfRes.status).toBe(200);
      expect(mockPrisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: OID_USER },
          data: { name: 'Radha Sharma', phone: '9876543211' },
        })
      );
    });

    it('clears all local cart, wishlist, and checkout draft state on logout without deleting server records', () => {
      const lsMap = new Map<string, string>();
      const ssMap = new Map<string, string>();
      const makeStorage = (m: Map<string, string>) => ({
        getItem: (k: string) => m.get(k) ?? null,
        setItem: (k: string, v: string) => m.set(k, v),
        removeItem: (k: string) => m.delete(k),
        clear: () => m.clear(),
        key: (i: number) => Array.from(m.keys())[i] ?? null,
        get length() {
          return m.size;
        },
      });
      const localStorage = makeStorage(lsMap);
      const sessionStorage = makeStorage(ssMap);
      vi.stubGlobal('window', { localStorage, sessionStorage });
      vi.stubGlobal('localStorage', localStorage);
      vi.stubGlobal('sessionStorage', sessionStorage);

      setActiveAuthUserId(OID_USER);
      localStorage.setItem(CART_STORAGE_KEY, '{"state":{"items":[{}]}}');
      localStorage.setItem(WISHLIST_STORAGE_KEY, '{"state":{"items":[{}]}}');
      sessionStorage.setItem(CHECKOUT_DRAFT_KEY, '{"customerName":"Radha"}');
      sessionStorage.setItem('art_session_id', 'sess_abc');

      useCartStore.getState().hydrateItems([
        {
          id: `${OID_PROD}-${OID_VAR}`,
          productId: OID_PROD,
          variantId: OID_VAR,
          title: 'Test Pichwai',
          slug: 'test-pichwai',
          image: '/placeholder-artwork.svg',
          size: '18x24',
          frame: 'Teak',
          price: 100000,
          quantity: 2,
          maxStock: 5,
        },
      ]);
      useWishlistStore.getState().hydrateItems([
        {
          productId: OID_PROD,
          title: 'Test Pichwai',
          slug: 'test-pichwai',
          price: 100000,
          image: '/placeholder-artwork.svg',
        },
      ]);

      expect(useCartStore.getState().items).toHaveLength(1);
      expect(useWishlistStore.getState().items).toHaveLength(1);

      clearClientAccountState();

      expect(useCartStore.getState().items).toHaveLength(0);
      expect(useWishlistStore.getState().items).toHaveLength(0);
      expect(lsMap.has(AUTH_USER_STORAGE_KEY)).toBe(false);
      expect(lsMap.has(CART_STORAGE_KEY)).toBe(false);
      expect(lsMap.has(WISHLIST_STORAGE_KEY)).toBe(false);
      expect(ssMap.has(CHECKOUT_DRAFT_KEY)).toBe(false);
      expect(ssMap.has('art_session_id')).toBe(false);
      // Must NOT issue DB delete when logging out
      expect(mockPrisma.cartItem.deleteMany).not.toHaveBeenCalled();
      expect(mockPrisma.wishlistItem.deleteMany).not.toHaveBeenCalled();
    });

    it('blocks all account endpoints (401), clears state via performClientSignOut, redirects profile/orders when logged out, and restores full account data on a different browser', async () => {
      const lsMap = new Map<string, string>();
      const ssMap = new Map<string, string>();
      const makeStorage = (m: Map<string, string>) => ({
        getItem: (k: string) => m.get(k) ?? null,
        setItem: (k: string, v: string) => m.set(k, v),
        removeItem: (k: string) => m.delete(k),
        clear: () => m.clear(),
        key: (i: number) => Array.from(m.keys())[i] ?? null,
        get length() {
          return m.size;
        },
      });
      const localStorage = makeStorage(lsMap);
      const sessionStorage = makeStorage(ssMap);
      const fakeWindow = { localStorage, sessionStorage, location: { href: '/account/profile' } };
      vi.stubGlobal('window', fakeWindow);
      vi.stubGlobal('localStorage', localStorage);
      vi.stubGlobal('sessionStorage', sessionStorage);

      // 1) Populate browser state as logged-in user
      setActiveAuthUserId(OID_USER);
      localStorage.setItem(CART_STORAGE_KEY, '{"state":{"items":[{"id":"x"}]}}');
      localStorage.setItem(WISHLIST_STORAGE_KEY, '{"state":{"items":[{"productId":"x"}]}}');
      sessionStorage.setItem(CHECKOUT_DRAFT_KEY, '{"customerName":"Radha","customerEmail":"radha@example.com"}');
      sessionStorage.setItem('art_session_id', 'sess_123');
      useCartStore.getState().hydrateItems([
        {
          id: `${OID_PROD}-${OID_VAR}`,
          productId: OID_PROD,
          variantId: OID_VAR,
          title: 'Shreenathji Pichwai',
          slug: 'shreenathji-pichwai',
          image: '/artworks/pichwai.jpg',
          size: '24 x 36 in',
          frame: 'Teak',
          price: 150000,
          quantity: 1,
          maxStock: 4,
        },
      ]);
      useWishlistStore.getState().hydrateItems([
        {
          productId: OID_PROD,
          title: 'Shreenathji Pichwai',
          slug: 'shreenathji-pichwai',
          price: 150000,
          image: '/artworks/pichwai.jpg',
        },
      ]);

      // 2) Trigger performClientSignOut and execute onSuccess callback
      mockSignOut.mockImplementationOnce(({ fetchOptions }: { fetchOptions?: { onSuccess?: () => void } }) => {
        fetchOptions?.onSuccess?.();
      });
      performClientSignOut();

      expect(signOut).toHaveBeenCalledTimes(1);
      expect(fakeWindow.location.href).toBe('/');
      expect(useCartStore.getState().items).toHaveLength(0);
      expect(useCartStore.getState().getItemCount()).toBe(0);
      expect(useWishlistStore.getState().items).toHaveLength(0);
      expect(lsMap.size).toBe(0);
      expect(ssMap.size).toBe(0);

      // 3) After logout, all account APIs reject unregistered access with 401
      mockGetServerAuthSession.mockResolvedValue(null);
      expect((await syncGET()).status).toBe(401);
      expect((await syncPOST(makeReq('http://localhost/api/account/sync', 'POST', {}))).status).toBe(401);
      expect(
        (
          await cartPOST(
            makeReq('http://localhost/api/account/cart', 'POST', {
              productId: OID_PROD,
              variantId: OID_VAR,
              quantity: 1,
            })
          )
        ).status
      ).toBe(401);
      expect((await wishlistPOST(makeReq('http://localhost/api/account/wishlist', 'POST', { productId: OID_PROD }))).status).toBe(401);
      expect((await profileGET()).status).toBe(401);
      expect((await addressGET()).status).toBe(401);

      // 4) Protected RSC pages (/account/profile, /account/orders) redirect to login when logged out
      const { default: CustomerProfilePage } = await import('@/app/(shop)/account/profile/page');
      const { default: CustomerOrdersPage } = await import('@/app/(shop)/account/orders/page');
      await expect(CustomerProfilePage()).rejects.toThrow('NEXT_REDIRECT:/account/login?callbackUrl=%2Faccount%2Fprofile');
      await expect(CustomerOrdersPage()).rejects.toThrow('NEXT_REDIRECT:/account/login?callbackUrl=%2Faccount%2Forders');

      // 5) Logging in on a brand-new browser/device (empty local storage) restores cart, wishlist, personal details, and address
      mockGetServerAuthSession.mockResolvedValue({ user: { id: OID_USER } });
      mockPrisma.cartItem.findMany.mockResolvedValueOnce([
        {
          id: 'ci_restored',
          productId: OID_PROD,
          variantId: OID_VAR,
          quantity: 2,
          product: {
            title: 'Shreenathji Pichwai',
            slug: 'shreenathji-pichwai',
            status: 'ACTIVE',
            images: [{ url: '/artworks/pichwai.jpg' }],
          },
          variant: {
            size: '24 x 36 in',
            frame: 'Teak',
            price: 150000,
            mrp: null,
            stock: 4,
          },
        },
      ]);
      mockPrisma.wishlistItem.findMany.mockResolvedValueOnce([
        {
          id: 'wi_restored',
          productId: OID_PROD,
          product: {
            title: 'Shreenathji Pichwai',
            slug: 'shreenathji-pichwai',
            status: 'ACTIVE',
            defaultPrice: 150000,
            images: [{ url: '/artworks/pichwai.jpg' }],
            variants: [{ price: 150000 }],
          },
        },
      ]);
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: OID_USER,
        name: 'Radha Sharma',
        email: 'radha@example.com',
        phone: '9876543211',
        emailVerified: true,
      });
      mockPrisma.address.findFirst.mockResolvedValueOnce({
        id: 'addr_1',
        name: 'Radha Sharma',
        phone: '9876543211',
        addressLine1: '12 Temple Road',
        addressLine2: null,
        landmark: null,
        city: 'Nathdwara',
        state: 'Rajasthan',
        postalCode: '313301',
        isDefault: true,
      });

      const device2Sync = await syncPOST(
        makeReq('http://localhost/api/account/sync', 'POST', { cartItems: [], wishlistProductIds: [] })
      );
      const device2SyncJson = await device2Sync.json();
      expect(device2Sync.status).toBe(200);
      expect(device2SyncJson.cartItems).toHaveLength(1);
      expect(device2SyncJson.cartItems[0].quantity).toBe(2);
      expect(device2SyncJson.wishlistItems).toHaveLength(1);

      const device2Profile = await (await profileGET()).json();
      expect(device2Profile.user).toMatchObject({
        name: 'Radha Sharma',
        email: 'radha@example.com',
        phone: '9876543211',
      });

      const device2Address = await (await addressGET()).json();
      expect(device2Address.address).toMatchObject({
        city: 'Nathdwara',
        postalCode: '313301',
      });
    });
  });
});
