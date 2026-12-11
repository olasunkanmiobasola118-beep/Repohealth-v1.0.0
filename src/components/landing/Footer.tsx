import { Link } from 'react-router-dom';
import { RepoHealthLogo } from './RepoHealthLogo';
import { useTheme } from '../../context/ThemeContext';

export function Footer() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <footer className="bg-[var(--rh-bg)] border-t border-[var(--rh-border)] text-[var(--rh-text-muted)] transition-colors duration-200">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10 py-16">
        <div className="grid grid-cols-2 md:grid-cols-12 gap-8 lg:gap-10">
          <div className="col-span-2 md:col-span-4 space-y-4">
            <Link
              to="/"
              className="inline-flex focus-visible:outline-2 focus-visible:outline-[var(--rh-cyan)] rounded"
            >
              <RepoHealthLogo inverted={isDark} />
            </Link>
            <p className="text-sm text-[var(--rh-text-muted)] max-w-xs leading-relaxed">
              Deterministic static scanning, dependency intelligence, and structured AI diagnosis built for human-reviewed remediation.
            </p>
          </div>

          <div className="md:col-span-2 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--rh-text)]">
              Platform
            </div>
            <ul className="space-y-2.5 text-sm">
              <li><a href="#platform" className="hover:text-[var(--rh-text)] transition-colors">Capabilities</a></li>
              <li><a href="#ai-doctor" className="hover:text-[var(--rh-text)] transition-colors">AI Doctor</a></li>
              <li><a href="#code-comparison" className="hover:text-[var(--rh-text)] transition-colors">Fix Center</a></li>
              <li><a href="#how-it-works" className="hover:text-[var(--rh-text)] transition-colors">Workflow</a></li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--rh-text)]">
              Product
            </div>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/features" className="hover:text-[var(--rh-text)] transition-colors">Features</Link></li>
              <li><Link to="/security" className="hover:text-[var(--rh-text)] transition-colors">Security</Link></li>
              <li><Link to="/pricing" className="hover:text-[var(--rh-text)] transition-colors">Pricing</Link></li>
              <li><Link to="/documentation" className="hover:text-[var(--rh-text)] transition-colors">Documentation</Link></li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--rh-text)]">
              Resources
            </div>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/register?connect=github" className="hover:text-[var(--rh-text)] transition-colors">Connect GitHub</Link></li>
              <li><Link to="/documentation" className="hover:text-[var(--rh-text)] transition-colors">Architecture Guide</Link></li>
              <li><Link to="/security" className="hover:text-[var(--rh-text)] transition-colors">Trust Model</Link></li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--rh-text)]">
              Workspace
            </div>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/login" className="hover:text-[var(--rh-text)] transition-colors">Sign in</Link></li>
              <li><Link to="/register" className="hover:text-[var(--rh-text)] transition-colors">Get started</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-14 pt-6 border-t border-[var(--rh-border)] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--rh-text-muted)]">
          <span>
            © 2026 Repo Health · Created &amp; engineered by{' '}
            <strong className="font-semibold text-[var(--rh-text)]">Olasunkanmi Obasola</strong>
          </span>
          <span className="font-mono text-[11px] text-[var(--rh-text-muted)]">
            Deterministic rules · Human-approved patches
          </span>
        </div>
      </div>
    </footer>
  );
}
