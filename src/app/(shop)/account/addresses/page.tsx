'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { MapPin, Plus, Trash2, Edit2, Check, ArrowLeft, AlertCircle } from 'lucide-react';
import { PATHS } from '@/lib/paths';

interface AddressItem {
  id: string;
  name: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string | null;
  landmark?: string | null;
  city: string;
  state: string;
  postalCode: string;
  isDefault: boolean;
}

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Delhi', 'Chandigarh', 'Puducherry', 'Jammu and Kashmir', 'Ladakh'
];

export default function AccountAddressesPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    landmark: '',
    city: '',
    state: 'Rajasthan',
    postalCode: '',
    isDefault: false,
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push(PATHS.account.login('/account/addresses'));
    }
  }, [status, router]);

  useEffect(() => {
    let ignore = false;
    if (status === 'authenticated') {
      fetch('/api/account/addresses')
        .then((res) => res.json())
        .then((data) => {
          if (!ignore && data.addresses) {
            setAddresses(data.addresses);
          }
        })
        .catch((err) => {
          console.error('Failed to load addresses', err);
        })
        .finally(() => {
          if (!ignore) setLoading(false);
        });
    }
    return () => {
      ignore = true;
    };
  }, [status]);

  const loadAddresses = async () => {
    try {
      const res = await fetch('/api/account/addresses');
      const data = await res.json();
      if (res.ok && data.addresses) {
        setAddresses(data.addresses);
      }
    } catch (err) {
      console.error('Failed to load addresses', err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenNew = () => {
    setEditingId(null);
    setFormData({
      name: session?.user?.name || '',
      phone: '',
      addressLine1: '',
      addressLine2: '',
      landmark: '',
      city: '',
      state: 'Rajasthan',
      postalCode: '',
      isDefault: addresses.length === 0,
    });
    setError(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (addr: AddressItem) => {
    setEditingId(addr.id);
    setFormData({
      name: addr.name,
      phone: addr.phone,
      addressLine1: addr.addressLine1,
      addressLine2: addr.addressLine2 || '',
      landmark: addr.landmark || '',
      city: addr.city,
      state: addr.state,
      postalCode: addr.postalCode,
      isDefault: addr.isDefault,
    });
    setError(null);
    setFormOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to remove this delivery address?')) return;
    try {
      const res = await fetch(`/api/account/addresses?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        loadAddresses();
      }
    } catch {
      alert('Failed to delete address.');
    }
  };

  const handleSetDefault = async (addr: AddressItem) => {
    try {
      const res = await fetch('/api/account/addresses', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...addr, isDefault: true }),
      });
      if (res.ok) {
        loadAddresses();
      }
    } catch {
      alert('Failed to update default address.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const endpoint = '/api/account/addresses';
    const method = editingId ? 'PUT' : 'POST';
    const payload = editingId ? { id: editingId, ...formData } : formData;

    try {
      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) {
        setFormOpen(false);
        loadAddresses();
      } else {
        setError(data.error || 'Failed to save address.');
      }
    } catch {
      setError('Network error occurred.');
    } finally {
      setSubmitting(false);
    }
  };

  if (status === 'loading' || loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-xs text-[#8A8175]">
        Loading your address book...
      </div>
    );
  }

  return (
    <div className="bg-[#FBF8F3] min-h-screen py-10 sm:py-14 text-[#1A1613]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between border-b border-[#D9CDB8] pb-4">
          <Link
            href={PATHS.account.profile}
            className="text-xs text-[#8A8175] hover:text-[#1A1613] flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Collector Profile</span>
          </Link>

          <button
            type="button"
            onClick={handleOpenNew}
            className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add New Address</span>
          </button>
        </div>

        <div>
          <span className="text-xs uppercase tracking-widest text-[#B58A3C] font-mono font-medium block">
            Shipping Destinations
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1A1613] mt-1">
            Saved Delivery Addresses ({addresses.length})
          </h1>
        </div>

        {/* Address Edit / Create Form Modal */}
        {formOpen && (
          <form
            onSubmit={handleSubmit}
            className="p-6 bg-white border border-[#B58A3C] rounded-md space-y-4 shadow-sm animate-in fade-in duration-200"
          >
            <h2 className="font-serif text-base font-semibold text-[#1A1613]">
              {editingId ? 'Edit Address' : 'Add New Shipping Address'}
            </h2>

            {error && (
              <div className="p-3 bg-[#A63A2B]/10 border border-[#A63A2B] rounded-xs text-xs text-[#A63A2B] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1A1613] mb-1">
                  Recipient Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Collector Name"
                  className="w-full px-3 py-2 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1A1613] mb-1">
                  10-Digit Phone *
                </label>
                <input
                  type="tel"
                  maxLength={10}
                  required
                  value={formData.phone}
                  onChange={(e) =>
                    setFormData({ ...formData, phone: e.target.value.replace(/\D/g, '') })
                  }
                  placeholder="9876543210"
                  className="w-full px-3 py-2 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A1613] mb-1">
                House / Flat & Street Address *
              </label>
              <input
                type="text"
                required
                value={formData.addressLine1}
                onChange={(e) => setFormData({ ...formData, addressLine1: e.target.value })}
                placeholder="House No., Building, Street"
                className="w-full px-3 py-2 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1A1613] mb-1">
                  Apartment, Suite (Optional)
                </label>
                <input
                  type="text"
                  value={formData.addressLine2}
                  onChange={(e) => setFormData({ ...formData, addressLine2: e.target.value })}
                  placeholder="Wing, Floor"
                  className="w-full px-3 py-2 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1A1613] mb-1">
                  Prominent Landmark (Optional)
                </label>
                <input
                  type="text"
                  value={formData.landmark}
                  onChange={(e) => setFormData({ ...formData, landmark: e.target.value })}
                  placeholder="Near Temple / Park"
                  className="w-full px-3 py-2 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1A1613] mb-1">
                  City / Town *
                </label>
                <input
                  type="text"
                  required
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  placeholder="e.g. Nathdwara"
                  className="w-full px-3 py-2 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1A1613] mb-1">
                  State *
                </label>
                <select
                  value={formData.state}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring"
                >
                  {INDIAN_STATES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1A1613] mb-1">
                  6-Digit PIN Code *
                </label>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={formData.postalCode}
                  onChange={(e) =>
                    setFormData({ ...formData, postalCode: e.target.value.replace(/\D/g, '') })
                  }
                  placeholder="313301"
                  className="w-full px-3 py-2 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring font-mono"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 cursor-pointer select-none pt-1">
              <input
                type="checkbox"
                checked={formData.isDefault}
                onChange={(e) => setFormData({ ...formData, isDefault: e.target.checked })}
                className="w-4 h-4 text-[#B58A3C] rounded-xs border-[#D9CDB8] focus-ring"
              />
              <span className="text-xs text-[#1A1613]">Set as default shipping address</span>
            </label>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#EDE6DA]">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="btn-secondary text-xs py-2 px-4"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="btn-primary text-xs py-2 px-6 disabled:opacity-50"
              >
                {submitting ? 'Saving...' : 'Save Address'}
              </button>
            </div>
          </form>
        )}

        {/* Address Cards Grid */}
        {addresses.length === 0 && !formOpen ? (
          <div className="p-8 bg-white border border-[#D9CDB8] rounded-md text-center space-y-3">
            <MapPin className="w-8 h-8 text-[#B58A3C] mx-auto" />
            <h3 className="font-serif text-lg font-semibold text-[#1A1613]">
              No Addresses Saved Yet
            </h3>
            <p className="text-xs text-[#5C554C] max-w-sm mx-auto">
              Save your residence or studio addresses for one-click checkout and insured artwork delivery across India.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={handleOpenNew}
                className="btn-primary text-xs py-2 px-5"
              >
                Add Your First Address
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {addresses.map((addr) => (
              <div
                key={addr.id}
                className={`p-5 bg-white border rounded-sm space-y-3 flex flex-col justify-between transition-all ${
                  addr.isDefault
                    ? 'border-[#B58A3C] shadow-xs'
                    : 'border-[#D9CDB8] hover:border-[#1A1613]'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-[#1A1613]">{addr.name}</span>
                    {addr.isDefault ? (
                      <span className="text-[10px] bg-[#4F6B57]/10 text-[#4F6B57] font-semibold px-2 py-0.5 rounded-xs border border-[#4F6B57]/30">
                        Default
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSetDefault(addr)}
                        className="text-[11px] text-[#B58A3C] hover:underline"
                      >
                        Set Default
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-[#5C554C] leading-relaxed">
                    {addr.addressLine1}
                    {addr.addressLine2 ? `, ${addr.addressLine2}` : ''}
                    {addr.landmark ? `, Near ${addr.landmark}` : ''}
                  </p>
                  <p className="text-xs text-[#5C554C]">
                    {addr.city}, {addr.state} - {addr.postalCode}
                  </p>
                  <p className="text-xs text-[#8A8175] font-mono">Mobile: +91 {addr.phone}</p>
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#EDE6DA] text-xs">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(addr)}
                    className="text-[#5C554C] hover:text-[#1A1613] flex items-center gap-1"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(addr.id)}
                    className="text-[#A63A2B] hover:underline flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
