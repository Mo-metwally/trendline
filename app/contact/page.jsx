'use client';

import React, { useEffect, Suspense } from 'react';
import { useRouter } from 'next/navigation';
import { BrandLogoFallback } from '@/src/components/common/GlobalBrandLoader/GlobalBrandLoader';
import useTrendlineLang, { formatLangHref } from '@/src/hooks/useTrendlineLang';

function ContactRedirectContent() {
  const router = useRouter();
  const { lang } = useTrendlineLang('ar');

  useEffect(() => {
    try {
      sessionStorage.setItem('tl_scroll_to_contact', '1');
    } catch (_err) {
      // ignore
    }
    router.replace(formatLangHref('/#contact-section', lang));
  }, [router, lang]);

  return <BrandLogoFallback />;
}

export default function ContactPage() {
  return (
    <Suspense fallback={<BrandLogoFallback />}>
      <ContactRedirectContent />
    </Suspense>
  );
}
