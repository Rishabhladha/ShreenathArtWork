'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PATHS } from '@/lib/paths';
import { User, CheckCircle2, AlertCircle, Pencil, ShieldCheck } from 'lucide-react';

export interface PersonalDetailsData {
  name: string;
  email: string;
  phone: string | null;
  emailVerified: boolean;
}

export function PersonalDetailsForm({ initialUser }: { initialUser: PersonalDetailsData }) {
  const router = useRouter();
  const [profile, setProfile] = useState<PersonalDetailsData>(initialUser);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(initialUser.name);
  const [phone, setPhone] = useState(initialUser.phone || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const handleOpenEdit = () => {
    setName(profile.name);
    setPhone(profile.phone || '');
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
      const res = await fetch(PATHS.api.account.profile, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone }),
      });

      const data = await res.json();
      if (!res.ok || !data.user) {
        throw new Error(data.error || 'Failed to update personal details');
      }

      setProfile({
        name: data.user.name || name,
        email: data.user.email || profile.email,
        phone: data.user.phone || null,
        emailVerified: Boolean(data.user.emailVerified),
      });
      setEditing(false);
      setSavedMessage('Personal details updated.');
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update personal details');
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
          <User className="w-4 h-4 text-blue-600" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-slate-900">Personal Details</h2>
        </div>
        {!editing && (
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

      {!editing ? (
        <div className="p-5 bg-white border border-slate-200 rounded-lg grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs sm:text-sm">
          <div>
            <p className="text-slate-500 text-xs">Full Name</p>
            <p className="font-semibold text-slate-900 mt-0.5">{profile.name || 'Not set'}</p>
          </div>
          <div>
            <p className="text-slate-500 text-xs">Email Address</p>
            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
              <span className="font-medium text-slate-900 break-all">{profile.email}</span>
              {profile.emailVerified && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                  <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                  Verified
                </span>
              )}
            </div>
          </div>
          <div>
            <p className="text-slate-500 text-xs">Mobile Number</p>
            <p className="font-medium text-slate-900 mt-0.5 lining-nums tabular-nums">
              {profile.phone || 'Not provided'}
            </p>
          </div>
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
              <label htmlFor="profile-personal-name" className="block text-xs font-medium text-slate-700">
                Full Name <span aria-hidden="true">*</span>
              </label>
              <input
                id="profile-personal-name"
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
                placeholder="Full name"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="profile-personal-phone" className="block text-xs font-medium text-slate-700">
                Mobile Number (10 digits)
              </label>
              <input
                id="profile-personal-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={inputClass}
                placeholder="e.g. 9829012345"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="btn-primary text-xs min-h-[44px] px-5"
            >
              {saving ? 'Saving...' : 'Save Details'}
            </button>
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
          </div>
        </form>
      )}
    </section>
  );
}
