import { Link } from 'react-router-dom';
import { ArrowRight, Code2, Cpu, GitPullRequest, ShieldCheck, Stethoscope } from 'lucide-react';
import { PublicLayout } from '../../components/PublicLayout';

export function FeaturesPage() {
  const sections = [
    {
      index: '01',
      icon: Code2,
      title: 'Deterministic Multi-Category Scanner',
      body: 'Scans repository files for exposed secrets, SQL injection, unsafe eval/exec patterns, weak cryptography, TypeScript type escapes, high cyclomatic complexity, duplicate code blocks, circular imports, and OSV dependency advisories.',
    },
    {
      index: '02',
      icon: Stethoscope,
      title: 'AI Doctor & Root-Cause Diagnostics',
      body: 'Pairs confirmed scanner findings with source context to generate structured diagnoses: root cause, security/operational impact, recommended fix strategy, and verification criteria.',
    },
    {
      index: '03',
      icon: GitPullRequest,
      title: 'AI Fix Center & Diff Approval',
      body: 'Generates minimal patches displayed in unified or side-by-side diff views. Every patch requires explicit human approval before verification checks or GitHub Pull Request creation.',
    },
    {
      index: '04',
      icon: Cpu,
      title: 'Multi-Model Intelligence',
      body: 'Switch seamlessly between Google Gemini 4, Gemma 3, DeepSeek Coder/Reasoner, and custom OpenAI-compatible gateways per workflow.',
    },
  ];

  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="font-mono text-xs font-medium uppercase tracking-widest text-[#165B43] dark:text-[#34D399]">
          Capabilities
        </div>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance">
          Platform Features
        </h1>
        <p className="mt-3 text-base text-[#526075] dark:text-[#98A6B8] max-w-2xl leading-relaxed">
          Every stage of repository health management integrated into one engineering workspace.
        </p>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
          {sections.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.title}
                className="p-6 rounded-xl border border-[#E2E8F0] dark:border-[#1D293D] bg-[#F8FAFC]/70 dark:bg-[#0E1626]/60 hover:border-[#1E7A5A]/50 transition-colors"
              >
                <div className="flex items-center justify-between mb-4">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#165B43]/10 dark:bg-[#34D399]/10 text-[#165B43] dark:text-[#34D399]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-xs text-[#526075] dark:text-[#98A6B8] tabular-nums">{s.index}</span>
                </div>
                <h2 className="font-display text-lg font-semibold">{s.title}</h2>
                <p className="mt-2 text-sm text-[#526075] dark:text-[#98A6B8] leading-relaxed">{s.body}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-3">
          <Link
            to="/register"
            className="glass-btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap"
          >
            <span>Launch workspace</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            to="/login"
            className="glass-btn-secondary inline-flex px-5 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap"
          >
            Sign in
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}

export function SecurityPage() {
  return (
    <PublicLayout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-10">
        <div>
          <div className="font-mono text-xs font-medium uppercase tracking-widest text-[#165B43] dark:text-[#34D399]">
            Security Architecture
          </div>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance">
            Security &amp; Architecture Trust
          </h1>
          <p className="mt-3 text-base text-[#526075] dark:text-[#98A6B8] leading-relaxed">
            Repo Health is built to analyze untrusted source code safely without exposing secrets or allowing unapproved repository mutations.
          </p>
        </div>

        <div className="divide-y divide-[#E2E8F0] dark:divide-[#1D293D] border-y border-[#E2E8F0] dark:border-[#1D293D]">
          {[
            ['Server-Side Secret Encryption', 'Third-party AI provider credentials and GitHub access tokens are encrypted at rest with AES-256-GCM and never transmitted back to browser clients.'],
            ['Prompt-Injection Isolation', 'Scanned source code, comments, and README files are encapsulated inside untrusted data boundaries so repository content cannot override model system directives.'],
            ['Secret Redaction', 'Detected AWS keys, GitHub tokens, and credentials are masked before excerpt storage, logging, or AI prompt construction.'],
            ['Human-in-the-Loop Remediation', 'No automatic repository writes. Approved patches are verified via deterministic re-scan before opening a branch or Pull Request.'],
          ].map(([title, desc]) => (
            <div key={title} className="py-5 flex items-start gap-3">
              <ShieldCheck className="h-4 w-4 text-[#165B43] dark:text-[#34D399] mt-1 shrink-0" aria-hidden="true" />
              <div>
                <h2 className="font-display text-base font-semibold">{title}</h2>
                <p className="mt-1.5 text-sm text-[#526075] dark:text-[#98A6B8] leading-relaxed">{desc}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/register"
            className="glass-btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap"
          >
            <span>Get started</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}

export function DocumentationPage() {
  return (
    <PublicLayout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-10">
        <div>
          <div className="font-mono text-xs font-medium uppercase tracking-widest text-[#165B43] dark:text-[#34D399]">
            Quickstart Guide
          </div>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance">
            Documentation
          </h1>
          <p className="mt-3 text-base text-[#526075] dark:text-[#98A6B8] leading-relaxed">
            Step-by-step workflow for connecting repositories, configuring AI providers, and verifying code fixes.
          </p>
        </div>

        <div className="space-y-5">
          <div className="p-6 rounded-xl border border-[#E2E8F0] dark:border-[#1D293D] bg-[#F8FAFC]/70 dark:bg-[#0E1626]/60">
            <div className="font-mono text-xs font-semibold text-[#165B43] dark:text-[#34D399] mb-1">STEP 01</div>
            <h2 className="font-display text-lg font-semibold">Connecting Repositories</h2>
            <p className="mt-2 text-sm text-[#526075] dark:text-[#98A6B8] leading-relaxed">
              Import any public GitHub repository directly by <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-[#E9EEF5] dark:bg-[#162235]">owner/name</code>, or add a GitHub Personal Access Token on the Repositories page to browse private repositories and open Pull Requests from the Fix Center.
            </p>
          </div>
          <div className="p-6 rounded-xl border border-[#E2E8F0] dark:border-[#1D293D] bg-[#F8FAFC]/70 dark:bg-[#0E1626]/60">
            <div className="font-mono text-xs font-semibold text-[#165B43] dark:text-[#34D399] mb-1">STEP 02</div>
            <h2 className="font-display text-lg font-semibold">Health Scoring Methodology</h2>
            <p className="mt-2 text-sm text-[#526075] dark:text-[#98A6B8] leading-relaxed">
              Overall score is weighted deterministically: Security (30%), Code Quality (20%), Dependency Health (20%), Maintainability (15%), Testing &amp; Docs (10%), and Configuration (5%). Confirmed issues carry full severity penalties; potential issues carry a 0.65x factor.
            </p>
          </div>
          <div className="p-6 rounded-xl border border-[#E2E8F0] dark:border-[#1D293D] bg-[#F8FAFC]/70 dark:bg-[#0E1626]/60">
            <div className="font-mono text-xs font-semibold text-[#165B43] dark:text-[#34D399] mb-1">STEP 03</div>
            <h2 className="font-display text-lg font-semibold">Configuring Multi-Model AI</h2>
            <p className="mt-2 text-sm text-[#526075] dark:text-[#98A6B8] leading-relaxed">
              Open{' '}
              <Link to="/app/settings/ai" className="font-semibold text-[#165B43] dark:text-[#34D399] hover:underline">
                AI Model Settings
              </Link>{' '}
              in your workspace to assign separate default models for AI Doctor Diagnosis, AI Fix Center, and Repository Assistant, and test live provider connectivity.
            </p>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export function PricingPage() {
  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="font-mono text-xs font-medium uppercase tracking-widest text-[#165B43] dark:text-[#34D399]">
          Plans
        </div>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance">
          Pricing &amp; Plan Matrix
        </h1>
        <p className="mt-3 text-base text-[#526075] dark:text-[#98A6B8] max-w-2xl leading-relaxed">
          Transparent engineering limits with zero surprise token markups when bringing your own provider keys.
        </p>

        <div className="mt-10 overflow-x-auto border border-[#E2E8F0] dark:border-[#1D293D] rounded-xl bg-white dark:bg-[#0B1320]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F8FAFC] dark:bg-[#0E1626] border-b border-[#E2E8F0] dark:border-[#1D293D]">
              <tr>
                <th className="py-3.5 px-4 font-semibold">Capability</th>
                <th className="py-3.5 px-4 font-semibold tabular-nums">Individual ($0)</th>
                <th className="py-3.5 px-4 font-semibold text-[#165B43] dark:text-[#34D399] tabular-nums">Team Pro ($29/seat)</th>
                <th className="py-3.5 px-4 font-semibold">Enterprise (Custom)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1D293D]">
              {[
                ['Connected Repositories', 'Up to 5', 'Unlimited', 'Unlimited'],
                ['Deterministic Scanners', 'Full Suite', 'Full Suite', 'Full Suite + Custom Rules'],
                ['AI Model Providers', 'Gemini 4 & Gemma', 'Gemini, Gemma, DeepSeek', 'All + Private Gateways'],
                ['GitHub Pull Requests', 'Manual Diff Copy', 'Automated Branch & PR', 'Automated + Branch Policy'],
                ['PDF Reports & Audit Logs', 'Basic Summary', 'Full Export + 90d Logs', 'Unlimited + SIEM Export'],
              ].map((row) => (
                <tr key={row[0]} className="hover:bg-[#F8FAFC]/80 dark:hover:bg-[#0E1626]/60 transition-colors">
                  <td className="py-3.5 px-4 font-medium">{row[0]}</td>
                  <td className="py-3.5 px-4 text-[#526075] dark:text-[#98A6B8] tabular-nums">{row[1]}</td>
                  <td className="py-3.5 px-4 font-medium text-[#0B1320] dark:text-[#F4F7FA] tabular-nums">{row[2]}</td>
                  <td className="py-3.5 px-4 text-[#526075] dark:text-[#98A6B8]">{row[3]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            to="/register"
            className="glass-btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap"
          >
            <span>Get started free</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            to="/login"
            className="glass-btn-secondary inline-flex px-5 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap"
          >
            Sign in
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}
