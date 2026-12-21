import { cache } from 'react';
import { revalidatePath, revalidateTag, unstable_cache } from 'next/cache';
import prisma from '@/lib/prisma';
import { purgeEdgeCache, withEdgeCache } from '@/lib/cache/edge-cache';

const SITE_SETTINGS_TAG = 'site-settings';

const fetchSiteSettingsCached = unstable_cache(
  async () => withEdgeCache(SITE_SETTINGS_TAG, 300, () => prisma.siteSettings.findFirst()),
  [SITE_SETTINGS_TAG],
  { revalidate: 300, tags: [SITE_SETTINGS_TAG] }
);

const getCachedSiteSettingsForRequest = cache(async () => {
  try {
    return await fetchSiteSettingsCached();
  } catch {
    return null;
  }
});

/**
 * Returns the singleton SiteSettings document with Next.js data-cache + per-request deduplication.
 * Falls back to direct Prisma lookup inside Vitest unit tests.
 */
export async function getSiteSettings() {
  if (process.env.VITEST) {
    try {
      return await prisma.siteSettings.findFirst();
    } catch {
      return null;
    }
  }
  return getCachedSiteSettingsForRequest();
}

export function revalidateSiteSettingsCache() {
  if (process.env.VITEST) return;
  purgeEdgeCache([SITE_SETTINGS_TAG]);
  try {
    revalidateTag(SITE_SETTINGS_TAG, 'max');
    revalidatePath('/', 'layout');
  } catch {
    // Ignore outside Next.js server request context
  }
}

export function revalidateCatalogCache() {
  if (process.env.VITEST) return;
  purgeEdgeCache(['home-storefront']);
  try {
    revalidatePath('/');
    revalidatePath('/catalog');
  } catch {
    // Ignore outside Next.js server request context
  }
}
