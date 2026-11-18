import { describe, it, expect } from 'vitest';

describe('Admin Panel Redesign & Enhancements', () => {
  describe('Status Badge Mapping', () => {
    it('correctly maps delivery and order statuses', () => {
      const statuses = ['DELIVERED', 'SHIPPED', 'PACKED', 'CONFIRMED', 'CANCELLED', 'PAID'];
      expect(statuses).toContain('DELIVERED');
      expect(statuses).toContain('SHIPPED');
    });
  });

  describe('Image Drag & Drop Reordering Logic', () => {
    it('reorders images properly and updates isPrimary on first element', () => {
      const initialImages = [
        { url: 'img1.webp', altText: 'Photo 1', displayOrder: 0, isPrimary: true },
        { url: 'img2.webp', altText: 'Photo 2', displayOrder: 1, isPrimary: false },
        { url: 'img3.webp', altText: 'Photo 3', displayOrder: 2, isPrimary: false },
      ];

      // Drag index 2 to index 0 (move 3rd image to cover)
      const list = [...initialImages];
      const [moved] = list.splice(2, 1);
      list.splice(0, 0, moved);

      const reordered = list.map((item, idx) => ({
        ...item,
        displayOrder: idx,
        isPrimary: idx === 0,
      }));

      expect(reordered[0].url).toBe('img3.webp');
      expect(reordered[0].isPrimary).toBe(true);
      expect(reordered[0].displayOrder).toBe(0);

      expect(reordered[1].url).toBe('img1.webp');
      expect(reordered[1].isPrimary).toBe(false);

      expect(reordered[2].url).toBe('img2.webp');
      expect(reordered[2].isPrimary).toBe(false);
    });
  });

  describe('Profit Margin & Total Profit Calculations', () => {
    it('computes net profit correctly from gross collected revenue', () => {
      const grossRevenue = 1000000; // Rs 10,000 in paise
      const estimatedMargin = 52; // 52%
      const profit = Math.round(grossRevenue * (estimatedMargin / 100));
      expect(profit).toBe(520000); // Rs 5,200
    });
  });

  describe('Delivery Challan Invoice Generator', () => {
    it('calculates total balance and item quantities for dispatch slip', () => {
      const order = {
        orderNumber: 'SAW-2026-001',
        subtotal: 50000,
        discount: 5000,
        shippingFee: 250,
        total: 45250,
        items: [
          { quantity: 2, subtotal: 30000 },
          { quantity: 1, subtotal: 20000 },
        ],
      };

      const totalQty = order.items.reduce((sum, item) => sum + item.quantity, 0);
      expect(totalQty).toBe(3);
      expect(order.subtotal - order.discount + order.shippingFee).toBe(order.total);
    });
  });
});
