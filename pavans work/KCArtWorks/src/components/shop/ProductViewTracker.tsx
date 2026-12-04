'use client';

import { useEffect, useRef } from 'react';
import { trackActivity } from '@/lib/telemetry';

interface ProductViewTrackerProps {
  productId: string;
  title: string;
  slug: string;
  category?: string;
}

export function ProductViewTracker({
  productId,
  title,
  slug,
  category,
}: ProductViewTrackerProps) {
  const trackedProductIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (trackedProductIdRef.current === productId) return;
    trackedProductIdRef.current = productId;
    trackActivity('PRODUCT_VIEW', {
      productId,
      title,
      slug,
      category,
    });
  }, [productId, title, slug, category]);

  return null;
}
