'use client';

import React, { useState } from 'react';
import { signOut } from 'next-auth/react';
import { ShieldAlert, Trash2, AlertCircle } from 'lucide-react';

export function DeleteAccountSection() {
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmationText, setConfirmationText] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (confirmationText !== 'DELETE MY ACCOUNT') {
      setError('Please type "DELETE MY ACCOUNT" exactly as requested to confirm.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmationText, password }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        alert(data.message);
        signOut({ callbackUrl: '/' });
      } else {
        setError(data.error || 'Failed to delete account.');
      }
    } catch {
      setError('Network error occurred.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pt-8 border-t border-[#D9CDB8] space-y-4">
      <div className="p-5 bg-white border border-[#D9CDB8] rounded-md space-y-3">
        <div className="flex items-center gap-2 text-[#A63A2B]">
          <ShieldAlert className="w-4 h-4" />
          <h3 className="font-serif text-sm font-semibold text-[#1A1613]">
            Privacy & Data Rights (DPDP Act 2023)
          </h3>
        </div>
        <p className="text-xs text-[#5C554C] leading-relaxed">
          Under the Digital Personal Data Protection Act 2023 of India, you retain the legal right to erase your collector profile, addresses, and wishlist. Taxation transaction records required by GST law will be permanently anonymized.
        </p>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="text-xs text-[#A63A2B] hover:underline font-medium flex items-center gap-1.5 pt-1"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Delete Account & Personal Data</span>
        </button>
      </div>

      {/* Confirmation Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Account Deletion"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A1613]/70 backdrop-blur-sm"
        >
          <div className="w-full max-w-md bg-white rounded-md border border-[#A63A2B] p-6 space-y-4 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center gap-2 text-[#A63A2B]">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <h4 className="font-serif text-base font-semibold text-[#1A1613]">
                Confirm Permanent Account Deletion
              </h4>
            </div>

            <p className="text-xs text-[#5C554C] leading-relaxed">
              This action is permanent and cannot be undone. All saved delivery addresses, wishlist items, and session tokens will be permanently erased.
            </p>

            {error && (
              <div className="p-2.5 bg-[#A63A2B]/10 border border-[#A63A2B] rounded-xs text-xs text-[#A63A2B]">
                {error}
              </div>
            )}

            <form onSubmit={handleDelete} className="space-y-3 pt-1">
              <div>
                <label className="block text-xs font-medium text-[#1A1613] mb-1">
                  Type <span className="font-mono font-bold text-[#A63A2B]">DELETE MY ACCOUNT</span> to confirm:
                </label>
                <input
                  type="text"
                  required
                  value={confirmationText}
                  onChange={(e) => setConfirmationText(e.target.value)}
                  placeholder="DELETE MY ACCOUNT"
                  className="w-full px-3 py-2 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs font-mono focus-ring"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1A1613] mb-1">
                  Enter Account Password:
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full px-3 py-2 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#EDE6DA]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-secondary text-xs py-2 px-4"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || confirmationText !== 'DELETE MY ACCOUNT'}
                  className="btn-primary text-xs py-2 px-5 bg-[#A63A2B] hover:bg-[#8C2E20] text-white disabled:opacity-50"
                >
                  {loading ? 'Erasing...' : 'Permanently Delete'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
