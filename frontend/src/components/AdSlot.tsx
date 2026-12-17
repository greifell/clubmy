'use client';

import { useEffect, useRef } from 'react';

import { ADSENSE_CLIENT } from '@/lib/site';

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

/**
 * Bloco de anúncio manual do AdSense. Não renderiza nada enquanto o ID de editor
 * ou o ID do bloco não estiverem configurados.
 */
export function AdSlot({ slot, className = '' }: { slot: string; className?: string }) {
  const pushed = useRef(false);

  useEffect(() => {
    if (!ADSENSE_CLIENT || !slot || pushed.current) return;
    pushed.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // O script do AdSense pode ser bloqueado por bloqueadores de anúncio.
    }
  }, [slot]);

  if (!ADSENSE_CLIENT || !slot) return null;

  return (
    <aside aria-label="Publicidade" className={`my-6 ${className}`}>
      <p className="mb-1 text-center text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">Publicidade</p>
      <ins
        className="adsbygoogle block min-h-[100px]"
        style={{ display: 'block' }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  );
}
