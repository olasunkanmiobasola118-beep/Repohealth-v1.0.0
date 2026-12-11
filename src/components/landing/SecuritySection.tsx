import { CheckCircle2, Eye, FileDiff, GitBranch, Lock, ShieldCheck } from 'lucide-react';

const CONTROL_PRINCIPLES = [
  {
    icon: ShieldCheck,
    title: 'Human approval before repository changes',
    detail:
      'Repo Health never silently pushes commits to default branches. Every fix stays staged until an engineer explicitly approves it.',
  },
  {
    icon: FileDiff,
    title: 'Reviewable code patches',
    detail:
      'Inspect line-by-line diffs alongside the original source before creating a branch or opening a pull request.',
  },
  {
    icon: Eye,
    title: 'Clear explanations',
    detail:
      'Every suggested patch pairs with root-cause evidence, affected symbol context, and expected behavioral trade-offs.',
  },
  {
    icon: CheckCircle2,
    title: 'Verified fixes',
    detail:
      'Deterministic AST and rule checks re-evaluate proposed code changes before remediation is marked ready.',
  },
  {
    icon: GitBranch,
    title: 'Secure GitHub integration',
    detail:
      'GitHub OAuth tokens are stored encrypted on the server and scoped strictly to authorized workspace repositories.',
  },
  {
    icon: Lock,
    title: 'Transparent scan results',
    detail:
      'Findings link directly to the file, line range, and rule rationale — with credential patterns redacted prior to AI prompts.',
  },
];

export function SecuritySection() {
  return (
    <section
      id="security"
      className="py-20 lg:py-28 bg-[var(--rh-bg-alt)] text-[var(--rh-text)] border-b border-[var(--rh-border)] transition-colors duration-200"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left Narrative & Boundary Schematic */}
          <div className="lg:col-span-5 space-y-6 landing-reveal">
            <div className="space-y-3">
              <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-[var(--rh-cyan)]">
                Developer Control &amp; Security
              </div>
              <h2 className="font-display font-bold text-3xl sm:text-4xl lg:text-[42px] leading-[1.08] tracking-[-0.025em] text-[var(--rh-text)] text-balance">
                AI assistance. Developer control.
              </h2>
              <p className="text-base text-[var(--rh-text-muted)] leading-relaxed">
                Repo Health is architected to assist engineering judgment, never bypass it. Automated analysis stops cleanly at a human-controlled write boundary.
              </p>
            </div>

            {/* Open Boundary Schematic */}
            <div className="pt-6 border-t border-[var(--rh-border)] space-y-4">
              <div className="text-xs font-mono uppercase tracking-wider text-[var(--rh-text-muted)]">
                Execution Boundary Architecture
              </div>

              <div className="space-y-3 text-xs">
                <div className="rounded-xl bg-teal-500/[0.08] px-4 py-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-[var(--rh-text)]">1. Read-Only Analysis Zone</div>
                    <div className="text-[var(--rh-text-muted)] mt-0.5">AST scan · OSV lookup · Secret redaction</div>
                  </div>
                  <span className="font-mono text-[11px] text-[var(--rh-cyan)] shrink-0">Automated</span>
                </div>

                <div className="flex items-center gap-3 px-2 py-0.5 text-[11px] font-mono text-[var(--rh-accent-soft)]">
                  <span className="flex-1 h-px bg-emerald-500/35" aria-hidden="true" />
                  <span>HUMAN REVIEW GATE</span>
                  <span className="flex-1 h-px bg-emerald-500/35" aria-hidden="true" />
                </div>

                <div className="rounded-xl bg-emerald-500/[0.09] px-4 py-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-[var(--rh-text)]">2. Repository Write Zone</div>
                    <div className="text-[var(--rh-text-muted)] mt-0.5">Branch commit &amp; pull request creation</div>
                  </div>
                  <span className="font-mono text-[11px] text-[var(--rh-accent-soft)] shrink-0">Explicit approval</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right 6-Point Open Editorial Control Matrix */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-9 lg:pl-6 landing-reveal">
            {CONTROL_PRINCIPLES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="space-y-2.5 border-t border-[var(--rh-border)] pt-5"
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-[var(--rh-cyan)] shrink-0" aria-hidden="true" />
                    <h3 className="text-sm font-semibold text-[var(--rh-text)]">{item.title}</h3>
                  </div>
                  <p className="text-xs sm:text-[13px] text-[var(--rh-text-muted)] leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
