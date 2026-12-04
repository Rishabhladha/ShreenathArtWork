export const PRICE_PRESETS = [
  { key: 'all', label: 'All Prices', min: undefined, max: undefined },
  { key: 'under-15k', label: 'Under ₹15,000', min: undefined, max: 1500000 },
  { key: '15k-30k', label: '₹15,000 – ₹30,000', min: 1500000, max: 3000000 },
  { key: '30k-50k', label: '₹30,000 – ₹50,000', min: 3000000, max: 5000000 },
  { key: 'above-50k', label: 'Above ₹50,000', min: 5000000, max: undefined },
] as const;

export const SORT_OPTIONS = [
  { key: 'newest', label: 'Newest' },
  { key: 'price-asc', label: 'Price: Low to High' },
  { key: 'price-desc', label: 'Price: High to Low' },
  { key: 'oldest', label: 'Oldest' },
] as const;
