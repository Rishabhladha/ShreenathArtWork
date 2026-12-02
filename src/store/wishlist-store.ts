import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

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
}

export const useWishlistStore = create<WishlistState>()(
  persist(
    (set, get) => ({
      items: [],
      addItem: (item) => {
        const current = Array.isArray(get().items) ? get().items : [];
        if (!current.some((i) => i.productId === item.productId)) {
          set({ items: [...current, item] });
        }
      },
      removeItem: (productId) => {
        const current = Array.isArray(get().items) ? get().items : [];
        set({ items: current.filter((i) => i.productId !== productId) });
      },
      isInWishlist: (productId) => {
        const current = get().items;
        return Array.isArray(current) && current.some((i) => i.productId === productId);
      },
      clearWishlist: () => {
        set({ items: [] });
      },
    }),
    {
      name: 'shreenath_wishlist_v1',
      storage: createJSONStorage(() => localStorage),
    }
  )
);

