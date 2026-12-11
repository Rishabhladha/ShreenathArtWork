import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { calculateCouponDiscount, formatPrice } from '@/lib/money';
import { CART_STORAGE_KEY, syncAccountCart } from '@/lib/account-session';

export interface CartItem {
  id: string; // unique key: `${productId}-${variantId}`
  productId: string;
  variantId: string;
  title: string;
  slug: string;
  image: string;
  size: string;
  frame: string;
  price: number; // in paise
  mrp?: number | null;
  quantity: number;
  maxStock: number;
}

export interface AppliedCoupon {
  code: string;
  description?: string | null;
  discountType: 'PERCENT' | 'FLAT';
  discountValue: number;
  discountAmount: number; // in paise
  minOrderValue?: number | null;
  maxDiscount?: number | null;
}

function recalculateCoupon(
  coupon: AppliedCoupon | null,
  items: CartItem[]
): { coupon: AppliedCoupon | null; notice: string | null } {
  if (!coupon) return { coupon: null, notice: null };
  const subtotal = items.reduce((total, item) => total + item.price * item.quantity, 0);

  if (subtotal <= 0) {
    return { coupon: null, notice: null };
  }

  if (coupon.minOrderValue && subtotal < coupon.minOrderValue) {
    return {
      coupon: null,
      notice: `Coupon ${coupon.code} was removed because your subtotal dropped below the ${formatPrice(coupon.minOrderValue)} minimum.`,
    };
  }

  const newDiscount = calculateCouponDiscount(coupon, subtotal);
  if (newDiscount === 0 && coupon.minOrderValue && subtotal < coupon.minOrderValue) {
    return {
      coupon: null,
      notice: `Coupon ${coupon.code} was removed because your subtotal dropped below the ${formatPrice(coupon.minOrderValue)} minimum.`,
    };
  }

  return {
    coupon: {
      ...coupon,
      discountAmount: newDiscount,
    },
    notice: null,
  };
}

interface CartState {
  items: CartItem[];
  isDrawerOpen: boolean;
  coupon: AppliedCoupon | null;
  couponNotice: string | null;
  addItem: (item: Omit<CartItem, 'id'>) => void;
  updateQuantity: (id: string, quantity: number) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
  hydrateItems: (items: CartItem[]) => void;
  resetLocalCart: () => void;
  setDrawerOpen: (open: boolean) => void;
  applyCoupon: (coupon: AppliedCoupon) => void;
  removeCoupon: () => void;
  clearCouponNotice: () => void;
  getSubtotal: () => number;
  getItemCount: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      isDrawerOpen: false,
      coupon: null,
      couponNotice: null,

      addItem: (itemData) => {
        const id = `${itemData.productId}-${itemData.variantId}`;
        const existing = get().items.find((i) => i.id === id);
        let nextItems: CartItem[];

        if (existing) {
          const newQty = Math.min(existing.quantity + itemData.quantity, itemData.maxStock);
          nextItems = get().items.map((i) =>
            i.id === id ? { ...i, quantity: newQty, maxStock: itemData.maxStock } : i
          );
        } else {
          nextItems = [
            ...get().items,
            {
              ...itemData,
              id,
              quantity: Math.min(itemData.quantity, itemData.maxStock),
            },
          ];
        }

        const { coupon: nextCoupon } = recalculateCoupon(get().coupon, nextItems);
        set({
          items: nextItems,
          coupon: nextCoupon,
          couponNotice: null,
        });

        syncAccountCart('POST', {
          productId: itemData.productId,
          variantId: itemData.variantId,
          quantity: Math.min(itemData.quantity, itemData.maxStock),
          mode: 'add',
        });
      },

      updateQuantity: (id, quantity) => {
        if (quantity <= 0) {
          get().removeItem(id);
          return;
        }

        const targetItem = get().items.find((item) => item.id === id);
        const nextItems = get().items.map((item) => {
          if (item.id === id) {
            const clamped = Math.min(quantity, item.maxStock);
            return { ...item, quantity: clamped };
          }
          return item;
        });

        const { coupon: nextCoupon, notice } = recalculateCoupon(get().coupon, nextItems);
        set({
          items: nextItems,
          coupon: nextCoupon,
          couponNotice: notice,
        });

        if (targetItem) {
          syncAccountCart('PATCH', {
            variantId: targetItem.variantId,
            quantity: Math.min(quantity, targetItem.maxStock),
          });
        }
      },

      removeItem: (id) => {
        const targetItem = get().items.find((item) => item.id === id);
        const nextItems = get().items.filter((item) => item.id !== id);
        const { coupon: nextCoupon, notice } = recalculateCoupon(get().coupon, nextItems);
        set({
          items: nextItems,
          coupon: nextCoupon,
          couponNotice: notice,
        });

        if (targetItem) {
          syncAccountCart('DELETE', undefined, `?variantId=${encodeURIComponent(targetItem.variantId)}`);
        }
      },

      clearCart: () => {
        set({ items: [], coupon: null, couponNotice: null });
        syncAccountCart('DELETE', undefined, '?all=true');
      },

      hydrateItems: (items) => {
        const { coupon: nextCoupon, notice } = recalculateCoupon(get().coupon, items);
        set({
          items,
          coupon: nextCoupon,
          couponNotice: notice,
        });
      },

      resetLocalCart: () => {
        set({ items: [], isDrawerOpen: false, coupon: null, couponNotice: null });
      },

      setDrawerOpen: (open) => {
        set({ isDrawerOpen: open });
      },

      applyCoupon: (coupon) => {
        const { coupon: recalculated, notice } = recalculateCoupon(coupon, get().items);
        set({ coupon: recalculated, couponNotice: notice });
      },

      removeCoupon: () => {
        set({ coupon: null, couponNotice: null });
      },

      clearCouponNotice: () => {
        set({ couponNotice: null });
      },

      getSubtotal: () => {
        return get().items.reduce((total, item) => total + item.price * item.quantity, 0);
      },

      getItemCount: () => {
        return get().items.reduce((total, item) => total + item.quantity, 0);
      },
    }),
    {
      name: CART_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ items: state.items, coupon: state.coupon }),
    }
  )
);

