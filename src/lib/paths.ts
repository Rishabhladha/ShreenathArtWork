/**
 * KC Art - Centralized Path & Navigation System
 *
 * Provides a single, type-safe source of truth for all application URLs,
 * query parameters, navigation breadcrumbs, and API endpoints.
 * Replaces scattered magic strings with autocompleted, refactor-safe functions.
 */

export interface CatalogFilterParams {
  category?: string;
  search?: string;
  sort?: 'newest' | 'price-asc' | 'price-desc' | string;
  page?: number | string;
  minPrice?: number | string;
  maxPrice?: number | string;
  inStock?: boolean | string;
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
  isCurrent?: boolean;
}

/**
 * Builds a query string from a key-value object, stripping out empty/null/undefined values.
 */
export function buildQueryString(params: Record<string, unknown>): string {
  const searchParams = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value));
    }
  }

  const qs = searchParams.toString();
  return qs ? `?${qs}` : '';
}

/**
 * Main application routes and path generators
 */
export const PATHS = {
  // Public Storefront
  home: '/',
  
  catalog: (filters?: CatalogFilterParams): string => {
    if (!filters) return '/catalog';
    return `/catalog${buildQueryString(filters as Record<string, unknown>)}`;
  },

  category: (categorySlug: string): string => {
    return `/catalog?category=${encodeURIComponent(categorySlug)}`;
  },

  product: (slug: string): string => {
    return `/product/${encodeURIComponent(slug)}`;
  },

  customOrder: '/custom-order',
  cart: '/cart',
  checkout: '/checkout',
  checkoutSimulator: (params?: {
    orderId: string;
    orderNumber: string;
    providerOrderId: string;
    amount: number | string;
  }): string => {
    if (!params) return '/checkout/simulator';
    return `/checkout/simulator${buildQueryString({
      orderId: params.orderId,
      orderNumber: params.orderNumber,
      providerOrderId: params.providerOrderId,
      amount: params.amount,
    })}`;
  },

  orderConfirmed: (orderNumber: string): string => {
    return `/checkout/order-confirmed?orderNumber=${encodeURIComponent(orderNumber)}`;
  },

  // Customer Account
  account: {
    root: '/account/profile',
    login: (callbackUrl?: string): string => {
      if (!callbackUrl) return '/account/login';
      return `/account/login?callbackUrl=${encodeURIComponent(callbackUrl)}`;
    },
    profile: '/account/profile',
    orders: '/account/orders',
    orderDetail: (id: string): string => `/account/orders/${encodeURIComponent(id)}`,
    wishlist: '/account/wishlist',
    forgotPassword: '/account/forgot-password',
    register: '/account/register',
    verifyEmail: (email?: string, callbackUrl?: string): string => {
      const params: Record<string, string> = {};
      if (email) params.email = email;
      if (callbackUrl) params.callbackUrl = callbackUrl;
      return `/account/verify-email${buildQueryString(params)}`;
    },
  },

  // Information & Legal
  info: {
    about: '/about',
    contact: '/contact',
    faq: '/faq',
    shippingReturns: '/shipping-returns',
    privacy: '/privacy',
    terms: '/terms',
  },

  // Admin Portal
  admin: {
    dashboard: '/admin',
    login: (callbackUrl?: string, error?: string): string => {
      const params: Record<string, string> = {};
      if (callbackUrl) params.callbackUrl = callbackUrl;
      if (error) params.error = error;
      return `/admin/login${buildQueryString(params)}`;
    },
    products: '/admin/products',
    productNew: '/admin/products/new',
    productEdit: (id: string): string => `/admin/products/${encodeURIComponent(id)}`,
    categories: '/admin/categories',
    orders: '/admin/orders',
    orderDetail: (id: string): string => `/admin/orders/${encodeURIComponent(id)}`,
    customers: '/admin/customers',
    coupons: '/admin/coupons',
    enquiries: '/admin/enquiries',
    settings: '/admin/settings',
    auditLog: '/admin/audit-log',
  },

  // API Endpoints
  api: {
    auth: {
      resetPassword: {
        sendOtp: '/api/auth/reset-password/send-otp',
        verifyOtp: '/api/auth/reset-password/verify-otp',
        reset: '/api/auth/reset-password/reset',
      },
      verifyEmail: {
        sendOtp: '/api/auth/verify-email/send-otp',
        verifyOtp: '/api/auth/verify-email/verify-otp',
      },
    },
    account: {
      register: '/api/account/register',
      sync: '/api/account/sync',
      cart: '/api/account/cart',
      wishlist: '/api/account/wishlist',
      profile: '/api/account/profile',
      address: '/api/account/address',
    },
    activity: '/api/activity',
    contact: '/api/contact',
    customOrder: '/api/custom-order',
    newsletter: '/api/newsletter',
    coupon: {
      validate: '/api/coupon/validate',
    },
    settings: '/api/settings',
    upload: '/api/upload',
    payments: {
      createOrder: '/api/payments/create-order',
      verify: '/api/payments/verify',
      fail: '/api/payments/fail',
      webhook: '/api/payments/webhook',
      simulateSignature: '/api/payments/simulate-signature',
    },
    admin: {
      products: '/api/admin/products',
      product: (id: string): string => `/api/admin/products/${encodeURIComponent(id)}`,
      categories: '/api/admin/categories',
      order: (id: string): string => `/api/admin/orders/${encodeURIComponent(id)}`,
      coupons: '/api/admin/coupons',
      enquiries: '/api/admin/enquiries',
      customer: (id: string): string => `/api/admin/customers/${encodeURIComponent(id)}`,
      settings: '/api/admin/settings',
    },
  },
} as const;

/**
 * Determines whether a given navigation item is currently active.
 *
 * @param currentPathname - Current pathname from `usePathname()` or `request.nextUrl.pathname`
 * @param targetPath - The target URL path to compare against
 * @param exact - Whether to require an exact match (defaults to false for prefixes unless target is '/')
 */
export function isPathActive(
  currentPathname: string,
  targetPath: string,
  exact = false
): boolean {
  if (!currentPathname || !targetPath) return false;
  
  // Clean paths to ignore query strings or hashes
  const cleanCurrent = currentPathname.split('?')[0].split('#')[0];
  const cleanTarget = targetPath.split('?')[0].split('#')[0];

  if (cleanTarget === '/' || exact) {
    return cleanCurrent === cleanTarget;
  }

  return cleanCurrent === cleanTarget || cleanCurrent.startsWith(`${cleanTarget}/`);
}

/**
 * Query-aware navigation active check.
 * Preserves `isPathActive` behavior while distinguishing query-filtered routes
 * such as `/catalog` vs `/catalog?category=pichwai`.
 */
export function isNavLinkActive(
  currentPathname: string,
  currentSearchParams:
    | Pick<URLSearchParams, 'get'>
    | string
    | null
    | undefined,
  targetUrl: string,
  exact = false
): boolean {
  if (!currentPathname || !targetUrl) return false;

  const [rawTargetPath, rawTargetQuery = ''] = targetUrl.split('#')[0].split('?');
  const targetPath = rawTargetPath || '/';

  if (!isPathActive(currentPathname, targetPath, exact)) {
    return false;
  }

  const resolvedParams =
    typeof currentSearchParams === 'string'
      ? new URLSearchParams(currentSearchParams)
      : currentSearchParams;

  const targetParams = new URLSearchParams(rawTargetQuery);
  const targetEntries = Array.from(targetParams.entries());

  if (targetEntries.length > 0) {
    if (!resolvedParams) return false;
    return targetEntries.every(([key, value]) => resolvedParams.get(key) === value);
  }

  // Base `/catalog` link should not stay active when a specific `?category=` filter is active
  if (targetPath === '/catalog' && resolvedParams?.get('category')) {
    return false;
  }

  return true;
}

/**
 * Builds breadcrumb navigation trails based on the current pathname and optional metadata.
 */
export function buildProductBreadcrumbs(params: {
  productTitle: string;
  categoryName?: string;
  categorySlug?: string;
}): BreadcrumbItem[] {
  const items: BreadcrumbItem[] = [
    { label: 'Home', href: PATHS.home },
    { label: 'Catalog', href: PATHS.catalog() },
  ];

  if (params.categoryName && params.categorySlug) {
    items.push({
      label: params.categoryName,
      href: PATHS.category(params.categorySlug),
    });
  }

  items.push({
    label: params.productTitle,
    isCurrent: true,
  });

  return items;
}

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

/**
 * Validates that a redirect target is a relative same-origin path (blocks open redirects).
 */
export function getSafeRedirectUrl(url: string | null | undefined, fallback: string): string {
  if (!url || hasControlChar(url)) return fallback;
  const trimmed = url.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.startsWith('/\\')) {
    return trimmed;
  }
  return fallback;
}
