import { useState } from 'react';
import {
  Activity,
  Cpu,
  GitFork,
  Layers,
  Radar,
  Shield,
  Sparkles,
  Wrench,
} from 'lucide-react';

const MODEL_PRESETS = [
  {
    name: 'Gemini 2.5 Pro',
    role: 'Deep architectural diagnosis & multi-file patch synthesis',
    latency: 'Thorough context',
  },
  {
    name: 'Gemini 2.5 Flash',
    role: 'Rapid PR summaries & single-module root-cause triage',
    latency: 'Low-latency default',
  },
  {
    name: 'Deterministic Rules Only',
    role: 'Zero external AI calls — local AST, secrets, & OSV checks only',
    latency: 'Air-gapped mode',
  },
];

export function FeatureSections() {
  const [selectedModel, setSelectedModel] = useState(0);
  const [activeLayer, setActiveLayer] = useState<'api' | 'services' | 'db'>('services');

  return (
    <section
      id="platform"
      className="py-20 lg:py-28 bg-[var(--rh-bg-alt)] text-[var(--rh-text)] border-b border-[var(--rh-border)] transition-colors duration-200"
    >
      <div id="features" className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10 space-y-16">
        {/* Editorial Intro */}
        <div className="max-w-3xl space-y-4 landing-reveal">
          <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-[var(--rh-cyan)]">
            The Platform
          </div>
          <h2 className="font-display font-bold text-3xl sm:text-4xl lg:text-[44px] leading-[1.08] tracking-[-0.025em] text-[var(--rh-text)] text-balance">
            Eight integrated layers of repository intelligence.
          </h2>
          <p className="text-base text-[var(--rh-text-muted)] leading-relaxed">
            Built as one cohesive engineering system — from deterministic AST rules and lockfile advisories to human-approved remediation and long-horizon health tracking.
          </p>
        </div>

        {/* Band 1: Repository Scanning + Security Analysis (Asymmetric 7 / 5 split) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 landing-reveal">
          <article className="lg:col-span-7 rounded-2xl bg-[var(--rh-panel)] p-7 sm:p-9 flex flex-col justify-between gap-8">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[var(--rh-cyan)]">
                <Radar className="h-4 w-4" aria-hidden="true" />
                <span>1. Repository Scanning</span>
              </div>
              <h3 className="font-display font-semibold text-2xl text-[var(--rh-text)]">
                Deterministic AST traversal across every tracked module
              </h3>
              <p className="text-sm text-[var(--rh-text-muted)] leading-relaxed max-w-xl">
                Connect via GitHub or repository URL to index TypeScript, JavaScript, Python, and configuration manifests with reproducible rule outcomes.
              </p>
            </div>

            <div className="pt-5 border-t border-[var(--rh-border)] font-mono text-xs space-y-4">
              <div className="flex items-center justify-between text-[var(--rh-text-muted)]">
                <span>Deterministic pass</span>
                <span className="text-[var(--rh-cyan)]">AST + Config + Lockfile</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-0 sm:divide-x divide-[var(--rh-border)]">
                <div className="sm:pr-4">
                  <div className="text-[var(--rh-text-muted)] text-[11px]">Scope</div>
                  <div className="mt-1 text-sm font-semibold text-[var(--rh-text)]">Source &amp; Config</div>
                </div>
                <div className="sm:px-4">
                  <div className="text-[var(--rh-text-muted)] text-[11px]">Rule Engine</div>
                  <div className="mt-1 text-sm font-semibold text-[var(--rh-accent-soft)]">Zero-hallucination</div>
                </div>
                <div className="sm:pl-4">
                  <div className="text-[var(--rh-text-muted)] text-[11px]">Redaction</div>
                  <div className="mt-1 text-sm font-semibold text-[var(--rh-cyan)]">Secrets stripped</div>
                </div>
              </div>
            </div>
          </article>

          <article className="lg:col-span-5 rounded-2xl bg-[var(--rh-panel)] p-7 sm:p-9 flex flex-col justify-between gap-8">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-rose-600 dark:text-[#F43F5E]">
                <Shield className="h-4 w-4" aria-hidden="true" />
                <span>2. Security Analysis</span>
              </div>
              <h3 className="font-display font-semibold text-2xl text-[var(--rh-text)]">
                Pinpoint unsafe sinks &amp; credential exposure
              </h3>
              <p className="text-sm text-[var(--rh-text-muted)] leading-relaxed">
                Flags SQL/command injection sinks, permissive auth checks, SSRF hazards, and hardcoded API tokens with exact line references.
              </p>
            </div>

            <div className="border-t border-[var(--rh-border)] divide-y divide-[var(--rh-border)] text-xs font-mono">
              {[
                { label: 'Injection & Unsafe Sinks', tag: 'AST Dataflow' },
                { label: 'Hardcoded Tokens & Env Defaults', tag: 'Entropy + Pattern' },
                { label: 'Auth & SSRF Guards', tag: 'Boundary Rules' },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <span className="text-[var(--rh-text)]">{row.label}</span>
                  <span className="text-[var(--rh-accent-soft)] shrink-0">{row.tag}</span>
                </div>
              ))}
            </div>
          </article>
        </div>

        {/* Band 2: Code Quality + Dependency Intelligence (Asymmetric 5 / 7 split) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 landing-reveal">
          <article className="lg:col-span-5 rounded-2xl bg-[var(--rh-panel)] p-7 sm:p-9 flex flex-col justify-between gap-8">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[var(--rh-accent-soft)]">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>3. Code Quality</span>
              </div>
              <h3 className="font-display font-semibold text-2xl text-[var(--rh-text)]">
                Quantify complexity before it calcifies
              </h3>
              <p className="text-sm text-[var(--rh-text-muted)] leading-relaxed">
                Measures cyclomatic branching, deeply nested control flow, error swallowing, and maintainability hotspots per file.
              </p>
            </div>

            <div className="pt-5 border-t border-[var(--rh-border)] space-y-3.5">
              {[
                { label: 'Branching complexity', pct: '78%' },
                { label: 'Error boundary coverage', pct: '92%' },
                { label: 'Module cohesion score', pct: '84%' },
              ].map((bar) => (
                <div key={bar.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--rh-text-secondary)]">{bar.label}</span>
                    <span className="font-mono tabular-nums text-[var(--rh-cyan)]">{bar.pct}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--rh-surface-muted)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#165B43] via-[#2EB67D] to-[#5EEAD4]"
                      style={{ width: bar.pct }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </article>

          <article className="lg:col-span-7 rounded-2xl bg-[var(--rh-panel)] p-7 sm:p-9 flex flex-col justify-between gap-8">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-amber-600 dark:text-[#F59E0B]">
                <GitFork className="h-4 w-4" aria-hidden="true" />
                <span>4. Dependency Intelligence</span>
              </div>
              <h3 className="font-display font-semibold text-2xl text-[var(--rh-text)]">
                Lockfile advisories mapped to real upgrade paths
              </h3>
              <p className="text-sm text-[var(--rh-text-muted)] leading-relaxed max-w-xl">
                Cross-references package manifests against live OSV vulnerability records, separating direct fixes from transitive conflicts.
              </p>
            </div>

            <div className="border-t border-[var(--rh-border)] divide-y divide-[var(--rh-border)] font-mono text-xs">
              {[
                { pkg: 'express', spec: '4.18.2 → 4.21.2', note: 'OSV advisory match' },
                { pkg: 'vite', spec: '6.1.0 → 6.2.4', note: 'Dev server path check' },
                { pkg: 'lodash', spec: 'Transitive', note: 'Override constraint' },
              ].map((dep) => (
                <div
                  key={dep.pkg}
                  className="grid grid-cols-3 items-center gap-3 py-3"
                >
                  <span className="text-[var(--rh-text)] font-semibold">{dep.pkg}</span>
                  <span className="text-[var(--rh-cyan)] tabular-nums">{dep.spec}</span>
                  <span className="text-right text-[11px] text-[var(--rh-text-muted)]">{dep.note}</span>
                </div>
              ))}
            </div>
          </article>
        </div>

        {/* Band 3: AI Diagnosis + AI Fix Center (Full-width open editorial split) */}
        <div className="rounded-2xl bg-[var(--rh-panel)] p-7 sm:p-9 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center landing-reveal">
          <div className="lg:col-span-6 space-y-5">
            <div className="flex flex-wrap items-center gap-4 text-xs font-mono uppercase tracking-wider">
              <span className="inline-flex items-center gap-1.5 text-[var(--rh-accent-soft)]">
                <Cpu className="h-4 w-4" aria-hidden="true" />
                5. AI Diagnosis
              </span>
              <span className="text-[var(--rh-text-muted)]">·</span>
              <span className="inline-flex items-center gap-1.5 text-[var(--rh-cyan)]">
                <Wrench className="h-4 w-4" aria-hidden="true" />
                6. AI Fix Center
              </span>
            </div>

            <h3 className="font-display font-semibold text-2xl sm:text-3xl text-[var(--rh-text)]">
              Choose how deeply AI reasons about each issue
            </h3>
            <p className="text-sm text-[var(--rh-text-muted)] leading-relaxed">
              Pair deterministic findings with structured AI diagnosis and minimal patches in the Fix Center — or keep scanning strictly deterministic with zero model invocation.
            </p>
          </div>

          <div className="lg:col-span-6 border-y border-[var(--rh-border)] divide-y divide-[var(--rh-border)]">
            {MODEL_PRESETS.map((preset, idx) => {
              const active = selectedModel === idx;
              return (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => setSelectedModel(idx)}
                  aria-pressed={active}
                  className={`w-full text-left px-4 py-4 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--rh-cyan)] ${
                    active
                      ? 'bg-emerald-500/[0.09]'
                      : 'bg-transparent hover:bg-[var(--rh-surface-muted)]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className={`text-sm font-semibold ${active ? 'text-[var(--rh-accent-soft)]' : 'text-[var(--rh-text)]'}`}>
                      {preset.name}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--rh-cyan)]">{preset.latency}</span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--rh-text-muted)]">{preset.role}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Band 4: Architecture Insights + Repository Monitoring (6 / 6 editorial pair) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 landing-reveal">
          <article className="lg:col-span-6 rounded-2xl bg-[var(--rh-panel)] p-7 sm:p-9 space-y-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[var(--rh-cyan)]">
                <Layers className="h-4 w-4" aria-hidden="true" />
                <span>7. Architecture Insights</span>
              </div>
              <h3 className="font-display font-semibold text-2xl text-[var(--rh-text)]">
                Inspect layer boundaries &amp; coupling
              </h3>
              <p className="text-sm text-[var(--rh-text-muted)] leading-relaxed">
                Identify circular dependencies and cross-boundary imports between routes, domain services, and persistence layers.
              </p>
            </div>

            <div className="inline-flex items-center gap-1 rounded-lg bg-[var(--rh-surface-muted)] p-1">
              {(['api', 'services', 'db'] as const).map((layer) => (
                <button
                  key={layer}
                  type="button"
                  onClick={() => setActiveLayer(layer)}
                  className={`px-3 py-1.5 rounded-md font-mono text-xs transition-colors ${
                    activeLayer === layer
                      ? 'bg-[var(--rh-surface)] text-[var(--rh-cyan)] shadow-sm'
                      : 'text-[var(--rh-text-muted)] hover:text-[var(--rh-text)]'
                  }`}
                >
                  {layer}/ layer
                </button>
              ))}
            </div>

            <div className="pt-4 border-t border-[var(--rh-border)] text-xs font-mono text-[var(--rh-text-secondary)]">
              {activeLayer === 'api' && 'Edge routes delegate cleanly to domain services (0 direct DB imports).'}
              {activeLayer === 'services' && '1 circular coupling edge detected between billing.ts and auth.ts.'}
              {activeLayer === 'db' && 'Parameterized Drizzle schema boundaries enforced across 11 repositories.'}
            </div>
          </article>

          <article className="lg:col-span-6 rounded-2xl bg-[var(--rh-panel)] p-7 sm:p-9 space-y-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[var(--rh-accent-soft)]">
                <Activity className="h-4 w-4" aria-hidden="true" />
                <span>8. Repository Monitoring</span>
              </div>
              <h3 className="font-display font-semibold text-2xl text-[var(--rh-text)]">
                Track health trajectory across commits
              </h3>
              <p className="text-sm text-[var(--rh-text-muted)] leading-relaxed">
                Compare scan runs over time to verify regressions stay closed and health scores trend upward across releases.
              </p>
            </div>

            {/* Clean Inline Telemetry Trend SVG */}
            <div className="pt-4 border-t border-[var(--rh-border)]">
              <svg viewBox="0 0 360 96" className="w-full h-24" role="img" aria-label="Repository health trend curve">
                <defs>
                  <linearGradient id="healthTrendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1E7A5A" stopOpacity="0.26" />
                    <stop offset="100%" stopColor="#1E7A5A" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M 10 74 L 68 68 L 128 56 L 188 52 L 248 34 L 308 24 L 350 18 L 350 90 L 10 90 Z"
                  fill="url(#healthTrendFill)"
                />
                <path
                  d="M 10 74 L 68 68 L 128 56 L 188 52 L 248 34 L 308 24 L 350 18"
                  fill="none"
                  stroke="#2EB67D"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {[
                  [10, 74],
                  [128, 56],
                  [248, 34],
                  [350, 18],
                ].map(([cx, cy], idx) => (
                  <circle key={idx} cx={cx} cy={cy} r="3.5" fill="var(--rh-surface)" stroke="#165B43" strokeWidth="2" />
                ))}
              </svg>
              <div className="mt-1 flex items-center justify-between text-[11px] font-mono text-[var(--rh-text-muted)]">
                <span>Initial baseline</span>
                <span className="text-[var(--rh-cyan)]">Post-remediation trajectory</span>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
