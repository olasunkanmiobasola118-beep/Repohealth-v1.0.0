import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  GitBranch,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { PublicLayout } from '../../components/PublicLayout';
import { useAuth } from '../../context/AuthContext';

function evaluatePasswordStrength(pw: string): {
  score: number;
  label: string;
  barClass: string;
} {
  if (!pw) {
    return { score: 0, label: 'Minimum 6 characters', barClass: 'bg-[#E8E8ED] dark:bg-[#2B2B34]' };
  }
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 1;

  if (pw.length < 6 || score <= 1) {
    return { score: 1, label: pw.length < 6 ? 'Too short (6+ chars)' : 'Weak', barClass: 'bg-red-500' };
  }
  if (score === 2) {
    return { score: 2, label: 'Fair', barClass: 'bg-amber-500' };
  }
  if (score === 3) {
    return { score: 3, label: 'Good', barClass: 'bg-emerald-500' };
  }
  return { score: 4, label: 'Strong', barClass: 'bg-[#165B43] dark:bg-[#34D399]' };
}

function resolvePostAuthPath(searchParams: URLSearchParams): string {
  const next = searchParams.get('next') || '';
  if (next.startsWith('/app/') && !next.startsWith('//') && !next.includes(':')) {
    return next;
  }
  if (searchParams.get('connect') === 'github') {
    return '/app/repositories';
  }
  return '/app/dashboard';
}

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    isAuthenticated,
    signInWithEmail,
    registerWithEmail,
    resetPassword,
    signInWithGoogle,
    authError,
    googleAuthDomainNotice,
    clearAuthError,
  } = useAuth();

  const [view, setView] = useState<'login' | 'register' | 'reset'>(mode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [resetSentTo, setResetSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState<'email' | 'google' | 'reset' | null>(null);

  const targetPath = useMemo(() => resolvePostAuthPath(searchParams), [searchParams]);
  const querySuffix = searchParams.toString() ? `?${searchParams.toString()}` : '';
  const pwStrength = useMemo(() => evaluatePasswordStrength(password), [password]);

  useEffect(() => {
    setView(mode);
    setLocalError(null);
    setResetSentTo(null);
    setPassword('');
    setShowPassword(false);
    clearAuthError();
  }, [mode, clearAuthError]);

  useEffect(() => {
    if (isAuthenticated) {
      navigate(targetPath, { replace: true });
    }
  }, [isAuthenticated, navigate, targetPath]);

  const switchView = (nextView: 'login' | 'register' | 'reset') => {
    setView(nextView);
    setLocalError(null);
    setResetSentTo(null);
    clearAuthError();
    if (nextView === 'login' && mode !== 'login') {
      navigate(`/login${querySuffix}`, { replace: true });
    } else if (nextView === 'register' && mode !== 'register') {
      navigate(`/register${querySuffix}`, { replace: true });
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy !== null) return;
    setLocalError(null);
    clearAuthError();

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setLocalError('Please enter a valid email address.');
      return;
    }

    if (view === 'reset') {
      setBusy('reset');
      setResetSentTo(null);
      try {
        const result = await resetPassword(trimmedEmail);
        if (result.ok) {
          setResetSentTo(trimmedEmail);
        } else if (result.error) {
          setLocalError(result.error);
        }
      } finally {
        setBusy(null);
      }
      return;
    }

    if (view === 'register' && (!fullName.trim() || fullName.trim().length > 80)) {
      setLocalError('Enter your full name (1–80 characters).');
      return;
    }
    if (view === 'register' && password.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }
    if (view === 'login' && !password) {
      setLocalError('Please enter your password.');
      return;
    }

    setBusy('email');
    try {
      const result =
        view === 'register'
          ? await registerWithEmail(fullName.trim(), trimmedEmail, password)
          : await signInWithEmail(trimmedEmail, password);
      if (result.ok) {
        navigate(targetPath, { replace: true });
      } else {
        setLocalError(result.error || 'Authentication failed.');
      }
    } finally {
      setBusy(null);
    }
  };

  const handleGoogle = async () => {
    if (busy !== null) return;
    setLocalError(null);
    clearAuthError();
    setBusy('google');
    try {
      const result = await signInWithGoogle();
      if (result.redirecting) {
        return;
      }
      if (result.ok) {
        navigate(targetPath, { replace: true });
      } else if (result.error) {
        setLocalError(result.error);
      }
    } finally {
      setBusy(null);
    }
  };

  const activeError = localError || authError;

  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left Editorial Trust Column */}
          <div className="lg:col-span-5 space-y-8 pt-2">
            <div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance">
                {view === 'reset'
                  ? 'Reset your workspace password.'
                  : view === 'login'
                    ? 'Welcome back to Repo Health.'
                    : 'Start auditing with clarity.'}
              </h1>
              <p className="mt-3 text-sm sm:text-base text-[#526075] dark:text-[#98A6B8] leading-relaxed">
                Deterministic security, code quality, dependency, and architecture checks paired with human-approved AI remediation.
              </p>
            </div>

            <div className="divide-y divide-[#E2E8F0] dark:divide-[#1D293D] border-y border-[#E2E8F0] dark:border-[#1D293D]">
              <div className="py-4 flex items-start gap-3">
                <GitBranch className="h-4 w-4 text-[#165B43] dark:text-[#34D399] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="text-sm font-semibold">Read-Only Repository Scans</div>
                  <p className="mt-0.5 text-xs text-[#526075] dark:text-[#98A6B8] leading-relaxed">
                    Every repository scan operates read-only and never commits or opens pull requests without approval.
                  </p>
                </div>
              </div>
              <div className="py-4 flex items-start gap-3">
                <ShieldCheck className="h-4 w-4 text-[#165B43] dark:text-[#34D399] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="text-sm font-semibold">Google &amp; Email Authentication</div>
                  <p className="mt-0.5 text-xs text-[#526075] dark:text-[#98A6B8] leading-relaxed">
                    Sign in seamlessly with Google or email and password using Firebase session persistence.
                  </p>
                </div>
              </div>
              <div className="py-4 flex items-start gap-3">
                <Lock className="h-4 w-4 text-[#165B43] dark:text-[#34D399] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="text-sm font-semibold">Protected Engineering Workspace</div>
                  <p className="mt-0.5 text-xs text-[#526075] dark:text-[#98A6B8] leading-relaxed">
                    Every API request is verified with short-lived signed ID tokens and workspace isolation.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Auth Card */}
          <div className="lg:col-span-7 w-full max-w-md mx-auto lg:ml-auto lg:mr-0">
            <div className="border border-[#E8E8ED] dark:border-[#2B2B34] rounded-xl p-6 sm:p-8 bg-white dark:bg-[#19191F]">
              {/* Mode Switcher Tabs */}
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#F4F6FA] dark:bg-[#101014] border border-[#E8E8ED] dark:border-[#2B2B34] mb-6"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === 'login' || view === 'reset'}
                  disabled={busy !== null}
                  onClick={() => switchView('login')}
                  className={`py-2 px-3 rounded-md text-center text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer disabled:opacity-60 ${
                    view === 'login' || view === 'reset'
                      ? 'bg-white dark:bg-[#19191F] text-[#0B1320] dark:text-white border border-[#E8E8ED] dark:border-[#2B2B34]'
                      : 'text-[#555562] dark:text-[#9898A6] hover:text-[#0B1320] dark:hover:text-white'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === 'register'}
                  disabled={busy !== null}
                  onClick={() => switchView('register')}
                  className={`py-2 px-3 rounded-md text-center text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer disabled:opacity-60 ${
                    view === 'register'
                      ? 'bg-white dark:bg-[#19191F] text-[#0B1320] dark:text-white border border-[#E8E8ED] dark:border-[#2B2B34]'
                      : 'text-[#555562] dark:text-[#9898A6] hover:text-[#0B1320] dark:hover:text-white'
                  }`}
                >
                  Create Account
                </button>
              </div>

              {view === 'reset' ? (
                <>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => switchView('login')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526075] dark:text-[#98A6B8] hover:text-[#0B1320] dark:hover:text-white mb-4 cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Back to Sign In</span>
                  </button>

                  <h2 className="font-display text-xl font-bold tracking-tight">
                    Forgot your password?
                  </h2>
                  <p className="mt-1.5 text-xs text-[#526075] dark:text-[#98A6B8] leading-relaxed">
                    Enter your account email and we will send a secure password reset link via Firebase Authentication.
                  </p>

                  <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
                    <div>
                      <label htmlFor="auth-reset-email" className="block text-xs font-medium mb-1.5">
                        Email address
                      </label>
                      <input
                        id="auth-reset-email"
                        type="email"
                        autoComplete="email"
                        required
                        disabled={busy !== null}
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (localError || authError) {
                            setLocalError(null);
                            clearAuthError();
                          }
                        }}
                        placeholder="engineer@company.com"
                        className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#E8E8ED] dark:border-[#2B2B34] bg-[#F8F8FA] dark:bg-[#101014] text-sm focus-visible:outline-2 focus-visible:outline-[#165B43]"
                      />
                    </div>

                    {resetSentTo ? (
                      <div
                        role="status"
                        className="p-3 rounded-md border border-[#165B43]/30 dark:border-[#34D399]/30 bg-[#165B43]/8 dark:bg-[#34D399]/10 text-xs text-[#165B43] dark:text-[#34D399] flex items-start gap-2 leading-relaxed"
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>
                          Reset link sent to <strong className="font-semibold">{resetSentTo}</strong>. Check your inbox and spam folder to choose a new password.
                        </span>
                      </div>
                    ) : null}

                    {activeError ? (
                      <div
                        role="alert"
                        className="p-3 rounded-md border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300 leading-relaxed"
                      >
                        {activeError}
                      </div>
                    ) : null}

                    <button
                      type="submit"
                      disabled={busy !== null}
                      className="glass-btn-primary w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg disabled:opacity-60 disabled:cursor-not-allowed text-sm font-semibold whitespace-nowrap cursor-pointer"
                    >
                      {busy === 'reset' ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Mail className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>{busy === 'reset' ? 'Sending reset link…' : 'Send Reset Link'}</span>
                    </button>
                  </form>
                </>
              ) : (
                <>
                  <h2 className="font-display text-xl font-bold tracking-tight">
                    {view === 'login' ? 'Sign in to your workspace' : 'Create your workspace'}
                  </h2>
                  <p className="mt-1.5 text-xs text-[#526075] dark:text-[#98A6B8]">
                    Continue with Google or use your email and password below.
                  </p>

                  <div className="mt-5">
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={handleGoogle}
                      className="glass-btn-secondary w-full min-h-[44px] flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-lg disabled:opacity-60 disabled:cursor-not-allowed text-sm font-semibold whitespace-nowrap cursor-pointer"
                    >
                      {busy === 'google' ? (
                        <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                      ) : (
                        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                          <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64z" />
                          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.87-3c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.11A12 12 0 0 0 12 24z" />
                          <path fill="#FBBC05" d="M5.27 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.37-2.28V6.61H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.39l4-3.11z" />
                          <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.61l4 3.11C6.22 6.86 8.87 4.75 12 4.75z" />
                        </svg>
                      )}
                      <span>{busy === 'google' ? 'Connecting with Google…' : 'Continue with Google'}</span>
                    </button>
                  </div>

                  {googleAuthDomainNotice ? (
                    <p className="mt-2 text-[11px] text-[#526075] dark:text-[#98A6B8] leading-relaxed">
                      {googleAuthDomainNotice}
                    </p>
                  ) : null}

                  <div className="relative my-5 flex items-center">
                    <div className="flex-1 border-t border-[#E8E8ED] dark:border-[#2B2B34]" />
                    <span className="px-3 text-xs text-[#526075] dark:text-[#98A6B8]">or continue with email</span>
                    <div className="flex-1 border-t border-[#E8E8ED] dark:border-[#2B2B34]" />
                  </div>

                  <form onSubmit={handleSubmit} noValidate className="space-y-4">
                    {view === 'register' ? (
                      <div>
                        <label htmlFor="auth-page-name" className="block text-xs font-medium mb-1.5">
                          Full name
                        </label>
                        <input
                          id="auth-page-name"
                          type="text"
                          autoComplete="name"
                          required
                          disabled={busy !== null}
                          maxLength={80}
                          value={fullName}
                          onChange={(e) => {
                            setFullName(e.target.value);
                            if (localError || authError) {
                              setLocalError(null);
                              clearAuthError();
                            }
                          }}
                          placeholder="Ada Lovelace"
                          className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#E8E8ED] dark:border-[#2B2B34] bg-[#F8F8FA] dark:bg-[#101014] text-sm focus-visible:outline-2 focus-visible:outline-[#165B43]"
                        />
                      </div>
                    ) : null}

                    <div>
                      <label htmlFor="auth-page-email" className="block text-xs font-medium mb-1.5">
                        Email address
                      </label>
                      <input
                        id="auth-page-email"
                        type="email"
                        autoComplete="email"
                        required
                        disabled={busy !== null}
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (localError || authError) {
                            setLocalError(null);
                            clearAuthError();
                          }
                        }}
                        placeholder="engineer@company.com"
                        className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#E8E8ED] dark:border-[#2B2B34] bg-[#F8F8FA] dark:bg-[#101014] text-sm focus-visible:outline-2 focus-visible:outline-[#165B43]"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label htmlFor="auth-page-password" className="block text-xs font-medium">
                          Password
                        </label>
                        {view === 'login' ? (
                          <button
                            type="button"
                            disabled={busy !== null}
                            onClick={() => switchView('reset')}
                            className="text-xs font-medium text-[#165B43] dark:text-[#34D399] hover:underline cursor-pointer disabled:opacity-60"
                          >
                            Forgot password?
                          </button>
                        ) : null}
                      </div>
                      <div className="relative">
                        <input
                          id="auth-page-password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete={view === 'login' ? 'current-password' : 'new-password'}
                          required
                          disabled={busy !== null}
                          minLength={view === 'register' ? 6 : 1}
                          maxLength={128}
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            if (localError || authError) {
                              setLocalError(null);
                              clearAuthError();
                            }
                          }}
                          placeholder="••••••••"
                          className="w-full min-h-[42px] pl-3 pr-11 py-2 rounded-md border border-[#E8E8ED] dark:border-[#2B2B34] bg-[#F8F8FA] dark:bg-[#101014] text-sm focus-visible:outline-2 focus-visible:outline-[#165B43]"
                        />
                        <button
                          type="button"
                          disabled={busy !== null}
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 rounded text-[#526075] dark:text-[#98A6B8] hover:text-[#0B1320] dark:hover:text-white focus-visible:outline-2 focus-visible:outline-[#165B43]"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                        </button>
                      </div>

                      {view === 'register' ? (
                        <div className="mt-2 space-y-1.5">
                          <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
                            {[1, 2, 3, 4].map((step) => (
                              <div
                                key={step}
                                className={`h-1 rounded-full transition-colors ${
                                  pwStrength.score >= step
                                    ? pwStrength.barClass
                                    : 'bg-[#E8E8ED] dark:bg-[#2B2B34]'
                                }`}
                              />
                            ))}
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-[#526075] dark:text-[#98A6B8] tabular-nums">
                            <span>{pwStrength.label}</span>
                            <span>{password.length}/6+ chars</span>
                          </div>
                        </div>
                      ) : null}
                    </div>

                    {activeError ? (
                      <div
                        role="alert"
                        className="p-3 rounded-md border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300 leading-relaxed"
                      >
                        {activeError}
                      </div>
                    ) : null}

                    <button
                      type="submit"
                      disabled={busy !== null}
                      className="glass-btn-primary w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg disabled:opacity-60 disabled:cursor-not-allowed text-sm font-semibold whitespace-nowrap cursor-pointer"
                    >
                      {busy === 'email' ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : null}
                      <span>
                        {busy === 'email'
                          ? view === 'login'
                            ? 'Signing in…'
                            : 'Creating account…'
                          : view === 'login'
                            ? 'Sign In'
                            : 'Create Account'}
                      </span>
                      {busy !== 'email' ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
                    </button>
                  </form>

                  <div className="mt-5 pt-4 border-t border-[#E8E8ED] dark:border-[#2B2B34] text-xs text-[#526075] dark:text-[#98A6B8]">
                    {view === 'login' ? (
                      <span>
                        Need an engineering workspace?{' '}
                        <Link to={`/register${querySuffix}`} className="text-[#165B43] dark:text-[#34D399] font-medium hover:underline">
                          Create Account
                        </Link>
                      </span>
                    ) : (
                      <span>
                        Already have a workspace?{' '}
                        <Link to={`/login${querySuffix}`} className="text-[#165B43] dark:text-[#34D399] font-medium hover:underline">
                          Sign In
                        </Link>
                      </span>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
