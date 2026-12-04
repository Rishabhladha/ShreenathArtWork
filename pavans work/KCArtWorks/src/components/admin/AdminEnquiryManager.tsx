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
      setError('Failed to update status. Please try again.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="p-3 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/60 rounded-md text-xs text-red-700 dark:text-red-300"
        >
          {error}
        </div>
      )}
      <div role="tablist" aria-label="Inquiry categories" className="flex border-b border-[#DEC99C] dark:border-neutral-800 text-xs">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'custom'}
          onClick={() => setTab('custom')}
          className={`min-h-[44px] py-2.5 px-4 border-b-2 font-medium transition-colors focus-ring ${
            tab === 'custom'
              ? 'border-[#9E7205] dark:border-[#C59B27] text-[#8C6205] dark:text-[#E5C158] font-semibold'
              : 'border-transparent text-[#7A694F] dark:text-neutral-400 hover:text-[#231C10] dark:hover:text-neutral-100'
          }`}
        >
          Custom Commission Requests ({itemsList.custom.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'contact'}
          onClick={() => setTab('contact')}
          className={`min-h-[44px] py-2.5 px-4 border-b-2 font-medium transition-colors focus-ring ${
            tab === 'contact'
              ? 'border-[#9E7205] dark:border-[#C59B27] text-[#8C6205] dark:text-[#E5C158] font-semibold'
              : 'border-transparent text-[#7A694F] dark:text-neutral-400 hover:text-[#231C10] dark:hover:text-neutral-100'
          }`}
        >
          Contact Messages ({itemsList.contact.length})
        </button>
      </div>

      {tab === 'custom' && (
        <div role="tabpanel" className="space-y-4">
          {itemsList.custom.length === 0 ? (
            <div className="p-10 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg text-xs text-[#7A694F] dark:text-neutral-400 text-center">
              No custom commission requests received yet.
            </div>
          ) : (
            itemsList.custom.map((item) => (
              <div
                key={item.id}
                className="p-5 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-3 text-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#DEC99C] dark:border-neutral-800 pb-3">
                  <div>
                    <span className="font-bold text-base text-[#231C10] dark:text-neutral-100">
                      {item.name}
                    </span>
                    <p className="text-xs text-[#4A3E2D] dark:text-neutral-300">
                      Phone: <a href={`tel:${item.phone}`} className="text-[#8C6205] dark:text-[#E5C158] hover:underline font-medium">{item.phone}</a>{' '}
                      • Email: {item.email}
                    </p>
                    <p className="text-[11px] text-[#7A694F] dark:text-neutral-500">
                      Received on {new Date(item.createdAt).toLocaleString('en-IN')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <label htmlFor={`custom-status-${item.id}`} className="sr-only">
                      Status for commission from {item.name}
                    </label>
                    <select
                      id={`custom-status-${item.id}`}
                      value={item.status}
                      onChange={(e) => handleUpdate('custom_order', item.id, e.target.value as InquiryStatus)}
                      disabled={savingId === item.id}
                      className="min-h-[36px] px-2.5 py-1 text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 focus:border-[#9E7205] dark:focus:border-[#B8860B] focus-ring"
                    >
                      <option value="NEW">New</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="CLOSED">Closed</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-[#4A3E2D] dark:text-neutral-300">
                  <div>
                    <span className="text-[#7A694F] dark:text-neutral-500 block">Medium:</span>
                    <span>{item.medium || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[#7A694F] dark:text-neutral-500 block">Dimensions:</span>
                    <span>{item.dimensions || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[#7A694F] dark:text-neutral-500 block">Budget:</span>
                    <span>{item.budget || '—'}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#E8DAC0] dark:border-neutral-800">
                  <p className="text-[#4A3E2D] dark:text-neutral-300 leading-relaxed whitespace-pre-line">
                    {item.description}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'contact' && (
        <div role="tabpanel" className="space-y-4">
          {itemsList.contact.length === 0 ? (
            <div className="p-10 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg text-xs text-[#7A694F] dark:text-neutral-400 text-center">
              No contact messages received yet.
            </div>
          ) : (
            itemsList.contact.map((msg) => (
              <div
                key={msg.id}
                className="p-5 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-3 text-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#DEC99C] dark:border-neutral-800 pb-3">
                  <div>
                    <span className="font-bold text-base text-[#231C10] dark:text-neutral-100">
                      {msg.name}
                    </span>
                    <p className="text-xs text-[#4A3E2D] dark:text-neutral-300">
                      Email: {msg.email} {msg.phone ? `• Phone: ${msg.phone}` : ''}
                    </p>
                    <p className="text-[11px] text-[#7A694F] dark:text-neutral-500">
                      Subject: <strong className="text-[#231C10] dark:text-neutral-100">{msg.subject}</strong> • Received{' '}
                      {new Date(msg.createdAt).toLocaleString('en-IN')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <label htmlFor={`contact-status-${msg.id}`} className="sr-only">
                      Status for message from {msg.name}
                    </label>
                    <select
                      id={`contact-status-${msg.id}`}
                      value={msg.status}
                      onChange={(e) => handleUpdate('contact', msg.id, e.target.value as InquiryStatus)}
                      disabled={savingId === msg.id}
                      className="min-h-[36px] px-2.5 py-1 text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 focus:border-[#9E7205] dark:focus:border-[#B8860B] focus-ring"
                    >
                      <option value="NEW">New</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="CLOSED">Closed</option>
                    </select>
                  </div>
                </div>

                <div>
                  <p className="text-[#4A3E2D] dark:text-neutral-300 leading-relaxed whitespace-pre-line">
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
