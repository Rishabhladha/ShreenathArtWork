'use client';

import React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';

export interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  side?: 'right' | 'left' | 'bottom';
  width?: string;
}

export function Drawer({
  open,
  onOpenChange,
  title,
  description,
  children,
  side = 'right',
  width = 'max-w-md',
}: DrawerProps) {
  const positionClasses = {
    right: 'inset-y-0 right-0 h-full border-l',
    left: 'inset-y-0 left-0 h-full border-r',
    bottom: 'inset-x-0 bottom-0 max-h-[85vh] border-t rounded-t-card',
  }[side];

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#1A1613]/60 backdrop-blur-xs transition-opacity duration-250 ease-out" />
        <DialogPrimitive.Content
          className={`fixed z-50 w-full ${width} ${positionClasses} bg-[#FBF8F3] border-[#D9CDB8] shadow-drawer flex flex-col focus:outline-none transition-transform duration-250 ease-out`}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-5 border-b border-[#D9CDB8] shrink-0">
            <div>
              {title && (
                <DialogPrimitive.Title className="font-serif text-lg sm:text-xl font-bold text-[#1A1613]">
                  {title}
                </DialogPrimitive.Title>
              )}
              {description && (
                <DialogPrimitive.Description className="text-xs text-[#5C554C] mt-0.5">
                  {description}
                </DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close className="rounded-gallery p-1.5 text-[#8A8175] hover:text-[#1A1613] hover:bg-[#EDE6DA] focus-ring transition-colors">
              <X className="w-5 h-5" />
              <span className="sr-only">Close drawer</span>
            </DialogPrimitive.Close>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-5">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
