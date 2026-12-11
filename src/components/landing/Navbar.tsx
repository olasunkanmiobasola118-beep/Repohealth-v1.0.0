import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { RepoHealthLogo } from './RepoHealthLogo';
import { useTheme } from '../../context/ThemeContext';

const NAV_LINKS = [
  { label: 'Platform', href: '#platform', type: 'anchor' as const },
  { label: 'Features', href: '#features', type: 'anchor' as const },
  { label: 'How it works', href: '#how-it-works', type: 'anchor' as const },
  { label: 'Security', href: '#security', type: 'anchor' as const },
  { label: 'Documentation', href: '/documentation', type: 'route' as const },
];

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const handleAnchorClick = (href: string) => {
    setMobileOpen(false);
    const id = href.replace('#', '');
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
    }
  };

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-colors duration-300 ${
        scrolled
          ? 'bg-[var(--rh-nav-scrolled)] border-b border-[var(--rh-border)] shadow-[var(--rh-nav-shadow)]'
          : 'bg-transparent border-b border-transparent'
      }`}
    >
      <div className="max-w-[1280px] mx-auto h-16 px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-6">
        <a
          href="#top"
          aria-label="Repo Health"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({
              top: 0,
              behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
            });
          }}
          className="focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--rh-cyan)] rounded"
        >
          <RepoHealthLogo inverted={isDark} showWordmark={false} size="lg" />
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-[var(--rh-text-muted)]"
        >
          {NAV_LINKS.map((item) =>
            item.type === 'route' ? (
              <Link
                key={item.label}
                to={item.href}
                className="whitespace-nowrap shrink-0 hover:text-[var(--rh-text)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--rh-cyan)] rounded"
              >
                {item.label}
              </Link>
            ) : (
              <a
                key={item.label}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  handleAnchorClick(item.href);
                }}
                className="whitespace-nowrap shrink-0 hover:text-[var(--rh-text)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--rh-cyan)] rounded"
              >
                {item.label}
              </a>
            )
          )}
        </nav>

        <div className="hidden lg:flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-[var(--rh-border-strong)] bg-[var(--rh-surface)] text-[var(--rh-text-muted)] hover:text-[var(--rh-text)] hover:border-[var(--rh-accent)] transition-colors focus-visible:outline-2 focus-visible:outline-[var(--rh-cyan)]"
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 text-[#165B43]" aria-hidden="true" />
            )}
          </button>

          <Link
            to="/login"
            className="px-3.5 py-2 rounded-lg text-sm font-medium text-[var(--rh-text-secondary)] hover:text-[var(--rh-text)] border border-[var(--rh-border-strong)] bg-[var(--rh-surface)] hover:border-[var(--rh-accent)]/50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--rh-cyan)]"
          >
            Sign in
          </Link>

          <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }}>
            <Link
              to="/register"
              className="inline-flex items-center justify-center px-4 py-2 rounded-lg text-sm font-semibold text-white bg-[var(--rh-accent)] hover:brightness-110 border border-emerald-400/30 shadow-[0_6px_24px_rgba(22,91,67,0.3)] transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--rh-cyan)]"
            >
              Get started
            </Link>
          </motion.div>
        </div>

        <div className="flex lg:hidden items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg border border-[var(--rh-border-strong)] bg-[var(--rh-surface)] text-[var(--rh-text-muted)] hover:text-[var(--rh-text)] focus-visible:outline-2 focus-visible:outline-[var(--rh-cyan)]"
          >
            {isDark ? <Sun className="h-4 w-4 text-[#34D399]" aria-hidden="true" /> : <Moon className="h-4 w-4 text-[#165B43]" aria-hidden="true" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-landing-nav"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg border border-[var(--rh-border-strong)] bg-[var(--rh-surface)] text-[var(--rh-text)] focus-visible:outline-2 focus-visible:outline-[var(--rh-cyan)]"
          >
            {mobileOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen ? (
          <motion.div
            id="mobile-landing-nav"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="lg:hidden bg-[var(--rh-bg-alt)] border-t border-b border-[var(--rh-border)] px-4 py-5 space-y-4 shadow-2xl"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
              {NAV_LINKS.map((item) =>
                item.type === 'route' ? (
                  <Link
                    key={item.label}
                    to={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="px-3 py-2.5 rounded-lg text-sm font-medium text-[var(--rh-text-secondary)] hover:bg-[var(--rh-surface-muted)] hover:text-[var(--rh-text)]"
                  >
                    {item.label}
                  </Link>
                ) : (
                  <a
                    key={item.label}
                    href={item.href}
                    onClick={(e) => {
                      e.preventDefault();
                      handleAnchorClick(item.href);
                    }}
                    className="px-3 py-2.5 rounded-lg text-sm font-medium text-[var(--rh-text-secondary)] hover:bg-[var(--rh-surface-muted)] hover:text-[var(--rh-text)]"
                  >
                    {item.label}
                  </a>
                )
              )}
            </nav>
            <div className="pt-3 border-t border-[var(--rh-border)] grid grid-cols-2 gap-3">
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="py-2.5 px-4 rounded-lg border border-[var(--rh-border-strong)] bg-[var(--rh-surface)] text-center text-sm font-medium text-[var(--rh-text)]"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileOpen(false)}
                className="py-2.5 px-4 rounded-lg bg-[var(--rh-accent)] text-center text-sm font-semibold text-white"
              >
                Get started
              </Link>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
