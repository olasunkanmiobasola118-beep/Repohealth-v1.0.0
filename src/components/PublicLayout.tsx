import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, Moon, Sun, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { RepoHealthLogo } from './landing/RepoHealthLogo';
import { UserAvatar } from './UserAvatar';

export function PublicLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, firebaseUser, session, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const displayName =
    firebaseUser?.displayName?.trim() ||
    session?.user.name ||
    firebaseUser?.email?.split('@')[0] ||
    'Account';
  const userEmail = firebaseUser?.email || session?.user.email || '';
  const avatarUrl = firebaseUser?.photoURL || session?.user.avatarUrl || null;

  const handleSignOut = async () => {
    await logout();
    navigate('/');
  };

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const navLinks = [
    { to: '/features', label: 'Features' },
    { to: '/security', label: 'Security' },
    { to: '/documentation', label: 'Documentation' },
    { to: '/pricing', label: 'Pricing' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#070C14] text-[#0B1320] dark:text-[#F4F7FA]">
      <header className="sticky top-0 z-40 glass-nav transition-all duration-200">
        <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sm:gap-8">
          <Link
            to="/"
            aria-label="Repo Health"
            className="whitespace-nowrap shrink-0 rounded focus-visible:outline-2 focus-visible:outline-[#165B43]"
          >
            <RepoHealthLogo inverted={theme === 'dark'} size="sm" />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#526075] dark:text-[#98A6B8]"
          >
            {navLinks.map((link) => {
              const active = pathname === link.to;
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  aria-current={active ? 'page' : undefined}
                  className={`whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#0B1320] dark:hover:text-white ${
                    active
                      ? 'text-[#0B1320] dark:text-white underline underline-offset-8 decoration-2 decoration-[#1E7A5A]'
                      : ''
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="glass-btn-secondary min-w-[36px] min-h-[36px] p-2 rounded-lg inline-flex items-center justify-center"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
            </button>
            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                <div
                  title={`${displayName}${userEmail ? ` (${userEmail})` : ''}`}
                  className="inline-flex items-center gap-2 pr-2.5 pl-1 py-1 rounded-lg border border-[#E2E8F0] dark:border-[#1D293D] bg-[#F8F8FA] dark:bg-[#0E1626] max-w-[200px]"
                >
                  <UserAvatar src={avatarUrl} name={displayName} email={userEmail} sizeClass="w-6 h-6" textSizeClass="text-[10px]" />
                  <span className="text-xs font-medium truncate">{displayName}</span>
                </div>
                <Link
                  to="/app/dashboard"
                  className="glass-btn-primary px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0"
                >
                  Open workspace
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="glass-btn-secondary px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <>
                <Link
                  to="/login"
                  className="glass-btn-secondary px-3.5 py-2 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="glass-btn-primary px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0"
                >
                  Get started
                </Link>
              </>
            )}
          </div>

          <div className="flex md:hidden items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="glass-btn-secondary min-w-[36px] min-h-[36px] p-2 rounded-lg inline-flex items-center justify-center"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="public-mobile-drawer"
              className="glass-btn-secondary min-w-[36px] min-h-[36px] p-2 rounded-lg inline-flex items-center justify-center"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen ? (
          <div
            id="public-mobile-drawer"
            className="md:hidden glass-drawer dark:bg-[#0B1320]/95 dark:border-t-[#1D293D] px-4 py-4 space-y-3"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
              {navLinks.map((link) => {
                const active = pathname === link.to;
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    aria-current={active ? 'page' : undefined}
                    className={`px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#1E7A5A]/10 text-[#165B43] dark:text-[#34D399] font-semibold'
                        : 'text-[#526075] dark:text-[#98A6B8] hover:text-[#0B1320] dark:hover:text-white'
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>
            <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#1D293D] grid grid-cols-1 gap-2">
              {isAuthenticated ? (
                <>
                  <div className="flex items-center gap-2.5 px-2 py-2 rounded-lg border border-[#E2E8F0] dark:border-[#1D293D] bg-[#F8F8FA] dark:bg-[#0E1626]">
                    <UserAvatar src={avatarUrl} name={displayName} email={userEmail} sizeClass="w-8 h-8" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold truncate">{displayName}</div>
                      <div className="text-[11px] text-[#526075] dark:text-[#98A6B8] truncate">{userEmail}</div>
                    </div>
                  </div>
                  <Link
                    to="/app/dashboard"
                    className="glass-btn-primary w-full py-2.5 rounded-lg text-center text-sm font-semibold"
                  >
                    Open workspace
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="glass-btn-secondary w-full py-2.5 rounded-lg text-center text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="glass-btn-secondary w-full py-2.5 rounded-lg text-center text-sm font-semibold"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    className="glass-btn-primary w-full py-2.5 rounded-lg text-center text-sm font-semibold"
                  >
                    Get started
                  </Link>
                </>
              )}
            </div>
          </div>
        ) : null}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-[#E2E8F0] dark:border-[#1D293D] bg-[#F8F8FA] dark:bg-[#0E1626]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            <div className="col-span-2 md:col-span-1">
              <RepoHealthLogo inverted={theme === 'dark'} size="sm" />
              <p className="mt-2.5 text-sm text-[#526075] dark:text-[#98A6B8] max-w-xs leading-relaxed">
                Deterministic code scanning paired with verifiable multi-model AI diagnosis and human-approved remediation.
              </p>
            </div>
            <div>
              <div className="text-xs font-semibold text-[#0B1320] dark:text-[#F4F7FA] mb-3">Platform</div>
              <ul className="space-y-2 text-sm text-[#526075] dark:text-[#98A6B8]">
                <li><Link to="/features" className="hover:text-[#0B1320] dark:hover:text-white transition-colors">Features</Link></li>
                <li><Link to="/security" className="hover:text-[#0B1320] dark:hover:text-white transition-colors">Security</Link></li>
                <li><Link to="/pricing" className="hover:text-[#0B1320] dark:hover:text-white transition-colors">Pricing</Link></li>
              </ul>
            </div>
            <div>
              <div className="text-xs font-semibold text-[#0B1320] dark:text-[#F4F7FA] mb-3">Resources</div>
              <ul className="space-y-2 text-sm text-[#526075] dark:text-[#98A6B8]">
                <li><Link to="/documentation" className="hover:text-[#0B1320] dark:hover:text-white transition-colors">Documentation</Link></li>
                <li><Link to="/login" className="hover:text-[#0B1320] dark:hover:text-white transition-colors">Sign in</Link></li>
                <li><Link to="/register" className="hover:text-[#0B1320] dark:hover:text-white transition-colors">Get started</Link></li>
              </ul>
            </div>
            <div>
              <div className="text-xs font-semibold text-[#0B1320] dark:text-[#F4F7FA] mb-3">Trust</div>
              <p className="text-xs text-[#526075] dark:text-[#98A6B8] leading-relaxed">
                Zero client-side AI keys. No unapproved code writes. Explicit consent required before transmitting private source files.
              </p>
            </div>
          </div>
          <div className="mt-10 pt-6 border-t border-[#E2E8F0] dark:border-[#1D293D] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#526075] dark:text-[#98A6B8]">
            <span>
              © 2026 Repo Health · Created &amp; engineered by{' '}
              <strong className="font-semibold text-[#0B1320] dark:text-[#F4F7FA]">Olasunkanmi Obasola</strong>
            </span>
            <span>Deterministic analysis · Human-approved remediation</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
