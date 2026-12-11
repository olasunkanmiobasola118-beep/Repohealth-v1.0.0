import { useEffect, type RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useGsapContext(
  scopeRef: RefObject<HTMLElement | null>,
  setup: (ctx: gsap.Context) => void,
  deps: ReadonlyArray<unknown> = []
) {
  useEffect(() => {
    if (typeof window === 'undefined' || !scopeRef.current) return;
    if (prefersReducedMotion()) return;

    const ctx = gsap.context((self) => {
      setup(self);
    }, scopeRef);

    return () => {
      ctx.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export function useScrollProgressRef(
  triggerRef: RefObject<HTMLElement | null>,
  progressRef: RefObject<number>,
  options?: {
    start?: string;
    end?: string;
    onProgress?: (progress: number) => void;
  }
) {
  useEffect(() => {
    if (typeof window === 'undefined' || !triggerRef.current) return;
    if (prefersReducedMotion()) {
      progressRef.current = 0.65;
      options?.onProgress?.(0.65);
      return;
    }

    const st = ScrollTrigger.create({
      trigger: triggerRef.current,
      start: options?.start || 'top 80%',
      end: options?.end || 'bottom 30%',
      scrub: 0.6,
      onUpdate: (self) => {
        progressRef.current = self.progress;
        options?.onProgress?.(self.progress);
      },
    });

    return () => {
      st.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
