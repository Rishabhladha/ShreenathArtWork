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
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-md text-xs text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Business & Physical Gallery Information */}
      <div className="admin-card p-6 space-y-4">
        <h2 className="font-serif text-base font-semibold text-[#0F172A]">
          Gallery & Contact Information
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="block text-slate-600 font-medium">Business Name</label>
            <input
              type="text"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#0F172A] focus:bg-white focus:border-[#D4AF37] focus:outline-none transition-colors"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-slate-600 font-medium">Phone / WhatsApp</label>
            <input
              type="text"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#0F172A] focus:bg-white focus:border-[#D4AF37] focus:outline-none transition-colors"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-slate-600 font-medium">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#0F172A] focus:bg-white focus:border-[#D4AF37] focus:outline-none transition-colors"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-slate-600 font-medium">Opening Hours</label>
            <input
              type="text"
              required
              value={openingHours}
              onChange={(e) => setOpeningHours(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#0F172A] focus:bg-white focus:border-[#D4AF37] focus:outline-none transition-colors"
            />
          </div>

          <div className="sm:col-span-2 space-y-1">
            <label className="block text-slate-600 font-medium">Physical Address in Nathdwara</label>
            <input
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#0F172A] focus:bg-white focus:border-[#D4AF37] focus:outline-none transition-colors"
            />
          </div>
        </div>
      </div>

      {/* Shipping & Delivery Configuration */}
      <div className="admin-card p-6 space-y-4">
        <h2 className="font-serif text-base font-semibold text-[#0F172A]">
          Insured Shipping Rates & Rules
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="block text-slate-600 font-medium">Standard Shipping Fee (INR)</label>
            <input
              type="number"
              required
              value={standardShippingRupees}
              onChange={(e) => setStandardShippingRupees(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#0F172A] focus:bg-white focus:border-[#D4AF37] focus:outline-none transition-colors font-mono"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-slate-600 font-medium">Free Shipping Threshold (INR)</label>
            <input
              type="number"
              required
              value={freeShippingThresholdRupees}
              onChange={(e) => setFreeShippingThresholdRupees(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#0F172A] focus:bg-white focus:border-[#D4AF37] focus:outline-none transition-colors font-mono"
            />
          </div>
        </div>
      </div>

      {/* Taxes & Payment Methods */}
      <div className="admin-card p-6 space-y-4">
        <h2 className="font-serif text-base font-semibold text-[#0F172A]">
          GST & Payment Methods
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={gstEnabled}
                onChange={(e) => setGstEnabled(e.target.checked)}
                className="rounded-sm accent-[#0B132B]"
              />
              <span className="font-medium text-[#0F172A]">Enable GST Calculation</span>
            </label>
            <div className="space-y-1">
              <label className="block text-slate-600 font-medium">GST Rate Percentage (%)</label>
              <input
                type="number"
                value={gstRatePercent}
                onChange={(e) => setGstRatePercent(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#0F172A] focus:bg-white focus:border-[#D4AF37] focus:outline-none transition-colors font-mono"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={codEnabled}
                onChange={(e) => setCodEnabled(e.target.checked)}
                className="rounded-sm accent-[#0B132B]"
              />
              <span className="font-medium text-[#0F172A]">Allow Cash on Delivery (COD)</span>
            </label>
            <div className="space-y-1">
              <label className="block text-slate-600 font-medium">Payment Mode Label</label>
              <input
                type="text"
                value={paymentModeDisplay}
                onChange={(e) => setPaymentModeDisplay(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#0F172A] focus:bg-white focus:border-[#D4AF37] focus:outline-none transition-colors"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Announcement Bar */}
      <div className="admin-card p-6 space-y-4">
        <h2 className="font-serif text-base font-semibold text-[#0F172A]">
          Announcement Banner
        </h2>

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={announcementBarActive}
            onChange={(e) => setAnnouncementBarActive(e.target.checked)}
            className="rounded-sm accent-[#0B132B]"
          />
          <span className="font-medium text-[#0F172A]">Show Top Announcement Bar</span>
        </label>

        <div className="space-y-1">
          <label className="block text-slate-600 font-medium">Announcement Copy</label>
          <input
            type="text"
            value={announcementBarText}
            onChange={(e) => setAnnouncementBarText(e.target.value)}
            className="w-full px-2.5 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#0F172A] focus:bg-white focus:border-[#D4AF37] focus:outline-none transition-colors"
          />
        </div>
      </div>

      {/* Social Media Links */}
      <div className="admin-card p-6 space-y-4">
        <h2 className="font-serif text-base font-semibold text-[#0F172A]">
          Social Media Links
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="block text-slate-600 font-medium">Instagram Profile URL</label>
            <input
              type="url"
              placeholder="https://instagram.com/shreenathartwork"
              value={instagramUrl}
              onChange={(e) => setInstagramUrl(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#0F172A] focus:bg-white focus:border-[#D4AF37] focus:outline-none transition-colors"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-slate-600 font-medium">Facebook Page URL</label>
            <input
              type="url"
              placeholder="https://facebook.com/shreenathartwork"
              value={facebookUrl}
              onChange={(e) => setFacebookUrl(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#0F172A] focus:bg-white focus:border-[#D4AF37] focus:outline-none transition-colors"
            />
          </div>
        </div>
      </div>

      {/* Legal & Store Policies */}
      <div className="admin-card p-6 space-y-4">
        <h2 className="font-serif text-base font-semibold text-[#0F172A]">
          Legal & Store Policies
        </h2>
        <div className="space-y-4">
          <div className="space-y-1">
            <label className="block text-slate-600 font-medium">Terms & Conditions Policy</label>
            <textarea
              rows={4}
              placeholder="Terms and conditions copy..."
              value={policyTerms}
              onChange={(e) => setPolicyTerms(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#0F172A] font-sans text-xs focus:bg-white focus:border-[#D4AF37] focus:outline-none transition-colors"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-slate-600 font-medium">Privacy Policy</label>
            <textarea
              rows={4}
              placeholder="Privacy policy copy..."
              value={policyPrivacy}
              onChange={(e) => setPolicyPrivacy(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#0F172A] font-sans text-xs focus:bg-white focus:border-[#D4AF37] focus:outline-none transition-colors"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-slate-600 font-medium">Shipping & Returns Policy</label>
            <textarea
              rows={4}
              placeholder="Shipping & returns policy copy..."
              value={policyShipping}
              onChange={(e) => setPolicyShipping(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#0F172A] font-sans text-xs focus:bg-white focus:border-[#D4AF37] focus:outline-none transition-colors"
            />
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="admin-btn-primary text-xs py-2.5 px-6 flex items-center gap-2 disabled:opacity-60"
      >
        <Save className="w-4 h-4 text-[#D4AF37]" />
        <span>{loading ? 'Saving...' : 'Save Settings'}</span>
      </button>
    </form>
  );
}

