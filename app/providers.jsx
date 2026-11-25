'use client';

import { SessionProvider } from 'next-auth/react';
import { ToastProvider } from '@/src/context/ToastContext';
import { CartProvider } from '@/src/context/CartContext';
import { CartDrawer } from '@/src/components/common';
import GlobalBrandLoader from '@/src/components/common/GlobalBrandLoader/GlobalBrandLoader';

export default function Providers({ children }) {
  return (
    <SessionProvider>
      <ToastProvider>
        <CartProvider>
          <GlobalBrandLoader />
          {children}
          <CartDrawer />
        </CartProvider>
      </ToastProvider>
    </SessionProvider>
  );
}
