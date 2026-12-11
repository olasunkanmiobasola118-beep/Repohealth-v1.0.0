import { Suspense, lazy, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, GitBranch, Layers, RotateCcw, ShieldAlert, CheckCircle2, X } from 'lucide-react';
import { REPO_MODULES, RepositoryFallbackVisual } from './three/Repository3DScene';
import { useScrollProgressRef } from '../../hooks/useGsapScroll';

const LazyRepository3DScene = lazy(() =>
  import('./three/Repository3DScene').then((m) => ({ default: m.Repository3DScene }))
);

const PHASE_LABELS: Record<'assembling' | 'scanning' | 'diagnosing' | 'healthy', string> = {
  assembling: 'Assembling module topology',
  scanning: 'Scan wave sweeping dependency graph',
  diagnosing: 'Highlighting flagged code paths',
  healthy: 'Repository topology verified',
};

export function HeroSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const scrollProgressRef = useRef(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [scanTriggerCount, setScanTriggerCount] = useState(0);
  const [phase, setPhase] = useState<'assembling' | 'scanning' | 'diagnosing' | 'healthy'>('assembling');

  useScrollProgressRef(sectionRef, scrollProgressRef, {
    start: 'top top',
    end: 'bottom top',
  });

  const activeModule = REPO_MODULES.find((m) => m.id === (selectedId || hoveredId)) || null;
  const inspectedModule = REPO_MODULES.find((m) => m.id === selectedId) || null;

  const handleReplayScan = () => {
    setPhase('scanning');
    setScanTriggerCount((c) => c + 1);
  };

  return (
    <section
      ref={sectionRef}
      data-phase={phase}
      data-selected-module={selectedId || ''}
      className="relative min-h-[760px] lg:min-h-[840px] bg-[var(--rh-bg)] text-[var(--rh-text)] overflow-hidden pt-16 flex flex-col justify-between border-b border-[var(--rh-border)] transition-colors duration-200"
    >
      {/* Interactive 3D Living Repository Canvas */}
      <div
        data-testid="hero-3d-canvas"
        className="relative h-[280px] sm:h-[320px] lg:h-auto lg:absolute lg:inset-0 z-0 order-2 lg:order-none"
      >
        <Suspense fallback={<RepositoryFallbackVisual selectedId={selectedId} onSelect={setSelectedId} />}>
          <LazyRepository3DScene
            selectedId={selectedId}
            hoveredId={hoveredId}
            onSelect={setSelectedId}
            onHover={setHoveredId}
            scanTriggerCount={scanTriggerCount}
            scrollProgressRef={scrollProgressRef}
            onPhaseChange={setPhase}
          />
        </Suspense>
      </div>

      {/* Directional scrim on desktop so left typography sits cleanly over canvas background in both light and dark modes */}
      <div
        aria-hidden="true"
        className="pointer-events-none hidden lg:block absolute inset-y-0 left-0 w-[56%] z-10 bg-gradient-to-r from-[var(--rh-bg)] via-[var(--rh-bg)]/88 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none hidden lg:block absolute inset-x-0 bottom-0 h-36 z-10 bg-gradient-to-t from-[var(--rh-bg)] via-[var(--rh-bg)]/65 to-transparent"
      />

      {/* Main Editorial Overlay */}
      <div className="relative z-20 max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-10 pt-8 sm:pt-14 pb-4 lg:pb-8 pointer-events-none order-1 lg:order-none">
        <div className="max-w-xl space-y-5 pointer-events-auto">
          <h1 className="hero-gsap font-display font-bold text-4xl sm:text-5xl lg:text-[60px] leading-[1.04] tracking-[-0.03em] text-[var(--rh-text)] text-balance">
            Your codebase has a pulse.
            <br />
            <span className="text-[var(--rh-accent-soft)]">We help you keep it healthy.</span>
          </h1>

          <p className="hero-gsap text-base sm:text-[17px] text-[var(--rh-text-secondary)] max-w-lg leading-relaxed">
            Understand your repository, uncover hidden problems, identify root causes and improve code quality with intelligent AI-powered analysis.
          </p>

          <div className="hero-gsap flex flex-wrap items-center gap-3.5 pt-1">
            <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }}>
              <Link
                to="/register?connect=github"
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg bg-[var(--rh-accent)] hover:brightness-110 text-white text-sm font-semibold border border-emerald-400/35 shadow-[0_8px_30px_rgba(22,91,67,0.34)] transition-all focus-visible:outline-2 focus-visible:outline-[var(--rh-cyan)]"
              >
                <GitBranch className="h-4 w-4" aria-hidden="true" />
                <span>Connect your GitHub</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </motion.div>

            <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }}>
              <a
                href="#platform"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById('platform')?.scrollIntoView({
                    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
                  });
                }}
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg bg-[var(--rh-surface)] hover:bg-[var(--rh-surface-muted)] text-[var(--rh-text)] text-sm font-medium border border-[var(--rh-border-strong)] hover:border-[var(--rh-cyan)]/60 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--rh-cyan)]"
              >
                <span>Explore the platform</span>
              </a>
            </motion.div>
          </div>

          <p className="hero-gsap text-xs sm:text-[13px] font-medium text-[var(--rh-text-muted)] pt-0.5">
            Built for developers who take code quality seriously.
          </p>
        </div>
      </div>

      {/* Bottom Interactive Dock (Solid-alpha surface; never uses backdrop-filter over WebGL) */}
      <div className="relative z-20 max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-10 pb-6 space-y-2.5 order-3 lg:order-none">
        <AnimatePresence>
          {inspectedModule ? (
            <motion.div
              key={inspectedModule.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.2 }}
              className="max-w-xl rounded-2xl bg-[var(--rh-dock-bg)] p-5 shadow-[0_20px_50px_rgba(0,0,0,0.22)] ring-1 ring-[var(--rh-border)]"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                    <span className="text-sm font-semibold text-[var(--rh-text)]">
                      {inspectedModule.label}
                    </span>
                    <span className="text-[var(--rh-text-muted)]" aria-hidden="true">·</span>
                    <span className="uppercase tracking-wider text-[var(--rh-text-muted)]">
                      {inspectedModule.layer}
                    </span>
                    <span className="text-[var(--rh-text-muted)]" aria-hidden="true">·</span>
                    <span
                      className={`inline-flex items-center gap-1 uppercase tracking-wider font-medium ${
                        inspectedModule.status === 'warning'
                          ? 'text-amber-600 dark:text-[#FBBF24]'
                          : 'text-sky-700 dark:text-[#54D6FF]'
                      }`}
                    >
                      {inspectedModule.status === 'warning' ? (
                        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {inspectedModule.status}
                    </span>
                  </div>
                  <p className="text-xs sm:text-[13px] text-[var(--rh-text-secondary)] leading-relaxed">
                    {inspectedModule.summary}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label="Close module details"
                  className="p-1.5 rounded-md text-[var(--rh-text-muted)] hover:text-[var(--rh-text)] hover:bg-[var(--rh-surface-muted)] transition-colors"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-3 pt-3 border-t border-[var(--rh-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <p className="text-xs text-[var(--rh-text-muted)]">
                  <span className="text-[var(--rh-accent-soft)] font-medium">Diagnostic note:</span>{' '}
                  {inspectedModule.findingNote}
                </p>
                <div className="flex flex-wrap items-center gap-1 shrink-0">
                  {inspectedModule.dependencies.map((depId) => {
                    const dep = REPO_MODULES.find((m) => m.id === depId);
                    if (!dep) return null;
                    return (
                      <button
                        key={dep.id}
                        type="button"
                        onClick={() => setSelectedId(dep.id)}
                        className="px-2.5 py-1 rounded-md text-[11px] font-mono bg-[var(--rh-surface-muted)] hover:bg-[var(--rh-accent)] hover:text-white text-[var(--rh-text-secondary)] transition-colors"
                      >
                        {dep.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        <div className="rounded-xl bg-[var(--rh-dock-bg)] px-4 py-2.5 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 shadow-[0_10px_34px_rgba(0,0,0,0.08)] dark:shadow-[0_14px_40px_rgba(0,0,0,0.4)]">
          <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 text-xs font-mono text-[var(--rh-text-secondary)]">
              <Layers className="h-3.5 w-3.5 text-[var(--rh-cyan)]" aria-hidden="true" />
              <span>
                {activeModule
                  ? `Focused: ${activeModule.label}`
                  : PHASE_LABELS[phase]}
              </span>
            </div>

            <button
              type="button"
              onClick={handleReplayScan}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono text-[var(--rh-cyan)] hover:bg-sky-500/12 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--rh-cyan)]"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Replay scan wave</span>
            </button>
          </div>

          <div
            role="group"
            aria-label="Inspect 3D repository modules"
            className="flex flex-wrap items-center gap-1"
          >
            {REPO_MODULES.map((mod) => {
              const isSelected = selectedId === mod.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setSelectedId(isSelected ? null : mod.id)}
                  onMouseEnter={() => setHoveredId(mod.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  aria-pressed={isSelected}
                  className={`px-2.5 py-1 rounded-md font-mono text-[11px] whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--rh-cyan)] ${
                    isSelected
                      ? 'bg-[var(--rh-accent)] text-white'
                      : mod.status === 'warning'
                      ? 'bg-amber-500/10 text-amber-700 dark:text-[#FBBF24] hover:bg-amber-500/20'
                      : 'text-[var(--rh-text-muted)] hover:text-[var(--rh-text)] hover:bg-[var(--rh-surface-muted)]'
                  }`}
                >
                  {mod.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
