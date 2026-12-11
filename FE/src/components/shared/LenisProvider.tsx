'use client';

import { useEffect } from 'react';
import type Lenis from 'lenis';

export function LenisProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce), (pointer: coarse)').matches) return;
    let cancelled = false;
    let lenis: Lenis | undefined;
    let id = 0;
    import('lenis').then(({ default: SmoothScroll }) => {
      if (cancelled) return;
      lenis = new SmoothScroll({
        duration: 1.2,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        touchMultiplier: 2,
        // Leave horizontal trackpad gestures to native horizontal carousels.
        virtualScroll: ({ deltaX, deltaY }) => Math.abs(deltaY) >= Math.abs(deltaX),
      });
      function raf(time: number) {
        lenis?.raf(time);
        id = requestAnimationFrame(raf);
      }
      id = requestAnimationFrame(raf);
    }).catch(() => { /* Native scrolling remains available if the enhancement fails to load. */ });

    return () => {
      cancelled = true;
      cancelAnimationFrame(id);
      lenis?.destroy();
    };
  }, []);

  return <>{children}</>;
}
