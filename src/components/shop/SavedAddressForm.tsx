'use client';

import React, { useState } from 'react';
import { INDIAN_STATES } from '@/lib/india-states';
import { PATHS } from '@/lib/paths';
import { MapPin, CheckCircle2, AlertCircle, Pencil } from 'lucide-react';

export interface SavedAddressData {
  id: string;
  name: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string | null;
  landmark?: string | null;
  city: string;
  state: string;
  postalCode: string;
}

interface SavedAddressFormProps {
  initialAddress: SavedAddressData | null;
  defaultName?: string;
}

export function SavedAddressForm({ initialAddress, defaultName = '' }: SavedAddressFormProps) {
  const [address, setAddress] = useState<SavedAddressData | null>(initialAddress);
  const [editing, setEditing] = useState(!initialAddress);

  const [name, setName] = useState(initialAddress?.name || defaultName);
  const [phone, setPhone] = useState(initialAddress?.phone || '');
  const [addressLine1, setAddressLine1] = useState(initialAddress?.addressLine1 || '');
  const [addressLine2, setAddressLine2] = useState(initialAddress?.addressLine2 || '');
  const [landmark, setLandmark] = useState(initialAddress?.landmark || '');
  const [city, setCity] = useState(initialAddress?.city || '');
  const [state, setState] = useState(initialAddress?.state || 'Rajasthan');
  const [postalCode, setPostalCode] = useState(initialAddress?.postalCode || '');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const handleOpenEdit = () => {
    setName(address?.name || defaultName);
    setPhone(address?.phone || '');
    setAddressLine1(address?.addressLine1 || '');
    setAddressLine2(address?.addressLine2 || '');
    setLandmark(address?.landmark || '');
    setCity(address?.city || '');
    setState(address?.state || 'Rajasthan');
    setPostalCode(address?.postalCode || '');
    setError(null);
    setSavedMessage(null);
    setEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    setSaving(true);
    setError(null);
    setSavedMessage(null);

    try {
      const res = await fetch(PATHS.api.account.address, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          phone,
          addressLine1,
          addressLine2,
          landmark,
          city,
          state,
          postalCode,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.address) {
        throw new Error(data.error || 'Failed to save delivery address');
      }

      setAddress(data.address);
      setEditing(false);
      setSavedMessage('Delivery address saved. It will auto-fill at checkout.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save address');
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-md focus:border-blue-600 focus-ring text-slate-900';

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-blue-600" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-slate-900">Saved Delivery Address</h2>
        </div>
        {address && !editing && (
          <button
            type="button"
            onClick={handleOpenEdit}
            className="btn-secondary text-xs min-h-[38px] px-3 py-1.5 inline-flex items-center gap-1.5"
          >
            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Edit</span>
          </button>
        )}
      </div>

      {savedMessage && (
        <div
          role="status"
          aria-live="polite"
          className="p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-700 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{savedMessage}</span>
        </div>
      )}

      {!editing && address ? (
        <div className="p-5 bg-white border border-slate-200 rounded-lg text-xs sm:text-sm text-slate-600 space-y-1">
          <p className="font-semibold text-slate-900">{address.name}</p>
          <p>{address.addressLine1}</p>
          {address.addressLine2 && <p>{address.addressLine2}</p>}
          {address.landmark && <p>Landmark: {address.landmark}</p>}
          <p className="lining-nums tabular-nums">
            {address.city}, {address.state} - {address.postalCode}
          </p>
          <p className="pt-1 text-slate-700 lining-nums tabular-nums">
            Phone: <span className="font-medium">{address.phone}</span>
          </p>
        </div>
      ) : (
        <form
          onSubmit={handleSave}
          className="p-5 bg-white border border-slate-200 rounded-lg space-y-4"
        >
          {error && (
            <div
              role="alert"
              className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="profile-addr-name" className="block text-xs font-medium text-slate-700">
                Full Name <span aria-hidden="true">*</span>
              </label>
              <input
                id="profile-addr-name"
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
                placeholder="Recipient full name"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="profile-addr-phone" className="block text-xs font-medium text-slate-700">
                Mobile Phone (10 digits) <span aria-hidden="true">*</span>
              </label>
              <input
                id="profile-addr-phone"
                type="tel"
                inputMode="tel"
                required
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={inputClass}
                placeholder="e.g. 9829012345"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="profile-addr-line1" className="block text-xs font-medium text-slate-700">
                House / Flat / Building Address <span aria-hidden="true">*</span>
              </label>
              <input
                id="profile-addr-line1"
                type="text"
                required
                autoComplete="address-line1"
                value={addressLine1}
                onChange={(e) => setAddressLine1(e.target.value)}
                className={inputClass}
                placeholder="Flat / House number, Building, Street"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="profile-addr-line2" className="block text-xs font-medium text-slate-700">
                Area / Locality (Optional)
              </label>
              <input
                id="profile-addr-line2"
                type="text"
                autoComplete="address-line2"
                value={addressLine2}
                onChange={(e) => setAddressLine2(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="profile-addr-landmark" className="block text-xs font-medium text-slate-700">
                Landmark (Optional)
              </label>
              <input
                id="profile-addr-landmark"
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="profile-addr-city" className="block text-xs font-medium text-slate-700">
                City <span aria-hidden="true">*</span>
              </label>
              <input
                id="profile-addr-city"
                type="text"
                required
                autoComplete="address-level2"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="profile-addr-state" className="block text-xs font-medium text-slate-700">
                State <span aria-hidden="true">*</span>
              </label>
              <select
                id="profile-addr-state"
                value={state}
                onChange={(e) => setState(e.target.value)}
                className={inputClass}
              >
                {INDIAN_STATES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="profile-addr-pin" className="block text-xs font-medium text-slate-700">
                Postal PIN Code (6 digits) <span aria-hidden="true">*</span>
              </label>
              <input
                id="profile-addr-pin"
                type="text"
                inputMode="numeric"
                required
                maxLength={6}
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                className={inputClass}
                placeholder="e.g. 313301"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="btn-primary text-xs min-h-[44px] px-5"
            >
              {saving ? 'Saving...' : 'Save Address'}
            </button>
            {address && (
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setError(null);
                }}
                className="btn-secondary text-xs min-h-[44px] px-4"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
