import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { WISHLIST_STORAGE_KEY, syncAccountWishlist } from '@/lib/account-session';

export interface WishlistProduct {
  productId: string;
  title: string;
  slug: string;
  price: number;
  image: string;
}

interface WishlistState {
  items: WishlistProduct[];
  addItem: (item: WishlistProduct) => void;
  removeItem: (productId: string) => void;
  isInWishlist: (productId: string) => boolean;
  clearWishlist: () => void;
  hydrateItems: (items: WishlistProduct[]) => void;
  resetLocalWishlist: () => void;
}

export const useWishlistStore = create<WishlistState>()(
  persist(
    (set, get) => ({
      items: [],
      addItem: (item) => {
        if (!get().items.some((i) => i.productId === item.productId)) {
          set({ items: [...get().items, item] });
          syncAccountWishlist('POST', { productId: item.productId });
        }
      },
      removeItem: (productId) => {
        set({ items: get().items.filter((i) => i.productId !== productId) });
        syncAccountWishlist('DELETE', undefined, `?productId=${encodeURIComponent(productId)}`);
      },
      isInWishlist: (productId) => {
        return get().items.some((i) => i.productId === productId);
      },
      clearWishlist: () => {
        set({ items: [] });
        syncAccountWishlist('DELETE', undefined, '?all=true');
      },
      hydrateItems: (items) => {
        set({ items });
      },
      resetLocalWishlist: () => {
        set({ items: [] });
      },
    }),
    {
      name: WISHLIST_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
    }
  )
);

