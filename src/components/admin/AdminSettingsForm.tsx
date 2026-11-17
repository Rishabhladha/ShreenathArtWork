'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Save, CheckCircle2, AlertCircle, Settings, Store, Truck, DollarSign, Bell } from 'lucide-react';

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
      const payload = {
        businessName: businessName.trim(),
        address: address.trim(),
        phone: phone.trim(),
        email: email.trim(),
        openingHours: openingHours.trim(),
        freeShippingThreshold: Math.round(parseFloat(freeShippingThresholdRupees || '0') * 100),
        standardShippingCharge: Math.round(parseFloat(standardShippingRupees || '0') * 100),
        gstEnabled,
        gstRatePercent: parseInt(gstRatePercent || '0', 10),
        codEnabled,
        paymentModeDisplay: paymentModeDisplay.trim(),
        announcementBarActive,
        announcementBarText: announcementBarText.trim(),
        instagramUrl: instagramUrl.trim() || null,
        facebookUrl: facebookUrl.trim() || null,
        policyTerms: policyTerms.trim() || null,
        policyPrivacy: policyPrivacy.trim() || null,
        policyShipping: policyShipping.trim() || null,
      };

      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update store settings');
      }

      setMessage('Storefront settings successfully saved.');
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error updating settings');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {message && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Business Info */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-4 text-xs">
        <h2 className="font-semibold text-sm text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
          <Store className="w-4 h-4 text-blue-600" />
          <span>Gallery Identity & Contact Details</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="block font-medium text-slate-700">Official Business Name</label>
            <input
              type="text"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white text-slate-900 outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="block font-medium text-slate-700">Official Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white text-slate-900 outline-none font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="block font-medium text-slate-700">Studio Phone Number</label>
            <input
              type="text"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white text-slate-900 outline-none font-mono"
            />
          </div>

          <div className="space-y-1">
            <label className="block font-medium text-slate-700">Visiting Hours</label>
            <input
              type="text"
              value={openingHours}
              onChange={(e) => setOpeningHours(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white text-slate-900 outline-none"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="block font-medium text-slate-700">Physical Workshop & Temple Gate Address</label>
          <input
            type="text"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white text-slate-900 outline-none"
          />
        </div>
      </div>

      {/* Shipping & Commerce */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-4 text-xs">
        <h2 className="font-semibold text-sm text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
          <Truck className="w-4 h-4 text-blue-600" />
          <span>Shipping Charges & Payment Gateways</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="block font-medium text-slate-700">Free Shipping Order Threshold (₹)</label>
            <input
              type="number"
              value={freeShippingThresholdRupees}
              onChange={(e) => setFreeShippingThresholdRupees(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white text-slate-900 font-mono outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="block font-medium text-slate-700">Standard Shipping Charge Below Threshold (₹)</label>
            <input
              type="number"
              value={standardShippingRupees}
              onChange={(e) => setStandardShippingRupees(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white text-slate-900 font-mono outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={codEnabled}
              onChange={(e) => setCodEnabled(e.target.checked)}
              className="w-4 h-4 text-blue-600 rounded-sm border-slate-300"
            />
            <span className="font-medium text-slate-800">Enable Cash on Delivery (COD)</span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={gstEnabled}
              onChange={(e) => setGstEnabled(e.target.checked)}
              className="w-4 h-4 text-blue-600 rounded-sm border-slate-300"
            />
            <span className="font-medium text-slate-800">Include GST Breakdown on Invoices</span>
          </label>
        </div>
      </div>

      {/* Announcement Bar */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-4 text-xs">
        <h2 className="font-semibold text-sm text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
          <Bell className="w-4 h-4 text-blue-600" />
          <span>Storefront Top Announcement Strip</span>
        </h2>

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={announcementBarActive}
            onChange={(e) => setAnnouncementBarActive(e.target.checked)}
            className="w-4 h-4 text-blue-600 rounded-sm border-slate-300"
          />
          <span className="font-medium text-slate-800">Show Announcement Bar on Gallery Pages</span>
        </label>

        <div className="space-y-1">
          <label className="block font-medium text-slate-700">Announcement Message</label>
          <input
            type="text"
            value={announcementBarText}
            onChange={(e) => setAnnouncementBarText(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white text-slate-900 outline-none"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-xs disabled:opacity-60 transition-colors flex items-center gap-2 text-xs"
        >
          <Save className="w-4 h-4" />
          <span>{loading ? 'Saving Settings...' : 'Save All Settings'}</span>
        </button>
      </div>
    </form>
  );
}
