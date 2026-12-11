import { Suspense, lazy, useRef, useState } from 'react';
import { ShieldAlert, GitFork, Code2, Layers3, SlidersHorizontal } from 'lucide-react';
import type { ProblemKey } from './three/Problem3DScene';
import { useScrollProgressRef } from '../../hooks/useGsapScroll';
import { useNearViewport } from './three/useNearViewport';

const LazyProblem3DScene = lazy(() =>
  import('./three/Problem3DScene').then((m) => ({ default: m.Problem3DScene }))
);

interface ProblemCategory {
  key: ProblemKey;
  title: string;
  accent: string;
  signal: string;
  description: string;
  examplePath: string;
}

const PROBLEM_CATEGORIES: ProblemCategory[] = [
  {
    key: 'security',
    title: 'Security vulnerabilities',
    accent: '#F43F5E',
    signal: 'Tainted sinks & secret leaks',
    description:
      'Untrusted HTTP inputs reach SQL queries, shell commands, or token verification without validation boundaries.',
    examplePath: 'src/db/orders.ts · line 42',
  },
  {
    key: 'dependency',
    title: 'Dependency conflicts',
    accent: '#F59E0B',
    signal: 'Transitive version drift',
    description:
      'Nested lockfile packages pull vulnerable minors or duplicate runtime versions across shared internal modules.',
    examplePath: 'package-lock.json · lodash@4.17.19',
  },
  {
    key: 'quality',
    title: 'Code quality problems',
    accent: '#2EB67D',
    signal: 'Branching & error swallowing',
    description:
      'Deeply nested conditionals, silent catch blocks, and unguarded null paths conceal edge-case failures.',
    examplePath: 'src/api/webhooks.ts · complexity 21',
  },
  {
    key: 'debt',
    title: 'Technical debt',
    accent: '#5EEAD4',
    signal: 'Tight cross-layer coupling',
    description:
      'Business logic leaks into transport handlers while circular imports slow refactoring and test isolation.',
    examplePath: 'src/services/billing.ts ↔ auth.ts',
  },
  {
    key: 'config',
    title: 'Configuration problems',
    accent: '#0EA5E9',
    signal: 'Permissive runtime defaults',
    description:
      'Fallback development secrets, wide CORS origins, or missing headers slip quietly from local setup into production.',
    examplePath: 'src/server/app.ts · env fallback',
  },
];

const PROBLEM_ICONS: Record<ProblemKey, typeof ShieldAlert> = {
  security: ShieldAlert,
  dependency: GitFork,
  quality: Code2,
  debt: Layers3,
  config: SlidersHorizontal,
};

export function ProblemSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasHolderRef = useRef<HTMLDivElement>(null);
  const scrollProgressRef = useRef(0.35);
  const [activeCategory, setActiveCategory] = useState<ProblemKey | null>('security');
  const nearViewport = useNearViewport(canvasHolderRef, '420px 0px');

  useScrollProgressRef(sectionRef, scrollProgressRef, {
    start: 'top 75%',
    end: 'bottom 35%',
  });

  const activeDetails =
    PROBLEM_CATEGORIES.find((c) => c.key === activeCategory) || PROBLEM_CATEGORIES[0];

  return (
    <section
      id="problem"
      ref={sectionRef}
      className="py-20 lg:py-28 bg-[var(--rh-bg)] text-[var(--rh-text)] border-b border-[var(--rh-border)] transition-colors duration-200"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Narrative & Interactive Failure Selectors */}
          <div className="lg:col-span-6 space-y-7 landing-reveal">
            <div className="space-y-4">
              <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-[var(--rh-accent-soft)]">
                Systemic Complexity
              </div>
              <h2 className="font-display font-bold text-3xl sm:text-4xl lg:text-[44px] leading-[1.08] tracking-[-0.025em] text-[var(--rh-text)] text-balance">
                Your repository is more complex than it looks.
              </h2>
              <p className="text-base text-[var(--rh-text-muted)] leading-relaxed max-w-xl">
                Small shortcuts compound across pull requests. Select any risk vector to isolate how hidden defects entangle otherwise healthy modules.
              </p>
            </div>

            <div
              className="border-y border-[var(--rh-border)] divide-y divide-[var(--rh-border)]"
              role="tablist"
              aria-label="Repository complexity categories"
            >
              {PROBLEM_CATEGORIES.map((item) => {
                const Icon = PROBLEM_ICONS[item.key];
                const isSelected = activeCategory === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveCategory(item.key)}
                    className={`w-full text-left px-3 py-4 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--rh-cyan)] ${
                      isSelected
                        ? 'bg-[var(--rh-surface)]'
                        : 'bg-transparent hover:bg-[var(--rh-surface)]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        <Icon
                          className="h-4 w-4 shrink-0 transition-transform"
                          style={{ color: isSelected ? item.accent : 'var(--rh-text-muted)' }}
                          aria-hidden="true"
                        />
                        <div>
                          <div className="text-sm font-semibold text-[var(--rh-text)]">{item.title}</div>
                          <div className="text-xs text-[var(--rh-text-muted)]">{item.signal}</div>
                        </div>
                      </div>
                      <span className="hidden sm:inline-block font-mono text-[11px] text-[var(--rh-text-muted)]">
                        {item.examplePath}
                      </span>
                    </div>
                    {isSelected ? (
                      <p className="mt-2.5 pl-[30px] text-xs sm:text-[13px] text-[var(--rh-text-secondary)] leading-relaxed">
                        {item.description}
                      </p>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right 3D Entanglement Viewport */}
          <div className="lg:col-span-6 landing-reveal">
            <div
              ref={canvasHolderRef}
              className="relative h-[420px] sm:h-[490px] rounded-2xl bg-[var(--rh-surface-card)] overflow-hidden"
            >
              {nearViewport ? (
                <Suspense
                  fallback={
                    <div className="w-full h-full flex items-center justify-center text-xs font-mono text-[var(--rh-text-muted)]">
                      Loading dependency cluster…
                    </div>
                  }
                >
                  <LazyProblem3DScene
                    activeCategory={activeCategory}
                    scrollProgressRef={scrollProgressRef}
                  />
                </Suspense>
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs font-mono text-[var(--rh-text-muted)]">
                  Initializing 3D dependency cluster…
                </div>
              )}

              {/* Bottom corner diagnostic status bar */}
              <div className="pointer-events-none absolute inset-x-4 bottom-4 rounded-lg bg-[var(--rh-dock-bg)] px-4 py-2.5 flex items-center justify-between gap-3 shadow-sm">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="h-2 w-2 rounded-sm shrink-0"
                    style={{ backgroundColor: activeDetails.accent }}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-medium text-[var(--rh-text)] truncate">
                    {activeDetails.title}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-[var(--rh-text-muted)] shrink-0">
                  {activeDetails.examplePath}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
