'use client';

import React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';

export interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '4xl';
}

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  maxWidth = 'md',
}: ModalProps) {
  const maxWClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '4xl': 'max-w-4xl',
  }[maxWidth];

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#1A1613]/60 backdrop-blur-xs transition-opacity duration-200" />
        <DialogPrimitive.Content
          className={`fixed left-1/2 top-1/2 z-50 w-full ${maxWClasses} -translate-x-1/2 -translate-y-1/2 rounded-modal bg-[#FBF8F3] border border-[#D9CDB8] p-6 shadow-modal duration-200 focus:outline-none`}
        >
          <div className="flex items-center justify-between border-b border-[#D9CDB8] pb-4 mb-4">
            <div>
              {title && (
                <DialogPrimitive.Title className="font-serif text-xl sm:text-2xl font-bold text-[#1A1613]">
                  {title}
                </DialogPrimitive.Title>
              )}
              {description && (
                <DialogPrimitive.Description className="text-xs text-[#5C554C] mt-1">
                  {description}
                </DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close className="rounded-gallery p-1.5 text-[#8A8175] hover:text-[#1A1613] hover:bg-[#EDE6DA] focus-ring transition-colors">
              <X className="w-5 h-5" />
              <span className="sr-only">Close</span>
            </DialogPrimitive.Close>
          </div>

          <div>{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
