import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import {
  BarChart3,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Search,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Stethoscope,
  Sun,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { RepoHealthLogo } from './landing/RepoHealthLogo';
import { UserAvatar } from './UserAvatar';

interface NavTab {
  to: string;
  label: string;
  desc: string;
  matchPrefix?: string;
}

interface NavDomain {
  id: string;
  label: string;
  icon: typeof LayoutGrid;
  badgeKey?: 'unreadNotifications';
  adminOnly?: boolean;
  tabs: NavTab[];
}

const DOMAINS: NavDomain[] = [
  {
    id: 'overview',
    label: 'Overview',
    icon: LayoutGrid,
    tabs: [
      {
        to: '/app/dashboard',
        label: 'Dashboard',
        desc: 'Executive posture, health trends & priority issues',
      },
      {
        to: '/app/repositories',
        label: 'Repositories',
        desc: 'Connected GitHub repositories & branch protection',
        matchPrefix: '/app/repositories/',
      },
      {
        to: '/app/scanner',
        label: 'Repository Scanner',
        desc: 'Live diagnostic static & secret scanner runner',
      },
      {
        to: '/app/scans',
        label: 'Scan History',
        desc: 'Immutable audit log of automated and manual scans',
      },
    ],
  },
  {
    id: 'ai-doctor',
    label: 'AI Doctor & Fixes',
    icon: Stethoscope,
    tabs: [
      {
        to: '/app/diagnosis',
        label: 'AI Diagnosis',
        desc: 'Root-cause architectural & security reasoning clusters',
      },
      {
        to: '/app/fix-center',
        label: 'AI Fix Center',
        desc: 'Interactive unified diff workbench & PR generator',
      },
      {
        to: '/app/assistant',
        label: 'AI Assistant',
        desc: 'Codebase-aware Q&A copilot across connected repos',
      },
    ],
  },
  {
    id: 'intelligence',
    label: 'Intelligence',
    icon: ShieldCheck,
    tabs: [
      {
        to: '/app/security',
        label: 'Security Center',
        desc: 'CVE/CWE exposure matrix & secret leak checks',
      },
      {
        to: '/app/code-quality',
        label: 'Code Quality',
        desc: 'Cyclomatic complexity, coverage & duplication metrics',
      },
      {
        to: '/app/dependencies',
        label: 'Dependencies',
        desc: 'SBOM package inventory & version checks',
      },
      {
        to: '/app/architecture',
        label: 'Architecture',
        desc: 'Service dependency topology & coupling boundaries',
      },
    ],
  },
  {
    id: 'reporting',
    label: 'Reporting & Ops',
    icon: BarChart3,
    badgeKey: 'unreadNotifications',
    tabs: [
      {
        to: '/app/analytics',
        label: 'Analytics',
        desc: 'Mean time to remediate (MTTR) & velocity metrics',
      },
      {
        to: '/app/reports',
        label: 'Reports',
        desc: 'Engineering compliance & audit report exports',
      },
      {
        to: '/app/notifications',
        label: 'Notifications',
        desc: 'Actionable alert triage inbox',
      },
    ],
  },
  {
    id: 'workspace',
    label: 'Workspace',
    icon: SlidersHorizontal,
    tabs: [
      {
        to: '/app/settings/ai',
        label: 'AI Model Settings',
        desc: 'Model routing, provider keys & redaction policies',
      },
      {
        to: '/app/settings',
        label: 'General Settings',
        desc: 'Account profile, password & GitHub connection',
      },
      {
        to: '/app/team',
        label: 'Team Management',
        desc: 'Role-based access control & workspace members',
      },
    ],
  },
  {
    id: 'admin',
    label: 'Admin Metrics',
    icon: Shield,
    adminOnly: true,
    tabs: [
      {
        to: '/app/admin/metrics',
        label: 'Admin Metrics',
        desc: 'Real-time user registrations, active telemetry & admin access',
      },
    ],
  },
];

const SIDEBAR_COLLAPSE_STORAGE_KEY = 'repohealth-sidebar-collapsed';

function isTabMatch(pathname: string, tab: NavTab): boolean {
  if (pathname === tab.to) return true;
  if (tab.matchPrefix && pathname.startsWith(tab.matchPrefix)) return true;
  return false;
}

export function AppShell({ title, children }: { title: string; children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { firebaseUser, session, isAdmin, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSE_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [cmdSelectedIndex, setCmdSelectedIndex] = useState(0);
  const cmdInputRef = useRef<HTMLInputElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);

  const visibleDomains = useMemo(
    () => DOMAINS.filter((d) => !d.adminOnly || isAdmin),
    [isAdmin]
  );

  const { activeDomain, activeTab } = useMemo(() => {
    for (const domain of visibleDomains) {
      const matched = domain.tabs.find((t) => isTabMatch(pathname, t));
      if (matched) {
        return { activeDomain: domain, activeTab: matched };
      }
    }
    return { activeDomain: visibleDomains[0], activeTab: visibleDomains[0].tabs[0] };
  }, [pathname, visibleDomains]);

  const commandItems = useMemo(() => {
    const all = visibleDomains.flatMap((d) =>
      d.tabs.map((t) => ({
        domainId: d.id,
        domainLabel: d.label,
        to: t.to,
        label: t.label,
        desc: t.desc,
      }))
    );
    const q = cmdQuery.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.domainLabel.toLowerCase().includes(q) ||
        item.desc.toLowerCase().includes(q)
    );
  }, [visibleDomains, cmdQuery]);

  useEffect(() => {
    setCmdSelectedIndex(0);
  }, [cmdQuery, cmdOpen]);

  useEffect(() => {
    setMobileOpen(false);
    if (!mainRef.current) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;
    gsap.fromTo(
      mainRef.current,
      { opacity: 0, y: 6 },
      { opacity: 1, y: 0, duration: 0.18, ease: 'power2.out', clearProps: 'transform' }
    );
  }, [pathname]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
        return;
      }
      if (e.key === 'Escape') {
        setCmdOpen(false);
        setMobileOpen(false);
        return;
      }
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (e.key === '[' && !isTyping && !cmdOpen) {
        setCollapsed((prev) => {
          const next = !prev;
          try {
            localStorage.setItem(SIDEBAR_COLLAPSE_STORAGE_KEY, String(next));
          } catch {
            // ignore storage failures
          }
          return next;
        });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cmdOpen]);

  useEffect(() => {
    if (cmdOpen) {
      setCmdQuery('');
      const id = window.setTimeout(() => cmdInputRef.current?.focus(), 20);
      return () => window.clearTimeout(id);
    }
  }, [cmdOpen]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSE_STORAGE_KEY, String(next));
      } catch {
        // ignore storage failures
      }
      return next;
    });
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const unreadCount = session?.unreadNotifications || 0;
  const displayName =
    firebaseUser?.displayName?.trim() ||
    session?.user.name ||
    firebaseUser?.email?.split('@')[0] ||
    'Engineer';
  const userEmail = firebaseUser?.email || session?.user.email || '';
  const avatarUrl = firebaseUser?.photoURL || session?.user.avatarUrl || null;

  const renderSidebar = (isMobileDrawer: boolean) => {
    const isMini = collapsed && !isMobileDrawer;

    return (
      <div className="flex flex-col justify-between h-full bg-[#FAFAFA] dark:bg-[#16161B] border-r border-[#E4E4E7] dark:border-[#2B2B34] select-none">
        <div>
          {/* Brand Row + Collapse Control */}
          <div
            className={`h-12 border-b border-[#E4E4E7] dark:border-[#2B2B34] flex items-center ${
              isMini ? 'justify-center px-2' : 'justify-between px-3.5'
            }`}
          >
            <Link
              to="/app/dashboard"
              title="RepoHealth Dashboard"
              className="inline-flex items-center whitespace-nowrap rounded focus:outline-none"
            >
              <RepoHealthLogo
                inverted={theme === 'dark'}
                size="sm"
                showWordmark={!isMini}
              />
            </Link>

            {!isMobileDrawer ? (
              <button
                type="button"
                onClick={toggleCollapsed}
                title={isMini ? 'Expand sidebar ([)' : 'Collapse sidebar ([)'}
                aria-label={isMini ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-expanded={!isMini}
                className={`inline-flex items-center justify-center rounded-md border border-transparent hover:border-[#E4E4E7] dark:hover:border-[#2B2B34] hover:bg-white dark:hover:bg-[#101014] text-[#526075] dark:text-[#98A6B8] hover:text-[#09090B] dark:hover:text-[#F4F4F6] transition-colors cursor-pointer ${
                  isMini ? 'hidden' : 'w-8 h-8'
                }`}
              >
                <PanelLeftClose className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="lg:hidden min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-md text-[#526075] dark:text-[#98A6B8] hover:text-[#09090B] dark:hover:text-white hover:bg-[#F4F4F5] dark:hover:bg-[#101014]"
                aria-label="Close navigation menu"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Expand button strip when collapsed */}
          {isMini ? (
            <div className="px-2 pt-2 flex justify-center">
              <button
                type="button"
                onClick={toggleCollapsed}
                title="Expand sidebar ([)"
                aria-label="Expand sidebar"
                aria-expanded={false}
                className="w-9 h-8 inline-flex items-center justify-center rounded-md border border-transparent hover:border-[#E4E4E7] dark:hover:border-[#2B2B34] hover:bg-white dark:hover:bg-[#101014] text-[#526075] dark:text-[#98A6B8] hover:text-[#09090B] dark:hover:text-[#F4F4F6] transition-colors cursor-pointer"
              >
                <PanelLeftOpen className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          ) : null}

          {/* Quick Command Search Trigger (⌘K) */}
          <div className="p-2.5 border-b border-[#E4E4E7] dark:border-[#2B2B34]">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              title="Jump to view (⌘K)"
              aria-label="Jump to view (Command+K)"
              className={`w-full flex items-center rounded-md bg-white dark:bg-[#101014] border border-[#E4E4E7] dark:border-[#2B2B34] hover:border-[#CBD4DF] dark:hover:border-[#3A3A46] text-[12.5px] text-[#526075] dark:text-[#98A6B8] transition-colors cursor-pointer ${
                isMini ? 'justify-center p-2' : 'justify-between px-2.5 py-1.5'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                {!isMini ? <span className="truncate">Jump to view...</span> : null}
              </span>
              {!isMini ? (
                <kbd className="font-mono text-[10.5px] text-[#526075] dark:text-[#98A6B8] bg-[#FAFAFA] dark:bg-[#16161B] border border-[#E4E4E7] dark:border-[#2B2B34] px-1.5 rounded shrink-0">
                  ⌘K
                </kbd>
              ) : null}
            </button>
          </div>

          {/* 6 Compact Core Domains */}
          <nav aria-label="Workspace domains" className="p-2 space-y-0.5">
            {visibleDomains.map((domain) => {
              const Icon = domain.icon;
              const isActive = domain.id === activeDomain.id;
              const showUnread = domain.badgeKey === 'unreadNotifications' && unreadCount > 0;

              return (
                <Link
                  key={domain.id}
                  to={domain.tabs[0].to}
                  title={domain.label}
                  aria-current={isActive ? 'location' : undefined}
                  className={`w-full flex items-center rounded-md text-[13px] transition-colors ${
                    isMini ? 'justify-center py-2 px-0' : 'justify-between px-2.5 py-1.5'
                  } ${
                    isActive
                      ? 'bg-white dark:bg-[#101014] text-[#09090B] dark:text-[#F4F4F6] font-medium border border-[#E4E4E7] dark:border-[#2B2B34]'
                      : 'text-[#52525B] dark:text-[#98A6B8] hover:text-[#09090B] dark:hover:text-[#F4F4F6] hover:bg-[#F4F4F5] dark:hover:bg-[#101014]/60 border border-transparent'
                  }`}
                >
                  <span className={`flex items-center min-w-0 ${isMini ? 'justify-center' : 'gap-2.5'}`}>
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive
                          ? 'text-[#1B4332] dark:text-[#34D399]'
                          : 'text-[#526075] dark:text-[#98A6B8]'
                      }`}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    {!isMini ? <span className="truncate">{domain.label}</span> : null}
                  </span>
                  {!isMini && showUnread ? (
                    <span className="font-mono text-[11px] font-semibold text-[#1B4332] dark:text-[#34D399] tabular-nums">
                      {unreadCount}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Compact Workspace Account Footer */}
        <div className="p-2.5 border-t border-[#E4E4E7] dark:border-[#2B2B34] bg-[#FAFAFA] dark:bg-[#16161B] shrink-0">
          <Link
            to="/app/settings"
            title={`${displayName}${userEmail ? ` (${userEmail})` : ''}`}
            className={`flex items-center py-1 rounded-md hover:bg-[#F4F4F5] dark:hover:bg-[#101014] transition-colors ${
              isMini ? 'justify-center' : 'gap-2.5 px-1.5'
            }`}
          >
            <UserAvatar
              src={avatarUrl}
              name={displayName}
              email={userEmail}
              sizeClass="w-7 h-7"
              textSizeClass="text-[11px]"
            />
            {!isMini ? (
              <div className="min-w-0 flex-1">
                <div className="text-[12.5px] font-medium text-[#09090B] dark:text-[#F4F4F6] truncate">
                  {displayName}
                </div>
                <div className="text-[11px] text-[#526075] dark:text-[#98A6B8] truncate">
                  {userEmail}
                </div>
              </div>
            ) : null}
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            title="Sign Out"
            aria-label="Sign Out"
            className={`mt-1 w-full flex items-center rounded-md text-[12.5px] text-[#52525B] dark:text-[#98A6B8] hover:text-[#09090B] dark:hover:text-[#F4F4F6] hover:bg-[#F4F4F5] dark:hover:bg-[#101014] transition-colors cursor-pointer ${
              isMini ? 'justify-center py-2 px-0' : 'gap-2 px-2 py-1.5'
            }`}
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            {!isMini ? <span>Sign Out</span> : null}
          </button>

          {!isMini ? (
            <div className="mt-2 pt-2 border-t border-[#E4E4E7] dark:border-[#2B2B34] px-1.5 text-[11px] text-[#526075] dark:text-[#98A6B8] truncate">
              Built by <span className="font-medium text-[#09090B] dark:text-[#F4F4F6]">Olasunkanmi Obasola</span>
            </div>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-white dark:bg-[#101014] text-[#09090B] dark:text-[#F4F4F6]">
      {/* Desktop Collapsible Sidebar (224px expanded / 56px collapsed) */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-[width] duration-200 ease-out ${
          collapsed ? 'w-[56px]' : 'w-[224px]'
        }`}
      >
        {renderSidebar(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[240px] max-w-[82vw] h-full">{renderSidebar(true)}</div>
          <button
            type="button"
            aria-label="Close overlay"
            className="flex-1 bg-black/35 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      ) : null}

      {/* Main Application Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar: Breadcrumb + Theme Switcher + Run Scan */}
        <header className="h-12 bg-white dark:bg-[#101014] border-b border-[#E4E4E7] dark:border-[#2B2B34] px-4 sm:px-6 sticky top-0 z-30 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden min-w-[40px] min-h-[40px] p-2 -ml-1.5 rounded-md text-[#52525B] dark:text-[#98A6B8] hover:bg-[#F4F4F5] dark:hover:bg-[#19191F] inline-flex items-center justify-center"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-[13px] min-w-0">
              <span className="text-[#526075] dark:text-[#98A6B8] font-medium hidden sm:inline whitespace-nowrap">
                {activeDomain.label}
              </span>
              <span className="text-[#CBD4DF] dark:text-[#3A3A46] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-[#09090B] dark:text-[#F4F4F6] truncate">
                {title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/app/settings"
              title={`${displayName}${userEmail ? ` · ${userEmail}` : ''}`}
              className="hidden sm:inline-flex items-center gap-2 pr-2 pl-1 py-1 rounded-md border border-[#E4E4E7] dark:border-[#2B2B34] bg-[#FAFAFA] dark:bg-[#16161B] hover:bg-[#F4F4F5] dark:hover:bg-[#1F1F26] transition-colors max-w-[200px]"
            >
              <UserAvatar
                src={avatarUrl}
                name={displayName}
                email={userEmail}
                sizeClass="w-6 h-6"
                textSizeClass="text-[10px]"
              />
              <span className="text-[12px] font-medium text-[#09090B] dark:text-[#F4F4F6] truncate">
                {displayName}
              </span>
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="min-w-[36px] min-h-[36px] p-2 rounded-md border border-[#E4E4E7] dark:border-[#2B2B34] bg-white dark:bg-[#16161B] hover:bg-[#F4F4F5] dark:hover:bg-[#1F1F26] text-[#526075] dark:text-[#98A6B8] hover:text-[#09090B] dark:hover:text-[#F4F4F6] inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
            <Link
              to="/app/scanner"
              className="inline-flex items-center gap-1.5 bg-[#1B4332] hover:bg-[#143326] dark:bg-[#165B43] dark:hover:bg-[#1E7A5A] text-white text-[12.5px] font-medium px-3 py-1.5 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-3 h-3 fill-current" aria-hidden="true" />
              <span>Run scan</span>
            </Link>
          </div>
        </header>

        {/* Contextual Horizontal Sub-Tab Bar */}
        <div className="bg-[#FAFAFA] dark:bg-[#16161B] border-b border-[#E4E4E7] dark:border-[#2B2B34] px-4 sm:px-6 flex items-center justify-between gap-4 overflow-x-auto shrink-0">
          <nav aria-label={`${activeDomain.label} sections`} className="flex items-center gap-1">
            {activeDomain.tabs.map((tab) => {
              const isTabActive = isTabMatch(pathname, tab);
              const showNotifBadge = tab.to === '/app/notifications' && unreadCount > 0;
              return (
                <Link
                  key={tab.to}
                  to={tab.to}
                  aria-current={isTabActive ? 'page' : undefined}
                  className={`inline-flex items-center gap-1.5 px-3 py-2.5 border-b-2 text-[13px] whitespace-nowrap shrink-0 transition-colors ${
                    isTabActive
                      ? 'border-[#1B4332] dark:border-[#34D399] text-[#09090B] dark:text-[#F4F4F6] font-medium'
                      : 'border-transparent text-[#526075] dark:text-[#98A6B8] hover:text-[#09090B] dark:hover:text-[#F4F4F6]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {showNotifBadge ? (
                    <span className="font-mono text-[11px] font-semibold text-[#1B4332] dark:text-[#34D399] tabular-nums">
                      ({unreadCount})
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
          <div className="hidden md:block text-[12px] text-[#526075] dark:text-[#98A6B8] truncate">
            {activeTab.desc}
          </div>
        </div>

        {/* Main Content Canvas */}
        <main ref={mainRef} className="flex-1 p-4 sm:p-6 lg:px-7 lg:py-6 max-w-[1400px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* ⌘K Command Palette Modal */}
      {cmdOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Jump to workspace view"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCmdOpen(false);
          }}
          className="fixed inset-0 bg-[#09090B]/30 dark:bg-black/60 backdrop-blur-[1px] z-50 flex items-start justify-center pt-[12vh] px-4"
        >
          <div className="w-full max-w-[540px] bg-white dark:bg-[#16161B] border border-[#D4D4D8] dark:border-[#2B2B34] rounded-lg overflow-hidden shadow-xl">
            <div className="px-3.5 py-2.5 border-b border-[#E4E4E7] dark:border-[#2B2B34] flex items-center gap-2.5">
              <Search className="w-4 h-4 text-[#526075] dark:text-[#98A6B8] shrink-0" aria-hidden="true" />
              <input
                ref={cmdInputRef}
                type="text"
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setCmdSelectedIndex((idx) =>
                      commandItems.length > 0 ? (idx + 1) % commandItems.length : 0
                    );
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setCmdSelectedIndex((idx) =>
                      commandItems.length > 0
                        ? (idx - 1 + commandItems.length) % commandItems.length
                        : 0
                    );
                  } else if (e.key === 'Enter' && commandItems[cmdSelectedIndex]) {
                    e.preventDefault();
                    navigate(commandItems[cmdSelectedIndex].to);
                    setCmdOpen(false);
                  }
                }}
                placeholder="Search workspace views, tools, or settings..."
                className="w-full bg-transparent text-[13.5px] text-[#09090B] dark:text-[#F4F4F6] placeholder-[#526075] dark:placeholder-[#98A6B8] focus:outline-none"
              />
              <kbd className="font-mono text-[11px] text-[#526075] dark:text-[#98A6B8] border border-[#E4E4E7] dark:border-[#2B2B34] px-1.5 py-0.5 rounded shrink-0">
                ESC
              </kbd>
            </div>
            <div className="max-h-[340px] overflow-y-auto divide-y divide-[#F4F4F5] dark:divide-[#2B2B34]">
              {commandItems.length === 0 ? (
                <div className="p-6 text-center text-[13px] text-[#526075] dark:text-[#98A6B8]">
                  No matching views found.
                </div>
              ) : (
                commandItems.map((item, idx) => (
                  <button
                    key={item.to}
                    type="button"
                    onMouseEnter={() => setCmdSelectedIndex(idx)}
                    onClick={() => {
                      navigate(item.to);
                      setCmdOpen(false);
                    }}
                    className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      idx === cmdSelectedIndex
                        ? 'bg-[#FAFAFA] dark:bg-[#101014]'
                        : 'hover:bg-[#FAFAFA] dark:hover:bg-[#101014]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium text-[#09090B] dark:text-[#F4F4F6] truncate">
                        {item.label}
                      </div>
                      <div className="text-[11.5px] text-[#526075] dark:text-[#98A6B8] truncate">
                        {item.desc}
                      </div>
                    </div>
                    <span className="font-mono text-[11px] text-[#526075] dark:text-[#98A6B8] shrink-0">
                      {item.domainLabel}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
