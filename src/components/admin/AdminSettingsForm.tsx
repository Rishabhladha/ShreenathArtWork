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
  paymentModeDisplay?: string | null;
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

  const [businessName, setBusinessName] = useState(initialSettings?.businessName || 'SHREENATH ART WORK');
  const [address, setAddress] = useState(initialSettings?.address || 'Opposite Temple Gate, Nathdwara, Rajasthan 313301');
  const [phone, setPhone] = useState(initialSettings?.phone || '9079901405');
  const [email, setEmail] = useState(initialSettings?.email || 'shreenathartwork@gmail.com');
  const [openingHours, setOpeningHours] = useState(initialSettings?.openingHours || 'Monday to Sunday: 9:00 AM to 8:30 PM');
  const [freeShippingThresholdRupees, setFreeShippingThresholdRupees] = useState(
    initialSettings?.freeShippingThreshold ? String(Math.round(initialSettings.freeShippingThreshold / 100)) : '5000'
  );
  const [standardShippingRupees, setStandardShippingRupees] = useState(
    initialSettings?.standardShippingCharge ? String(Math.round(initialSettings.standardShippingCharge / 100)) : '250'
  );
  const [gstEnabled, setGstEnabled] = useState(initialSettings?.gstEnabled ?? true);
  const [gstRatePercent, setGstRatePercent] = useState(String(initialSettings?.gstRatePercent ?? 12));
  const [codEnabled, setCodEnabled] = useState(initialSettings?.codEnabled ?? true);
  const [paymentModeDisplay, setPaymentModeDisplay] = useState(
    initialSettings?.paymentModeDisplay || 'Razorpay Secure (UPI, Cards, Netbanking)'
  );
  const [announcementBarActive, setAnnouncementBarActive] = useState(initialSettings?.announcementBarActive ?? true);
  const [announcementBarText, setAnnouncementBarText] = useState(
    initialSettings?.announcementBarText || 'Free insured delivery across India on all paintings above Rs 5,000.'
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
          freeShippingThreshold: parseInt(freeShippingThresholdRupees, 10) * 100,
          standardShippingCharge: parseInt(standardShippingRupees, 10) * 100,
          gstEnabled,
          gstRatePercent: parseInt(gstRatePercent, 10),
          codEnabled,
          paymentModeDisplay,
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
        <div className="p-3 bg-emerald-50 border border-emerald-300 dark:bg-emerald-950/40 dark:border-emerald-800 rounded-md text-xs text-emerald-800 dark:text-emerald-400 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-300 dark:bg-rose-950/40 dark:border-rose-800 rounded-md text-xs text-rose-800 dark:text-rose-400 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Business & Physical Gallery Information */}
      <div className="card p-6 space-y-4">
        <h2 className="font-serif text-base font-semibold text-[var(--ink-dark)]">
          Gallery & Contact Information
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="block text-[var(--ink-soft)] font-medium">Business Name</label>
            <input
              type="text"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="field-input"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[var(--ink-soft)] font-medium">Phone / WhatsApp</label>
            <input
              type="text"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="field-input font-mono"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[var(--ink-soft)] font-medium">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="field-input"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[var(--ink-soft)] font-medium">Opening Hours</label>
            <input
              type="text"
              required
              value={openingHours}
              onChange={(e) => setOpeningHours(e.target.value)}
              className="field-input"
            />
          </div>

          <div className="sm:col-span-2 space-y-1">
            <label className="block text-[var(--ink-soft)] font-medium">Physical Address in Nathdwara</label>
            <input
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="field-input"
            />
          </div>
        </div>
      </div>

      {/* Shipping & Delivery Configuration */}
      <div className="card p-6 space-y-4">
        <h2 className="font-serif text-base font-semibold text-[var(--ink-dark)]">
          Insured Shipping Rates & Rules
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="block text-[var(--ink-soft)] font-medium">Standard Shipping Fee (INR)</label>
            <input
              type="number"
              required
              value={standardShippingRupees}
              onChange={(e) => setStandardShippingRupees(e.target.value)}
              className="field-input font-mono"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[var(--ink-soft)] font-medium">Free Shipping Threshold (INR)</label>
            <input
              type="number"
              required
              value={freeShippingThresholdRupees}
              onChange={(e) => setFreeShippingThresholdRupees(e.target.value)}
              className="field-input font-mono"
            />
          </div>
        </div>
      </div>

      {/* Taxes & Payment Methods */}
      <div className="card p-6 space-y-4">
        <h2 className="font-serif text-base font-semibold text-[var(--ink-dark)]">
          GST & Payment Methods
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={gstEnabled}
                onChange={(e) => setGstEnabled(e.target.checked)}
                className="rounded-xs accent-[#0B132B]"
              />
              <span className="font-medium text-[var(--ink-dark)]">Enable GST Calculation</span>
            </label>
            <div className="space-y-1">
              <label className="block text-[var(--ink-soft)] font-medium">GST Rate Percentage (%)</label>
              <input
                type="number"
                value={gstRatePercent}
                onChange={(e) => setGstRatePercent(e.target.value)}
                className="field-input font-mono"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={codEnabled}
                onChange={(e) => setCodEnabled(e.target.checked)}
                className="rounded-xs accent-[#0B132B]"
              />
              <span className="font-medium text-[var(--ink-dark)]">Allow Cash on Delivery (COD)</span>
            </label>
            <div className="space-y-1">
              <label className="block text-[var(--ink-soft)] font-medium">Payment Mode Label</label>
              <input
                type="text"
                value={paymentModeDisplay}
                onChange={(e) => setPaymentModeDisplay(e.target.value)}
                className="field-input"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Announcement Bar */}
      <div className="card p-6 space-y-4">
        <h2 className="font-serif text-base font-semibold text-[var(--ink-dark)]">
          Announcement Banner
        </h2>

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={announcementBarActive}
            onChange={(e) => setAnnouncementBarActive(e.target.checked)}
            className="rounded-xs accent-[#0B132B]"
          />
          <span className="font-medium text-[var(--ink-dark)]">Show Top Announcement Bar</span>
        </label>

        <div className="space-y-1">
          <label className="block text-[var(--ink-soft)] font-medium">Announcement Copy</label>
          <input
            type="text"
            value={announcementBarText}
            onChange={(e) => setAnnouncementBarText(e.target.value)}
            className="field-input"
          />
        </div>
      </div>

      {/* Social Media Links */}
      <div className="card p-6 space-y-4">
        <h2 className="font-serif text-base font-semibold text-[var(--ink-dark)]">
          Social Media Links
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="block text-[var(--ink-soft)] font-medium">Instagram Profile URL</label>
            <input
              type="url"
              placeholder="https://instagram.com/shreenathartwork"
              value={instagramUrl}
              onChange={(e) => setInstagramUrl(e.target.value)}
              className="field-input"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[var(--ink-soft)] font-medium">Facebook Page URL</label>
            <input
              type="url"
              placeholder="https://facebook.com/shreenathartwork"
              value={facebookUrl}
              onChange={(e) => setFacebookUrl(e.target.value)}
              className="field-input"
            />
          </div>
        </div>
      </div>

      {/* Legal & Store Policies */}
      <div className="card p-6 space-y-4">
        <h2 className="font-serif text-base font-semibold text-[var(--ink-dark)]">
          Legal & Store Policies
        </h2>
        <div className="space-y-4">
          <div className="space-y-1">
            <label className="block text-[var(--ink-soft)] font-medium">Terms & Conditions Policy</label>
            <textarea
              rows={4}
              placeholder="Terms and conditions copy..."
              value={policyTerms}
              onChange={(e) => setPolicyTerms(e.target.value)}
              className="field-input font-sans"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[var(--ink-soft)] font-medium">Privacy Policy</label>
            <textarea
              rows={4}
              placeholder="Privacy policy copy..."
              value={policyPrivacy}
              onChange={(e) => setPolicyPrivacy(e.target.value)}
              className="field-input font-sans"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[var(--ink-soft)] font-medium">Shipping & Returns Policy</label>
            <textarea
              rows={4}
              placeholder="Shipping & returns policy copy..."
              value={policyShipping}
              onChange={(e) => setPolicyShipping(e.target.value)}
              className="field-input font-sans"
            />
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="btn btn-primary text-xs py-2.5 px-6 flex items-center gap-2 disabled:opacity-60"
      >
        <Save className="w-4 h-4 text-[var(--gold)]" />
        <span>{loading ? 'Saving...' : 'Save Settings'}</span>
      </button>
    </form>
  );
}

