import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Activity, Cpu, FileCode2, GitCommit, ShieldAlert, Wrench } from 'lucide-react';

interface DiagnosticCase {
  id: string;
  detectedIssue: string;
  severity: 'High' | 'Critical';
  affectedFile: string;
  lineRange: string;
  rootCause: string;
  explanation: string;
  recommendedSolution: string;
  suggestedCorrection: string;
  traceNodes: Array<{
    module: string;
    role: string;
    status: 'entry' | 'propagate' | 'sink';
  }>;
}

const DIAGNOSTIC_CASES: DiagnosticCase[] = [
  {
    id: 'sql-interp',
    detectedIssue: 'Unparameterized SQL template interpolation',
    severity: 'Critical',
    affectedFile: 'src/db/orders.ts',
    lineRange: 'Lines 40–46',
    rootCause:
      'User-supplied `req.query.status` flows directly from the Edge API controller into a raw template SQL literal without binding or schema allowlist validation.',
    explanation:
      'Because `findOrdersByStatus` interpolates `status` inside backticks before calling `db.execute()`, crafted query parameters can alter SQL predicates and bypass tenant scoping.',
    recommendedSolution:
      'Replace raw string interpolation with a parameterized Drizzle `eq(orders.status, parsedStatus)` predicate backed by a strict enum allowlist.',
    suggestedCorrection: `const status = ORDER_STATUS_SCHEMA.parse(req.query.status);\nconst rows = await db\n  .select()\n  .from(orders)\n  .where(and(eq(orders.orgId, orgId), eq(orders.status, status)));`,
    traceNodes: [
      { module: 'api/orders.ts', role: 'GET /orders?status=...', status: 'entry' },
      { module: 'services/filter.ts', role: 'normalizeOrderFilter()', status: 'propagate' },
      { module: 'db/orders.ts:42', role: 'Raw SQL sink detected', status: 'sink' },
    ],
  },
  {
    id: 'session-secret',
    detectedIssue: 'Static fallback secret in HMAC session signing',
    severity: 'High',
    affectedFile: 'src/auth/session.ts',
    lineRange: 'Lines 14–21',
    rootCause:
      'Session token verification defaults to a hardcoded string literal whenever `SESSION_SECRET` is omitted from the runtime environment.',
    explanation:
      'If a deployment boots without `SESSION_SECRET`, attackers who read the repository source can forge valid administrative session signatures.',
    recommendedSolution:
      'Fail closed at startup or derive an ephemeral per-process CSPRNG key in non-production environments while requiring `SESSION_SECRET` in production.',
    suggestedCorrection: `const secret = process.env.SESSION_SECRET;\nif (!secret && process.env.NODE_ENV === 'production') {\n  throw new Error('SESSION_SECRET must be configured');\n}\nconst signingKey = secret || crypto.randomBytes(32).toString('hex');`,
    traceNodes: [
      { module: 'server.ts', role: 'App bootstrap sequence', status: 'entry' },
      { module: 'middleware/auth.ts', role: 'verifySessionCookie()', status: 'propagate' },
      { module: 'auth/session.ts:16', role: 'Weak default literal fallback', status: 'sink' },
    ],
  },
];

const TRACE_STEPS = [
  { id: 'detect', label: '1. Sink & pattern match', detail: 'Deterministic AST rule flags unsafe sink' },
  { id: 'trace', label: '2. Call-graph traversal', detail: 'Traces entry route through intermediate helpers' },
  { id: 'diagnose', label: '3. Root-cause synthesis', detail: 'Explains exploit path in repository context' },
  { id: 'patch', label: '4. Targeted fix draft', detail: 'Generates minimal, human-reviewable patch' },
] as const;

export function AIDoctorSection() {
  const [activeCaseId, setActiveCaseId] = useState<string>(DIAGNOSTIC_CASES[0].id);
  const [activeStepIdx, setActiveStepIdx] = useState<number>(2);

  const current = DIAGNOSTIC_CASES.find((c) => c.id === activeCaseId) || DIAGNOSTIC_CASES[0];

  return (
    <section
      id="ai-doctor"
      className="py-20 lg:py-28 bg-[var(--rh-bg-alt)] text-[var(--rh-text)] border-b border-[var(--rh-border)] transition-colors duration-200"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12 landing-reveal">
          <div className="max-w-2xl space-y-3">
            <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-[var(--rh-cyan)]">
              Engineering Diagnostic Engine
            </div>
            <h2 className="font-display font-bold text-3xl sm:text-4xl lg:text-[44px] leading-[1.08] tracking-[-0.025em] text-[var(--rh-text)] text-balance">
              Not just another scanner. Meet your AI Doctor.
            </h2>
            <p className="text-base text-[var(--rh-text-muted)] leading-relaxed">
              Static rules locate the symptom. AI Doctor traces how data enters your call graph, explains why the bug matters in your architecture, and prepares an exact fix for review.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Diagnostic case presets"
            className="inline-flex rounded-xl bg-[var(--rh-surface-muted)] p-1 self-start"
          >
            {DIAGNOSTIC_CASES.map((item) => {
              const selected = item.id === current.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveCaseId(item.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-mono transition-colors focus-visible:outline-2 focus-visible:outline-[var(--rh-cyan)] ${
                    selected
                      ? 'bg-[var(--rh-accent)] text-white shadow-sm'
                      : 'text-[var(--rh-text-muted)] hover:text-[var(--rh-text)]'
                  }`}
                >
                  {item.affectedFile}
                </button>
              );
            })}
          </div>
        </div>

        {/* Diagnostic Inspection Workbench */}
        <div className="rounded-2xl bg-[var(--rh-bg)] overflow-hidden shadow-[0_18px_50px_rgba(0,0,0,0.06)] dark:shadow-[0_24px_70px_rgba(0,0,0,0.45)] landing-reveal">
          {/* Top Pipeline Bar */}
          <div className="grid grid-cols-2 lg:grid-cols-4 border-b border-[var(--rh-border)] bg-[var(--rh-surface)] lg:divide-x divide-[var(--rh-border)]">
            {TRACE_STEPS.map((step, idx) => {
              const active = idx === activeStepIdx;
              const completed = idx < activeStepIdx;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setActiveStepIdx(idx)}
                  className={`relative text-left px-5 py-4 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--rh-cyan)] ${
                    active
                      ? 'bg-[var(--rh-surface-muted)]/75'
                      : 'hover:bg-[var(--rh-surface-muted)]/40'
                  }`}
                >
                  {active ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-0.5 bg-[var(--rh-cyan)]"
                    />
                  ) : null}
                  <div
                    className={`font-mono text-xs font-semibold ${
                      active
                        ? 'text-[var(--rh-cyan)]'
                        : completed
                        ? 'text-[var(--rh-accent-soft)]'
                        : 'text-[var(--rh-text-muted)]'
                    }`}
                  >
                    {step.label}
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--rh-text-muted)] truncate">{step.detail}</p>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={`${current.id}-${activeStepIdx}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 lg:grid-cols-12"
            >
              {/* Left Column: Open Call-Graph Trace Rail */}
              <div className="lg:col-span-5 p-6 sm:p-8 border-b lg:border-b-0 lg:border-r border-[var(--rh-border)] flex flex-col justify-between gap-8 bg-[var(--rh-surface-card)]">
                <div className="space-y-5">
                  <div className="flex items-center justify-between gap-3 text-xs font-mono">
                    <span className="inline-flex items-center gap-2 uppercase tracking-wider text-[var(--rh-text-muted)]">
                      <GitCommit className="h-3.5 w-3.5 text-[var(--rh-accent-soft)]" aria-hidden="true" />
                      Dependency Call Trace
                    </span>
                    <span className="text-rose-700 dark:text-[#FDA4AF] font-medium">
                      {current.severity} Severity
                    </span>
                  </div>

                  {/* Call-Graph Node Chain (Open typographic rail, no stacked boxes) */}
                  <div className="relative pl-5 space-y-6 before:content-[''] before:absolute before:left-[6px] before:top-2 before:bottom-2 before:w-px before:bg-[var(--rh-border-strong)]">
                    {current.traceNodes.map((node, idx) => {
                      const isFocused =
                        (activeStepIdx === 0 && idx === 2) ||
                        (activeStepIdx === 1 && idx <= 1) ||
                        activeStepIdx >= 2;
                      const isSink = node.status === 'sink' && isFocused;
                      return (
                        <div key={node.module} className="relative">
                          <span
                            aria-hidden="true"
                            className={`absolute -left-[20px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-[var(--rh-surface-card)] ${
                              isSink
                                ? 'bg-rose-500'
                                : isFocused
                                ? 'bg-[var(--rh-accent-soft)]'
                                : 'bg-[var(--rh-border-strong)]'
                            }`}
                          />
                          <div className="flex items-baseline justify-between gap-2">
                            <span
                              className={`font-mono text-xs font-semibold ${
                                isSink
                                  ? 'text-rose-600 dark:text-[#FDA4AF]'
                                  : isFocused
                                  ? 'text-[var(--rh-text)]'
                                  : 'text-[var(--rh-text-muted)]'
                              }`}
                            >
                              {node.module}
                            </span>
                            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--rh-text-muted)]">
                              {node.status}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[var(--rh-text-muted)]">{node.role}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-5 border-t border-[var(--rh-border)] space-y-1">
                  <div className="flex items-center gap-2 text-xs font-mono text-[var(--rh-cyan)]">
                    <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{current.affectedFile}</span>
                    <span className="text-[var(--rh-text-muted)]">· {current.lineRange}</span>
                  </div>
                  <p className="text-xs text-[var(--rh-text-muted)]">
                    Illustrative trace generated from static AST + dataflow boundaries.
                  </p>
                </div>
              </div>

              {/* Right Column: Structured Editorial Diagnosis */}
              <div className="lg:col-span-7 p-6 sm:p-8 space-y-6 bg-[var(--rh-surface)]">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[var(--rh-border)]">
                  <div className="space-y-1">
                    <div className="text-[11px] font-mono uppercase tracking-[0.15em] text-[var(--rh-text-muted)]">
                      Detected Issue
                    </div>
                    <h3 className="font-display font-semibold text-xl text-[var(--rh-text)]">
                      {current.detectedIssue}
                    </h3>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-mono font-medium text-rose-700 dark:text-[#FDA4AF]">
                    <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                    {current.severity}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-5 border-b border-[var(--rh-border)]">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[var(--rh-accent-soft)]">
                      <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Root Cause</span>
                    </div>
                    <p className="text-xs sm:text-[13px] text-[var(--rh-text-secondary)] leading-relaxed">
                      {current.rootCause}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[var(--rh-cyan)]">
                      <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Explanation</span>
                    </div>
                    <p className="text-xs sm:text-[13px] text-[var(--rh-text-secondary)] leading-relaxed">
                      {current.explanation}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-emerald-500/[0.08] px-4 py-3.5 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[var(--rh-accent-soft)]">
                    <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Recommended Solution</span>
                  </div>
                  <p className="text-xs sm:text-[13px] text-[var(--rh-text)] leading-relaxed">
                    {current.recommendedSolution}
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono text-[var(--rh-text-muted)]">
                    <span>Suggested Code Correction</span>
                    <span>Ready for human review</span>
                  </div>
                  <pre className="rounded-xl bg-[var(--rh-code-bg)] p-4 overflow-x-auto text-xs font-mono text-[var(--rh-code-text)] leading-relaxed">
                    <code>{current.suggestedCorrection}</code>
                  </pre>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
