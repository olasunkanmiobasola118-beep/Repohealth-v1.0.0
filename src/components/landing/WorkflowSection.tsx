import { Suspense, lazy, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useScrollProgressRef } from '../../hooks/useGsapScroll';
import { useNearViewport } from './three/useNearViewport';

const LazyWorkflow3DScene = lazy(() =>
  import('./three/Workflow3DScene').then((m) => ({ default: m.Workflow3DScene }))
);

const WORKFLOW_STAGES = [
  {
    key: 'SCAN',
    title: 'Scan repository tree',
    detail: 'Ingests source modules, lockfiles, and configuration manifests into a deterministic AST & dependency graph.',
  },
  {
    key: 'DETECT',
    title: 'Detect risks & drift',
    detail: 'Evaluates security sinks, OSV package advisories, complexity hotspots, and secret exposure rules.',
  },
  {
    key: 'DIAGNOSE',
    title: 'Diagnose root cause',
    detail: 'AI Doctor traces the call path around flagged lines to explain impact without guessing.',
  },
  {
    key: 'RECOMMEND',
    title: 'Recommend minimal fix',
    detail: 'Produces targeted, reviewable patch options tailored to your frameworks and type contracts.',
  },
  {
    key: 'FIX',
    title: 'Approve & apply patch',
    detail: 'Developers review the diff side by side and explicitly approve branch or PR creation.',
  },
  {
    key: 'VERIFY',
    title: 'Verify remediation',
    detail: 'Re-runs deterministic checks to confirm the underlying defect path is closed cleanly.',
  },
  {
    key: 'MONITOR',
    title: 'Monitor over time',
    detail: 'Tracks repository health trends across commits so fixed issues stay resolved.',
  },
] as const;

export function WorkflowSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasHolderRef = useRef<HTMLDivElement>(null);
  const scrollProgressRef = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [manualOverride, setManualOverride] = useState(false);
  const nearViewport = useNearViewport(canvasHolderRef, '420px 0px');

  useScrollProgressRef(sectionRef, scrollProgressRef, {
    start: 'top 70%',
    end: 'bottom 45%',
    onProgress: (p) => {
      if (manualOverride) return;
      const next = Math.min(WORKFLOW_STAGES.length - 1, Math.max(0, Math.floor(p * WORKFLOW_STAGES.length)));
      setActiveIndex(next);
    },
  });

  const handleStageSelect = (idx: number) => {
    setManualOverride(true);
    setActiveIndex(idx);
  };

  const activeStage = WORKFLOW_STAGES[activeIndex];

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      className="py-20 lg:py-28 bg-[var(--rh-bg)] text-[var(--rh-text)] border-b border-[var(--rh-border)] transition-colors duration-200"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="max-w-2xl space-y-3 mb-12 landing-reveal">
          <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-[var(--rh-accent-soft)]">
            How It Works
          </div>
          <h2 className="font-display font-bold text-3xl sm:text-4xl lg:text-[44px] leading-[1.08] tracking-[-0.025em] text-[var(--rh-text)] text-balance">
            One connected workflow. Better repository health.
          </h2>
        </div>

        {/* 7-Stage Pipeline Sequence Rail */}
        <div
          role="tablist"
          aria-label="Repo Health 7-stage workflow"
          className="flex flex-wrap items-center gap-x-2 gap-y-2 pb-4 mb-10 border-b border-[var(--rh-border)] landing-reveal"
        >
          {WORKFLOW_STAGES.map((stage, idx) => {
            const active = idx === activeIndex;
            return (
              <div key={stage.key} className="inline-flex items-center gap-2">
                <button
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleStageSelect(idx)}
                  className={`px-3 py-1.5 rounded-md font-mono text-xs font-semibold tracking-wider transition-colors focus-visible:outline-2 focus-visible:outline-[var(--rh-cyan)] ${
                    active
                      ? 'bg-[var(--rh-accent)] text-white'
                      : idx < activeIndex
                      ? 'text-[var(--rh-cyan)] hover:bg-[var(--rh-surface)]'
                      : 'text-[var(--rh-text-muted)] hover:text-[var(--rh-text)] hover:bg-[var(--rh-surface)]'
                  }`}
                >
                  {stage.key}
                </button>
                {idx < WORKFLOW_STAGES.length - 1 ? (
                  <ArrowRight className="h-3.5 w-3.5 text-[var(--rh-text-muted)] opacity-45 hidden sm:block" aria-hidden="true" />
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center landing-reveal">
          {/* Interactive Stage Index (Hairline-separated editorial grid, no boxed cards) */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 border-b border-[var(--rh-border)] pb-4 sm:border-b-0 sm:pb-0">
            {WORKFLOW_STAGES.map((stage, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={stage.key}
                  type="button"
                  onClick={() => handleStageSelect(idx)}
                  className={`text-left rounded-xl p-4 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--rh-cyan)] ${
                    active
                      ? 'bg-[var(--rh-surface)] shadow-sm'
                      : 'bg-transparent hover:bg-[var(--rh-surface)]/55'
                  } ${idx === WORKFLOW_STAGES.length - 1 ? 'sm:col-span-2' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-[11px] uppercase tracking-wider ${
                        active ? 'text-[var(--rh-cyan)]' : 'text-[var(--rh-text-muted)]'
                      }`}
                    >
                      Stage {idx + 1} · {stage.key}
                    </span>
                    {active ? (
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--rh-accent-soft)]">
                        Active
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-[var(--rh-text)]">{stage.title}</div>
                  <p className="mt-1 text-xs text-[var(--rh-text-muted)] leading-relaxed">{stage.detail}</p>
                </button>
              );
            })}
          </div>

          {/* Synchronized 3D Orbital Workflow Visual */}
          <div className="lg:col-span-5">
            <div
              ref={canvasHolderRef}
              className="relative h-[340px] sm:h-[380px] rounded-2xl bg-[var(--rh-surface-card)] overflow-hidden"
            >
              {nearViewport ? (
                <Suspense
                  fallback={
                    <div className="w-full h-full flex items-center justify-center text-xs font-mono text-[var(--rh-text-muted)]">
                      Loading orbital stage viewer…
                    </div>
                  }
                >
                  <LazyWorkflow3DScene activeIndex={activeIndex} />
                </Suspense>
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs font-mono text-[var(--rh-text-muted)]">
                  Orbital stage indicator…
                </div>
              )}

              <div className="pointer-events-none absolute inset-x-4 bottom-4 rounded-lg bg-[var(--rh-dock-bg)] px-4 py-2.5 flex items-center justify-between gap-3 shadow-sm">
                <span className="font-mono text-xs text-[var(--rh-cyan)]">{activeStage.key}</span>
                <span className="text-xs text-[var(--rh-text-secondary)] truncate">{activeStage.title}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
