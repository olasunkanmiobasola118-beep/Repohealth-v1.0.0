import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Code, GitPullRequest, RotateCcw, ShieldCheck } from 'lucide-react';

type ViewMode = 'diff' | 'original' | 'proposed';
type ApprovalState = 'pending' | 'approved' | 'verified';

interface CodeScenario {
  id: string;
  title: string;
  file: string;
  issueSummary: string;
  originalLines: Array<{ num: number; text: string; flagged?: boolean }>;
  proposedLines: Array<{ num: number; text: string; added?: boolean }>;
  verificationChecks: string[];
}

const CODE_SCENARIOS: CodeScenario[] = [
  {
    id: 'orders-query',
    title: 'Parameterized Database Lookup',
    file: 'src/db/orders.ts',
    issueSummary: 'String interpolation inside raw SQL query allows crafted query injection.',
    originalLines: [
      { num: 39, text: 'export async function getOrdersByStatus(orgId: string, status: string) {' },
      { num: 40, text: '  // Risk: unvalidated status interpolated directly into SQL text', flagged: true },
      { num: 41, text: '  const query = `SELECT * FROM orders WHERE org_id = \'${orgId}\' AND status = \'${status}\'`;', flagged: true },
      { num: 42, text: '  return db.execute(sql.raw(query));', flagged: true },
      { num: 43, text: '}' },
    ],
    proposedLines: [
      { num: 39, text: 'export async function getOrdersByStatus(orgId: string, rawStatus: unknown) {' },
      { num: 40, text: '  const status = OrderStatusSchema.parse(rawStatus);', added: true },
      { num: 41, text: '  return db.select().from(orders)', added: true },
      { num: 42, text: '    .where(and(eq(orders.orgId, orgId), eq(orders.status, status)));', added: true },
      { num: 43, text: '}' },
    ],
    verificationChecks: [
      'AST sink scan: 0 raw SQL interpolation paths remain',
      'TypeScript check: OrderStatusSchema validates input before query bind',
      'Re-scan delta: Finding marked resolved pending PR merge',
    ],
  },
  {
    id: 'webhook-sig',
    title: 'Timing-Safe Signature Check',
    file: 'src/server/webhooks.ts',
    issueSummary: 'Direct string equality (`===`) leaks HMAC byte timing differences.',
    originalLines: [
      { num: 18, text: 'export function verifyWebhook(payload: string, headerSig: string, secret: string) {' },
      { num: 19, text: '  const digest = hmacSha256(secret, payload);', flagged: true },
      { num: 20, text: '  if (digest !== headerSig) throw new Error("Invalid signature");', flagged: true },
      { num: 21, text: '  return true;' },
      { num: 22, text: '}' },
    ],
    proposedLines: [
      { num: 18, text: 'export function verifyWebhook(payload: string, headerSig: string, secret: string) {' },
      { num: 19, text: '  const expected = Buffer.from(hmacSha256(secret, payload), "hex");', added: true },
      { num: 20, text: '  const received = Buffer.from(headerSig, "hex");', added: true },
      { num: 21, text: '  if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) {', added: true },
      { num: 22, text: '    throw new Error("Invalid signature");', added: true },
      { num: 23, text: '  }' },
      { num: 24, text: '  return true;' },
      { num: 25, text: '}' },
    ],
    verificationChecks: [
      'AST crypto rule: timingSafeEqual verified with equal-length guard',
      'Buffer parse boundary: malformed hex lengths rejected cleanly',
      'Re-scan delta: CWE-208 timing oracle warning cleared',
    ],
  },
];

export function CodeComparison() {
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>('diff');
  const [approvalState, setApprovalState] = useState<ApprovalState>('pending');

  const scenario = CODE_SCENARIOS[scenarioIdx];

  const handleSwitchScenario = (idx: number) => {
    setScenarioIdx(idx);
    setApprovalState('pending');
  };

  const handleApproveDemo = () => {
    setApprovalState((prev) => (prev === 'pending' ? 'approved' : 'verified'));
  };

  return (
    <section
      id="code-comparison"
      className="py-20 lg:py-28 bg-[var(--rh-bg)] text-[var(--rh-text)] border-b border-[var(--rh-border)] transition-colors duration-200"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10 landing-reveal">
          <div className="max-w-2xl space-y-3">
            <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-[var(--rh-accent-soft)]">
              From Problem To Solution
            </div>
            <h2 className="font-display font-bold text-3xl sm:text-4xl lg:text-[44px] leading-[1.08] tracking-[-0.025em] text-[var(--rh-text)] text-balance">
              Understand the problem. See the fix. Verify the result.
            </h2>
            <p className="text-base text-[var(--rh-text-muted)] leading-relaxed">
              Every AI-proposed patch stays reviewable side by side against your original source. Nothing touches your repository without explicit developer approval.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[var(--rh-surface-muted)] p-1 self-start">
            {CODE_SCENARIOS.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSwitchScenario(idx)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors focus-visible:outline-2 focus-visible:outline-[var(--rh-cyan)] ${
                  idx === scenarioIdx
                    ? 'bg-[var(--rh-accent)] text-white shadow-sm'
                    : 'text-[var(--rh-text-muted)] hover:text-[var(--rh-text)]'
                }`}
              >
                {item.title}
              </button>
            ))}
          </div>
        </div>

        {/* Interactive Code Workbench (single elevated surface, flush hairline-divided panes) */}
        <div className="rounded-2xl bg-[var(--rh-surface)] overflow-hidden shadow-[0_18px_50px_rgba(0,0,0,0.06)] dark:shadow-[0_24px_70px_rgba(0,0,0,0.45)] landing-reveal">
          {/* Workbench Toolbar */}
          <div className="px-5 sm:px-6 py-3.5 border-b border-[var(--rh-border)] bg-[var(--rh-surface-card)] flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 font-mono text-xs text-[var(--rh-text)]">
                <Code className="h-4 w-4 text-[var(--rh-cyan)]" aria-hidden="true" />
                {scenario.file}
              </span>
              <span className="text-[var(--rh-text-muted)] hidden sm:inline" aria-hidden="true">·</span>
              <span className="text-xs text-[var(--rh-text-muted)]">{scenario.issueSummary}</span>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-[var(--rh-surface-muted)] p-1 self-start">
              {(
                [
                  { id: 'diff', label: 'Side-by-side Diff' },
                  { id: 'original', label: 'Original Code' },
                  { id: 'proposed', label: 'Proposed Correction' },
                ] as const
              ).map((tab) => {
                const active = viewMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setViewMode(tab.id)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[var(--rh-cyan)] ${
                      active
                        ? 'bg-[var(--rh-accent)] text-white shadow-sm'
                        : 'text-[var(--rh-text-muted)] hover:text-[var(--rh-text)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Flush Code Panes */}
          <AnimatePresence mode="wait">
            <motion.div
              key={`${scenario.id}-${viewMode}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className={`grid bg-[var(--rh-code-bg)] ${
                viewMode === 'diff'
                  ? 'grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[var(--rh-border)]'
                  : 'grid-cols-1'
              }`}
            >
              {viewMode === 'diff' || viewMode === 'original' ? (
                <div className="p-5 sm:p-6">
                  <div className="flex items-center justify-between mb-3.5 pb-2.5 border-b border-[var(--rh-border)]">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-rose-700 dark:text-[#FDA4AF]">
                      Original Code · Identified Problem
                    </span>
                    <span className="font-mono text-[11px] text-[var(--rh-text-muted)]">Before fix</span>
                  </div>
                  <div className="overflow-x-auto font-mono text-xs leading-6">
                    {scenario.originalLines.map((line) => (
                      <div
                        key={line.num}
                        className="flex items-start gap-3 px-2 rounded"
                        style={
                          line.flagged
                            ? { backgroundColor: 'var(--rh-diff-del-bg)', color: 'var(--rh-diff-del-text)' }
                            : { color: 'var(--rh-text-muted)' }
                        }
                      >
                        <span className="w-6 shrink-0 select-none text-right text-[var(--rh-code-line-num)]">
                          {line.num}
                        </span>
                        <span className="w-3 shrink-0 select-none text-rose-500">
                          {line.flagged ? '-' : ' '}
                        </span>
                        <span className="whitespace-pre">{line.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {viewMode === 'diff' || viewMode === 'proposed' ? (
                <div className="p-5 sm:p-6">
                  <div className="flex items-center justify-between mb-3.5 pb-2.5 border-b border-[var(--rh-border)]">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--rh-cyan)]">
                      AI-Proposed Correction · Parameterized
                    </span>
                    <span className="font-mono text-[11px] text-[var(--rh-text-muted)]">After fix</span>
                  </div>
                  <div className="overflow-x-auto font-mono text-xs leading-6">
                    {scenario.proposedLines.map((line) => (
                      <div
                        key={line.num}
                        className="flex items-start gap-3 px-2 rounded"
                        style={
                          line.added
                            ? { backgroundColor: 'var(--rh-diff-add-bg)', color: 'var(--rh-diff-add-text)' }
                            : { color: 'var(--rh-text-muted)' }
                        }
                      >
                        <span className="w-6 shrink-0 select-none text-right text-[var(--rh-code-line-num)]">
                          {line.num}
                        </span>
                        <span className="w-3 shrink-0 select-none text-[var(--rh-cyan)]">
                          {line.added ? '+' : ' '}
                        </span>
                        <span className="whitespace-pre">{line.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </motion.div>
          </AnimatePresence>

          {/* Approval & Deterministic Re-Verification Demonstration Footer */}
          <div className="px-5 sm:px-6 py-4 border-t border-[var(--rh-border)] bg-[var(--rh-surface-card)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span
                  className={`inline-flex items-center gap-1.5 font-mono font-medium ${
                    approvalState === 'verified'
                      ? 'text-[var(--rh-cyan)]'
                      : approvalState === 'approved'
                      ? 'text-[var(--rh-accent-soft)]'
                      : 'text-[var(--rh-text-secondary)]'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {approvalState === 'pending'
                    ? 'Awaiting human approval (demo)'
                    : approvalState === 'approved'
                    ? 'Human-approved · Ready to verify'
                    : 'Deterministic checks passed (demo)'}
                </span>
                <span className="text-[var(--rh-text-muted)]" aria-hidden="true">·</span>
                <span className="text-[var(--rh-text-muted)]">
                  Illustrative demonstration only — no real repository is altered here.
                </span>
              </div>

              {approvalState === 'verified' ? (
                <ul className="pt-2 flex flex-wrap gap-x-6 gap-y-1 text-xs text-[var(--rh-text-secondary)]">
                  {scenario.verificationChecks.map((check) => (
                    <li key={check} className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[var(--rh-cyan)] shrink-0" aria-hidden="true" />
                      <span>{check}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {approvalState !== 'pending' ? (
                <button
                  type="button"
                  onClick={() => setApprovalState('pending')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--rh-surface-muted)] text-xs font-medium text-[var(--rh-text-secondary)] hover:text-[var(--rh-text)] transition-colors"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset demo</span>
                </button>
              ) : null}

              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                onClick={handleApproveDemo}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--rh-accent)] hover:brightness-110 text-white text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-[var(--rh-cyan)]"
              >
                <GitPullRequest className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {approvalState === 'pending'
                    ? 'Approve Fix (Demo)'
                    : approvalState === 'approved'
                    ? 'Run Verification Check'
                    : 'Verified in Preview'}
                </span>
              </motion.button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
