'use client';

import React, { useState } from 'react';
import { ContactMessage, CustomOrderRequest, InquiryStatus } from '@prisma/client';

export function AdminEnquiryManager({
  messages,
  customOrders,
}: {
  messages: ContactMessage[];
  customOrders: CustomOrderRequest[];
}) {
  const [tab, setTab] = useState<'contact' | 'custom'>('custom');
  const [itemsList, setItemsList] = useState({ contact: messages, custom: customOrders });
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleUpdate = async (type: 'contact' | 'custom_order', id: string, newStatus: InquiryStatus) => {
    setSavingId(id);
    setError(null);
    try {
      const res = await fetch('/api/admin/enquiries', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, id, status: newStatus }),
      });
      if (res.ok) {
        if (type === 'custom_order') {
          setItemsList((prev) => ({
            ...prev,
            custom: prev.custom.map((i) => (i.id === id ? { ...i, status: newStatus } : i)),
          }));
        } else {
          setItemsList((prev) => ({
            ...prev,
            contact: prev.contact.map((i) => (i.id === id ? { ...i, status: newStatus } : i)),
          }));
        }
      } else {
        const data = await res.json();
        setError(data.error || 'Failed to update enquiry status.');
      }
    } catch {
      setError('Technical error updating status. Please try again.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-md text-xs text-rose-800">
          {error}
        </div>
      )}
      <div className="flex border-b border-[#E2E8F0] text-xs">
        <button
          type="button"
          onClick={() => setTab('custom')}
          className={`py-2 px-4 border-b-2 font-medium transition-colors ${
            tab === 'custom'
              ? 'border-[#0B132B] text-[#0F172A] font-semibold'
              : 'border-transparent text-slate-500 hover:text-[#0F172A]'
          }`}
        >
          Custom Commission Requests ({itemsList.custom.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('contact')}
          className={`py-2 px-4 border-b-2 font-medium transition-colors ${
            tab === 'contact'
              ? 'border-[#0B132B] text-[#0F172A] font-semibold'
              : 'border-transparent text-slate-500 hover:text-[#0F172A]'
          }`}
        >
          Contact Messages ({itemsList.contact.length})
        </button>
      </div>

      {tab === 'custom' && (
        <div className="space-y-4">
          {itemsList.custom.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-8">
              No custom commission requests received yet.
            </p>
          ) : (
            itemsList.custom.map((item) => (
              <div
                key={item.id}
                className="admin-card p-5 space-y-3 text-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#F1F5F9] pb-3">
                  <div>
                    <span className="font-serif font-bold text-base text-[#0F172A]">
                      {item.name}
                    </span>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Phone: <a href={`tel:${item.phone}`} className="text-[#D4AF37] font-semibold hover:underline">{item.phone}</a>{' '}
                      | Email: {item.email}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Received on {new Date(item.createdAt).toLocaleString('en-IN')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 text-[10px] rounded-xs font-semibold border ${
                        item.status === 'NEW'
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : item.status === 'IN_PROGRESS'
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {item.status}
                    </span>
                    <select
                      value={item.status}
                      onChange={(e) => handleUpdate('custom_order', item.id, e.target.value as InquiryStatus)}
                      disabled={savingId === item.id}
                      className="px-2 py-1 text-[11px] bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#0F172A] focus:bg-white focus:border-[#D4AF37] focus:outline-none"
                    >
                      <option value="NEW">New</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="CLOSED">Closed</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-slate-600">
                  <div>
                    <span className="text-slate-400 block">Medium:</span>
                    <span className="font-medium text-[#0F172A]">{item.medium || 'Traditional stone pigments'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Dimensions:</span>
                    <span className="font-medium text-[#0F172A]">{item.dimensions || 'Standard sanctum size'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Budget:</span>
                    <span className="font-medium text-[#0F172A]">{item.budget || 'Open / Discussion'}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#F1F5F9]">
                  <p className="text-slate-600 leading-relaxed whitespace-pre-line">
                    {item.description}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'contact' && (
        <div className="space-y-4">
          {itemsList.contact.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-8">
              No contact messages received yet.
            </p>
          ) : (
            itemsList.contact.map((msg) => (
              <div
                key={msg.id}
                className="admin-card p-5 space-y-3 text-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#F1F5F9] pb-3">
                  <div>
                    <span className="font-serif font-bold text-base text-[#0F172A]">
                      {msg.name}
                    </span>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Email: {msg.email} {msg.phone ? `| Phone: ${msg.phone}` : ''}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Subject: <strong>{msg.subject}</strong> | Received on{' '}
                      {new Date(msg.createdAt).toLocaleString('en-IN')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={msg.status}
                      onChange={(e) => handleUpdate('contact', msg.id, e.target.value as InquiryStatus)}
                      disabled={savingId === msg.id}
                      className="px-2 py-1 text-[11px] bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-[#0F172A] focus:bg-white focus:border-[#D4AF37] focus:outline-none"
                    >
                      <option value="NEW">New</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="CLOSED">Closed</option>
                    </select>
                  </div>
                </div>

                <div>
                  <p className="text-slate-600 leading-relaxed whitespace-pre-line">
                    {msg.message}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

