'use client';

import React, { useState } from 'react';
import { performClientSignOut } from '@/lib/client-logout';
import { LogOut } from 'lucide-react';
import { PATHS } from '@/lib/paths';

export function SignOutButton() {
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = () => {
    if (signingOut) return;
    setSigningOut(true);
    performClientSignOut({
      redirectTo: PATHS.home,
      onError: () => {
        setSigningOut(false);
      },
    });
  };

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={signingOut}
      className="btn-secondary text-xs py-2 px-3.5 min-h-[44px]"
    >
      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
      <span>{signingOut ? 'Signing Out...' : 'Sign Out'}</span>
    </button>
  );
}
