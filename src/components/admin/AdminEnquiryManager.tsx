'use client';

import React, { useState } from 'react';
import { ContactMessage, CustomOrderRequest, InquiryStatus } from '@prisma/client';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { MailQuestion, Mail, Phone, Calendar, CheckCircle2, AlertCircle, ExternalLink } from 'lucide-react';

export function AdminEnquiryManager({
  messages,
  customOrders,
}: {
  messages: ContactMessage[];
  customOrders: CustomOrderRequest[];
}) {
  const [tab, setTab] = useState<'custom' | 'contact'>('custom');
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
    <div className="space-y-4">
      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setTab('custom')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors ${
            tab === 'custom'
              ? 'bg-blue-600 text-white shadow-2xs'
              : 'text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/70'
          }`}
        >
          <span>Custom Artwork Commissions</span>
          <span className="font-mono px-1.5 py-0.2 rounded-full text-[10px] bg-white/20">
            {itemsList.custom.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTab('contact')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors ${
            tab === 'contact'
              ? 'bg-blue-600 text-white shadow-2xs'
              : 'text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/70'
          }`}
        >
          <span>General Contact Inquiries</span>
          <span className="font-mono px-1.5 py-0.2 rounded-full text-[10px] bg-white/20">
            {itemsList.contact.length}
          </span>
        </button>
      </div>

      {/* Tab 1: Custom Commissions */}
      {tab === 'custom' && (
        <div className="space-y-3">
          {itemsList.custom.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-400 bg-white border border-slate-200 rounded-xl">
              No bespoke commission requests received yet.
            </div>
          ) : (
            itemsList.custom.map((req) => (
              <div
                key={req.id}
                className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-3 text-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="font-bold text-sm text-slate-900">{req.name}</h3>
                    <div className="flex items-center gap-4 text-slate-500 font-mono text-[11px] mt-0.5">
                      <a href={`mailto:${req.email}`} className="text-blue-600 hover:underline">
                        {req.email}
                      </a>
                      <a href={`tel:${req.phone}`} className="hover:underline">
                        {req.phone}
                      </a>
                      <span>{new Date(req.createdAt).toLocaleDateString('en-IN')}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <StatusBadge status={req.status} />
                    <select
                      value={req.status}
                      disabled={savingId === req.id}
                      onChange={(e) => handleUpdate('custom_order', req.id, e.target.value as InquiryStatus)}
                      className="px-2 py-1 text-xs border border-slate-200 rounded-lg bg-slate-50 font-medium text-slate-800"
                    >
                      <option value="NEW">NEW</option>
                      <option value="IN_PROGRESS">IN PROGRESS</option>
                      <option value="CLOSED">RESOLVED</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono text-[11px] text-slate-600">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">Medium / Style</span>
                    <span className="font-semibold text-slate-800">{req.medium || 'Traditional Stone Pigment'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">Preferred Dimensions</span>
                    <span className="font-semibold text-slate-800">{req.dimensions || 'Custom Size'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">Budget Estimation</span>
                    <span className="font-semibold text-slate-800">{req.budget || 'Open / Discussion'}</span>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-lg text-slate-700 leading-relaxed">
                  <span className="font-semibold text-slate-900 block mb-0.5 text-[11px]">Artwork Vision & Requirements:</span>
                  {req.description}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 2: General Messages */}
      {tab === 'contact' && (
        <div className="space-y-3">
          {itemsList.contact.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-400 bg-white border border-slate-200 rounded-xl">
              No general inquiries received yet.
            </div>
          ) : (
            itemsList.contact.map((msg) => (
              <div
                key={msg.id}
                className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-3 text-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="font-bold text-sm text-slate-900">{msg.subject}</h3>
                    <p className="text-slate-500 font-mono text-[11px] mt-0.5">
                      From: <span className="font-semibold text-slate-800">{msg.name}</span> •{' '}
                      <a href={`mailto:${msg.email}`} className="text-blue-600 hover:underline">{msg.email}</a> •{' '}
                      {new Date(msg.createdAt).toLocaleDateString('en-IN')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <StatusBadge status={msg.status} />
                    <select
                      value={msg.status}
                      disabled={savingId === msg.id}
                      onChange={(e) => handleUpdate('contact', msg.id, e.target.value as InquiryStatus)}
                      className="px-2 py-1 text-xs border border-slate-200 rounded-lg bg-slate-50 font-medium text-slate-800"
                    >
                      <option value="NEW">NEW</option>
                      <option value="IN_PROGRESS">IN PROGRESS</option>
                      <option value="CLOSED">RESOLVED</option>
                    </select>
                  </div>
                </div>

                <p className="p-3 bg-slate-50 rounded-lg text-slate-700 leading-relaxed">
                  {msg.message}
                </p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
