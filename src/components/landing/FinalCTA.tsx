import { Suspense, lazy, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, GitBranch } from 'lucide-react';
import { useNearViewport } from './three/useNearViewport';

const LazyFinalCTA3DScene = lazy(() =>
  import('./three/FinalCTA3DScene').then((m) => ({ default: m.FinalCTA3DScene }))
);

export function FinalCTA() {
  const sectionRef = useRef<HTMLElement>(null);
  const nearViewport = useNearViewport(sectionRef, '450px 0px');

  return (
    <section
      ref={sectionRef}
      className="relative py-24 lg:py-32 bg-[var(--rh-bg)] text-[var(--rh-text)] overflow-hidden transition-colors duration-200"
    >
      {/* Subtle 3D Lattice Atmosphere */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        {nearViewport ? (
          <Suspense fallback={null}>
            <LazyFinalCTA3DScene />
          </Suspense>
        ) : null}
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background:
            'linear-gradient(to bottom, var(--rh-bg) 0%, color-mix(in srgb, var(--rh-bg) 52%, transparent) 50%, var(--rh-bg) 100%)',
        }}
      />

      <div className="relative z-20 max-w-[920px] mx-auto px-4 sm:px-6 lg:px-10 text-center space-y-6 landing-reveal">
        <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.2em] text-[var(--rh-accent-soft)]">
          <span className="h-[1px] w-5 bg-[var(--rh-cyan)]" aria-hidden="true" />
          <span>Start With One Repository</span>
          <span className="h-[1px] w-5 bg-[var(--rh-cyan)]" aria-hidden="true" />
        </div>

        <h2 className="font-display font-bold text-3xl sm:text-5xl lg:text-[54px] leading-[1.06] tracking-[-0.03em] text-[var(--rh-text)] text-balance">
          Give your repository the attention it deserves.
        </h2>

        <p className="text-base sm:text-lg text-[var(--rh-text-muted)] max-w-xl mx-auto leading-relaxed">
          Find problems earlier. Understand your code better. Build with confidence.
        </p>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-4">
          <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }}>
            <Link
              to="/register?connect=github"
              className="inline-flex items-center gap-2.5 px-7 py-4 rounded-lg bg-[var(--rh-accent)] hover:brightness-110 text-white text-sm font-semibold border border-emerald-400/35 shadow-[0_10px_36px_rgba(22,91,67,0.3)] transition-all focus-visible:outline-2 focus-visible:outline-[var(--rh-cyan)]"
            >
              <GitBranch className="h-4 w-4" aria-hidden="true" />
              <span>Connect your GitHub</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </motion.div>

          <Link
            to="/documentation"
            className="inline-flex items-center px-5 py-4 rounded-lg border border-[var(--rh-border-strong)] bg-[var(--rh-surface)]/95 hover:border-[var(--rh-cyan)]/60 text-sm font-medium text-[var(--rh-text-secondary)] hover:text-[var(--rh-text)] transition-colors focus-visible:outline-2 focus-visible:outline-[var(--rh-cyan)]"
          >
            Read documentation
          </Link>
        </div>
      </div>
    </section>
  );
}
