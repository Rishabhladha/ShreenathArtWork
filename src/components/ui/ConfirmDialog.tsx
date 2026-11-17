'use client';

import React from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { AlertTriangle } from 'lucide-react';

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  itemName: string;
  actionType?: 'delete' | 'archive' | 'cancel' | 'discard';
  onConfirm: () => void | Promise<void>;
  loading?: boolean;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title = 'Confirm Destructive Action',
  itemName,
  actionType = 'delete',
  onConfirm,
  loading = false,
}: ConfirmDialogProps) {
  const actionVerbs = {
    delete: 'permanently delete',
    archive: 'archive',
    cancel: 'cancel',
    discard: 'discard changes to',
  }[actionType];

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      maxWidth="sm"
      title={
        <span className="flex items-center gap-2 text-[#A63A2B]">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{title}</span>
        </span>
      }
    >
      <div className="space-y-4 text-left">
        <p className="text-sm text-[#1A1613] leading-relaxed">
          Are you sure you want to {actionVerbs}{' '}
          <span className="font-semibold text-[#1A1613] bg-[#EDE6DA] px-1 py-0.5 rounded-xs font-mono">
            &ldquo;{itemName}&rdquo;
          </span>
          ? This action cannot be undone.
        </p>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#D9CDB8]">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            size="sm"
            loading={loading}
            onClick={async () => {
              await onConfirm();
              onOpenChange(false);
            }}
          >
            Confirm {actionType.charAt(0).toUpperCase() + actionType.slice(1)}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
