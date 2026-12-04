'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Save, CheckCircle2, AlertCircle } from 'lucide-react';

export interface SiteSettingsData {
  businessName?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  openingHours?: string | null;
  freeShippingThreshold?: number | null;
  standardShippingCharge?: number | null;
  gstEnabled?: boolean | null;
  gstRatePercent?: number | null;
  codEnabled?: boolean | null;
  announcementBarActive?: boolean | null;
  announcementBarText?: string | null;
  instagramUrl?: string | null;
  facebookUrl?: string | null;
  policyTerms?: string | null;
  policyPrivacy?: string | null;
  policyShipping?: string | null;
}

export function AdminSettingsForm({ initialSettings }: { initialSettings: SiteSettingsData | null }) {
  const router = useRouter();

  const [businessName, setBusinessName] = useState(initialSettings?.businessName || 'KC Art Works');
  const [address, setAddress] = useState(initialSettings?.address || 'Opposite Temple Gate, Nathdwara, Rajasthan 313301');
  const [phone, setPhone] = useState(initialSettings?.phone || '9079901405');
  const [email, setEmail] = useState(initialSettings?.email || 'kcartworks@gmail.com');
  const [openingHours, setOpeningHours] = useState(initialSettings?.openingHours || 'Monday to Sunday: 9:00 AM to 8:30 PM');
  const [freeShippingThresholdRupees, setFreeShippingThresholdRupees] = useState(
    initialSettings?.freeShippingThreshold != null
      ? String(Math.round(initialSettings.freeShippingThreshold / 100))
      : '5000'
  );
  const [standardShippingRupees, setStandardShippingRupees] = useState(
    initialSettings?.standardShippingCharge != null
      ? String(Math.round(initialSettings.standardShippingCharge / 100))
      : '250'
  );
  const [gstEnabled, setGstEnabled] = useState(initialSettings?.gstEnabled ?? true);
  const [gstRatePercent, setGstRatePercent] = useState(String(initialSettings?.gstRatePercent ?? 12));
  const [codEnabled, setCodEnabled] = useState(initialSettings?.codEnabled ?? true);
  const [announcementBarActive, setAnnouncementBarActive] = useState(initialSettings?.announcementBarActive ?? false);
  const [announcementBarText, setAnnouncementBarText] = useState(
    initialSettings?.announcementBarText || ''
  );
  const [instagramUrl, setInstagramUrl] = useState(initialSettings?.instagramUrl || '');
  const [facebookUrl, setFacebookUrl] = useState(initialSettings?.facebookUrl || '');
  const [policyTerms, setPolicyTerms] = useState(initialSettings?.policyTerms || '');
  const [policyPrivacy, setPolicyPrivacy] = useState(initialSettings?.policyPrivacy || '');
  const [policyShipping, setPolicyShipping] = useState(initialSettings?.policyShipping || '');

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName,
          address,
          phone,
          email,
          openingHours,
          freeShippingThreshold:
            (Number.isFinite(parseInt(freeShippingThresholdRupees, 10))
              ? Math.max(0, parseInt(freeShippingThresholdRupees, 10))
              : 5000) * 100,
          standardShippingCharge:
            (Number.isFinite(parseInt(standardShippingRupees, 10))
              ? Math.max(0, parseInt(standardShippingRupees, 10))
              : 250) * 100,
          gstEnabled,
          gstRatePercent: Number.isFinite(parseInt(gstRatePercent, 10))
            ? Math.max(0, Math.min(28, parseInt(gstRatePercent, 10)))
            : 12,
          codEnabled,
          announcementBarActive,
          announcementBarText,
          instagramUrl,
          facebookUrl,
          policyTerms,
          policyPrivacy,
          policyShipping,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update settings');

      setMessage('Settings updated successfully.');
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 text-xs">
      {message && (
        <div
          role="status"
          aria-live="polite"
          className="p-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 rounded-md text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-3 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/60 rounded-md text-xs text-red-700 dark:text-red-300 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Business & Physical Gallery Information */}
      <div className="p-6 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-4">
        <h2 className="text-base font-semibold text-[#231C10] dark:text-neutral-100">
          Gallery & Contact Information
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label htmlFor="settings-business-name" className="block font-medium text-[#4A3E2D] dark:text-neutral-300">
              Business Name
            </label>
            <input
              id="settings-business-name"
              type="text"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 focus-ring"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="settings-phone" className="block font-medium text-[#4A3E2D] dark:text-neutral-300">
              Phone / WhatsApp
            </label>
            <input
              id="settings-phone"
              type="text"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 focus-ring"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="settings-email" className="block font-medium text-[#4A3E2D] dark:text-neutral-300">
              Email
            </label>
            <input
              id="settings-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 focus-ring"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="settings-hours" className="block font-medium text-[#4A3E2D] dark:text-neutral-300">
              Opening Hours
            </label>
            <input
              id="settings-hours"
              type="text"
              required
              value={openingHours}
              onChange={(e) => setOpeningHours(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 focus-ring"
            />
          </div>

          <div className="sm:col-span-2 space-y-1">
            <label htmlFor="settings-address" className="block font-medium text-[#4A3E2D] dark:text-neutral-300">
              Gallery Address
            </label>
            <input
              id="settings-address"
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 focus-ring"
            />
          </div>
        </div>
      </div>

      {/* Shipping & Delivery Configuration */}
      <div className="p-6 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-4">
        <h2 className="text-base font-semibold text-[#231C10] dark:text-neutral-100">
          Insured Shipping Rates & Rules
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label htmlFor="settings-standard-shipping" className="block font-medium text-[#4A3E2D] dark:text-neutral-300">
              Standard Shipping Fee (INR)
            </label>
            <input
              id="settings-standard-shipping"
              type="number"
              required
              value={standardShippingRupees}
              onChange={(e) => setStandardShippingRupees(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 focus-ring"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="settings-free-shipping" className="block font-medium text-[#4A3E2D] dark:text-neutral-300">
              Free Shipping Threshold (INR)
            </label>
            <input
              id="settings-free-shipping"
              type="number"
              required
              value={freeShippingThresholdRupees}
              onChange={(e) => setFreeShippingThresholdRupees(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 focus-ring"
            />
          </div>
        </div>
      </div>

      {/* Taxes & Payment Methods */}
      <div className="p-6 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-4">
        <h2 className="text-base font-semibold text-[#231C10] dark:text-neutral-100">
          GST & Payment Methods
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label htmlFor="settings-gst-enabled" className="flex items-center gap-2.5 cursor-pointer min-h-[44px]">
              <input
                id="settings-gst-enabled"
                type="checkbox"
                checked={gstEnabled}
                onChange={(e) => setGstEnabled(e.target.checked)}
                className="rounded accent-[#9E7205] w-4 h-4 focus-ring"
              />
              <span className="font-medium text-[#231C10] dark:text-neutral-100">Enable GST Calculation</span>
            </label>
            <div className="space-y-1">
              <label htmlFor="settings-gst-rate" className="block font-medium text-[#4A3E2D] dark:text-neutral-300">
                GST Rate Percentage (%)
              </label>
              <input
                id="settings-gst-rate"
                type="number"
                value={gstRatePercent}
                onChange={(e) => setGstRatePercent(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 focus-ring"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="settings-cod-enabled" className="flex items-center gap-2.5 cursor-pointer min-h-[44px]">
              <input
                id="settings-cod-enabled"
                type="checkbox"
                checked={codEnabled}
                onChange={(e) => setCodEnabled(e.target.checked)}
                className="rounded accent-[#9E7205] w-4 h-4 focus-ring"
              />
              <span className="font-medium text-[#231C10] dark:text-neutral-100">Allow Cash on Delivery (COD)</span>
            </label>
          </div>
        </div>
      </div>

      {/* Announcement Bar */}
      <div className="p-6 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-4">
        <h2 className="text-base font-semibold text-[#231C10] dark:text-neutral-100">
          Announcement Banner
        </h2>

        <label htmlFor="settings-announcement-active" className="flex items-center gap-2.5 cursor-pointer min-h-[44px]">
          <input
            id="settings-announcement-active"
            type="checkbox"
            checked={announcementBarActive}
            onChange={(e) => setAnnouncementBarActive(e.target.checked)}
            className="rounded accent-[#9E7205] w-4 h-4 focus-ring"
          />
          <span className="font-medium text-[#231C10] dark:text-neutral-100">Show Top Announcement Bar</span>
        </label>

        <div className="space-y-1">
          <label htmlFor="settings-announcement-text" className="block font-medium text-[#4A3E2D] dark:text-neutral-300">
            Announcement Text
          </label>
          <input
            id="settings-announcement-text"
            type="text"
            value={announcementBarText}
            onChange={(e) => setAnnouncementBarText(e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 focus-ring"
          />
        </div>
      </div>

      {/* Social Media Links */}
      <div className="p-6 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-4">
        <h2 className="text-base font-semibold text-[#231C10] dark:text-neutral-100">
          Social Media Links
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label htmlFor="settings-instagram" className="block font-medium text-[#4A3E2D] dark:text-neutral-300">
              Instagram Profile URL
            </label>
            <input
              id="settings-instagram"
              type="url"
              placeholder="https://instagram.com/kcartworks"
              value={instagramUrl}
              onChange={(e) => setInstagramUrl(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 placeholder:text-[#7A694F] dark:placeholder:text-neutral-500 focus-ring"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="settings-facebook" className="block font-medium text-[#4A3E2D] dark:text-neutral-300">
              Facebook Page URL
            </label>
            <input
              id="settings-facebook"
              type="url"
              placeholder="https://facebook.com/kcartworks"
              value={facebookUrl}
              onChange={(e) => setFacebookUrl(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 placeholder:text-[#7A694F] dark:placeholder:text-neutral-500 focus-ring"
            />
          </div>
        </div>
      </div>

      {/* Legal & Store Policies */}
      <div className="p-6 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-4">
        <h2 className="text-base font-semibold text-[#231C10] dark:text-neutral-100">
          Legal & Store Policies
        </h2>
        <div className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="settings-policy-terms" className="block font-medium text-[#4A3E2D] dark:text-neutral-300">
              Terms & Conditions Policy
            </label>
            <textarea
              id="settings-policy-terms"
              rows={4}
              value={policyTerms}
              onChange={(e) => setPolicyTerms(e.target.value)}
              className="w-full px-3 py-2 bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 font-sans text-xs focus-ring"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="settings-policy-privacy" className="block font-medium text-[#4A3E2D] dark:text-neutral-300">
              Privacy Policy
            </label>
            <textarea
              id="settings-policy-privacy"
              rows={4}
              value={policyPrivacy}
              onChange={(e) => setPolicyPrivacy(e.target.value)}
              className="w-full px-3 py-2 bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 font-sans text-xs focus-ring"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="settings-policy-shipping" className="block font-medium text-[#4A3E2D] dark:text-neutral-300">
              Shipping & Returns Policy
            </label>
            <textarea
              id="settings-policy-shipping"
              rows={4}
              value={policyShipping}
              onChange={(e) => setPolicyShipping(e.target.value)}
              className="w-full px-3 py-2 bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 font-sans text-xs focus-ring"
            />
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="btn-primary text-xs py-3 px-6 flex items-center gap-2 disabled:opacity-60"
      >
        <Save className="w-4 h-4" />
        <span>{loading ? 'Saving...' : 'Save Settings'}</span>
      </button>
    </form>
  );
}

