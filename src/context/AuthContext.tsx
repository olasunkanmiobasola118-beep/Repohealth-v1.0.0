import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { auth, db, googleAuthProvider } from '../lib/firebase';
import { isPrimaryAdminEmail, isValidFirestoreId } from '../lib/admin-metrics';
import { recordUserActivityHeartbeat } from '../lib/user-metrics-sync';

const LEGACY_SESSION_TOKEN_KEY = 'repohealth-session-token';

export interface SessionBootstrap {
  user: {
    uid: string;
    email: string;
    name: string;
    role: string;
    hasPassword?: boolean;
  };
  workspace: {
    id: number;
    name: string;
  };
  github: {
    connected: boolean;
    githubUsername?: string;
    avatarUrl?: string;
    scopes?: string;
  };
  unreadNotifications: number;
  aiPreferences: {
    diagnosisProvider: string;
    diagnosisModel: string;
    fixProvider: string;
    fixModel: string;
    assistantProvider: string;
    assistantModel: string;
    sendPrivateCodeConsent: boolean;
  } | null;
}

export interface AuthActionResult {
  ok: boolean;
  error?: string;
}

interface AuthContextValue {
  loading: boolean;
  firebaseUser: FirebaseUser | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  session: SessionBootstrap | null;
  authError: string | null;
  googleAuthAvailable: boolean;
  googleAuthDomainNotice: string | null;
  clearAuthError: () => void;
  signInWithEmail: (email: string, password: string) => Promise<AuthActionResult>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<AuthActionResult>;
  signInWithGoogle: () => Promise<boolean>;
  consumeSessionToken: (token: string) => Promise<boolean>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<boolean>;
  apiFetch: <T = unknown>(path: string, init?: RequestInit) => Promise<T>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function formatFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string } | null)?.code || '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before finishing.';
    case 'auth/popup-blocked':
      return 'Browser blocked the Google sign-in popup. Allow popups or sign in with email.';
    case 'auth/unauthorized-domain':
      return 'Google Sign-In is not enabled for this domain. Please sign in with your email and password.';
    case 'auth/operation-not-allowed':
      return 'Google Sign-In is currently disabled. Please sign in with email.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in request superseded this popup.';
    case 'auth/network-request-failed':
      return 'Network error contacting Google authentication. Check your connection and try again.';
    default:
      return err instanceof Error ? err.message : 'Google Sign-In failed.';
  }
}

async function parseAuthApiResponse(
  res: Response,
  fallbackError: string
): Promise<{ ok: boolean; token?: string; error?: string }> {
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const rawText = await res.text().catch(() => '');
  let parsed: { token?: string; error?: string } | null = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText) as { token?: string; error?: string };
    } catch {
      parsed = null;
    }
  }
  const looksLikeHtml =
    contentType.includes('text/html') ||
    rawText.trimStart().startsWith('<!doctype') ||
    rawText.trimStart().startsWith('<html');

  if (!parsed && (looksLikeHtml || res.status === 404 || res.status === 405)) {
    return {
      ok: false,
      error: 'Authentication service is temporarily unavailable. Please try again shortly.',
    };
  }
  if (!res.ok || !parsed?.token) {
    return { ok: false, error: parsed?.error || fallbackError };
  }
  return { ok: true, token: parsed.token };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [session, setSession] = useState<SessionBootstrap | null>(null);
  const [isFirestoreAdmin, setIsFirestoreAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [googleAuthAvailable, setGoogleAuthAvailable] = useState(true);
  const [googleAuthDomainNotice, setGoogleAuthDomainNotice] = useState<string | null>(null);

  const sessionTokenRef = useRef<string | null>(sessionToken);
  sessionTokenRef.current = sessionToken;

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(LEGACY_SESSION_TOKEN_KEY);
      } catch {
        // ignore storage access issues
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !firebaseConfig.apiKey) return;
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4000);
    const currentHost = window.location.hostname.trim().toLowerCase();

    fetch(`https://identitytoolkit.googleapis.com/v1/projects?key=${encodeURIComponent(firebaseConfig.apiKey)}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { authorizedDomains?: string[] } | null) => {
        if (!active || !data || !Array.isArray(data.authorizedDomains)) return;
        const allowed = new Set(
          data.authorizedDomains
            .filter((d): d is string => typeof d === 'string')
            .map((d) => d.trim().toLowerCase())
        );
        if (currentHost && allowed.size > 0 && !allowed.has(currentHost)) {
          setGoogleAuthAvailable(false);
          setGoogleAuthDomainNotice(
            `Google Sign-In is not enabled on "${currentHost}". Use your email and password below, or add "${currentHost}" under Firebase Console → Authentication → Settings → Authorized domains.`
          );
        } else {
          setGoogleAuthAvailable(true);
          setGoogleAuthDomainNotice(null);
        }
      })
      .catch(() => {
        // Keep Google Sign-In enabled if preflight check fails offline
      })
      .finally(() => {
        window.clearTimeout(timer);
      });

    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const persistSessionToken = useCallback((token: string | null) => {
    sessionTokenRef.current = token;
    setSessionToken(token);
  }, []);

  const apiFetch = useCallback(
    async <T = unknown>(path: string, init: RequestInit = {}): Promise<T> => {
      const headers = new Headers(init.headers);
      if (!headers.has('Content-Type') && init.body) {
        headers.set('Content-Type', 'application/json');
      }

      const currentUser = auth.currentUser;
      const customToken = sessionTokenRef.current;

      if (currentUser) {
        const token = await currentUser.getIdToken();
        headers.set('Authorization', `Bearer ${token}`);
      } else if (customToken) {
        headers.set('Authorization', `Bearer ${customToken}`);
      }

      const res = await fetch(path, { ...init, headers, credentials: 'same-origin' });
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      const rawText = await res.text().catch(() => '');
      let data: Record<string, unknown> & { error?: string } = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText) as Record<string, unknown> & { error?: string };
        } catch {
          if (contentType.includes('text/html') || rawText.trimStart().startsWith('<')) {
            throw new Error(
              'Service is temporarily unavailable. Please try again shortly.'
            );
          }
        }
      }
      if (!res.ok) {
        if (res.status === 401 && customToken && !currentUser) {
          persistSessionToken(null);
          setSession(null);
        }
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      return data as T;
    },
    [persistSessionToken]
  );

  const refreshSession = useCallback(async (quietOnUnauth = false): Promise<boolean> => {
    try {
      const headers = new Headers();
      if (auth.currentUser) {
        const token = await auth.currentUser.getIdToken();
        headers.set('Authorization', `Bearer ${token}`);
      } else if (sessionTokenRef.current) {
        headers.set('Authorization', `Bearer ${sessionTokenRef.current}`);
      }

      if (quietOnUnauth && !auth.currentUser && !sessionTokenRef.current) {
        const res = await fetch('/api/auth/session', {
          headers,
          credentials: 'same-origin',
        });
        if (!res.ok) {
          setSession(null);
          return false;
        }
        const payload = (await res.json()) as {
          authenticated?: boolean;
          session?: SessionBootstrap | null;
        };
        if (!payload.authenticated || !payload.session) {
          setSession(null);
          return false;
        }
        setSession(payload.session);
        setAuthError(null);
        return true;
      }

      const res = await fetch('/api/session/bootstrap', {
        headers,
        credentials: 'same-origin',
      });
      if (!res.ok) {
        setSession(null);
        if (!quietOnUnauth) {
          setAuthError('Unable to load workspace session.');
        }
        return false;
      }
      const data = (await res.json()) as SessionBootstrap;
      setSession(data);
      setAuthError(null);
      return true;
    } catch (err) {
      if (!quietOnUnauth) {
        console.error('Session bootstrap failed:', err);
        setAuthError(err instanceof Error ? err.message : 'Unable to load workspace session.');
      }
      setSession(null);
      return false;
    }
  }, []);

  useEffect(() => {
    let active = true;
    getRedirectResult(auth).catch(() => null);

    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      setFirebaseUser(user);
      if (user || sessionTokenRef.current) {
        await refreshSession(false);
      } else {
        await refreshSession(true);
      }
      if (active) setLoading(false);
    });
    return () => {
      active = false;
      unsub();
    };
  }, [refreshSession]);

  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified || !isValidFirestoreId(firebaseUser.uid)) {
      setIsFirestoreAdmin(false);
      return;
    }

    void recordUserActivityHeartbeat(firebaseUser).catch((err) => {
      console.warn('Firestore activity sync failed:', err instanceof Error ? err.message : err);
    });

    const adminRef = doc(db, 'admins', firebaseUser.uid);
    const unsubAdmin = onSnapshot(
      adminRef,
      (snap) => {
        setIsFirestoreAdmin(snap.exists());
      },
      (err) => {
        console.warn('Firestore admin allowlist check failed:', err);
        setIsFirestoreAdmin(false);
      }
    );

    return () => {
      unsubAdmin();
    };
  }, [firebaseUser]);

  const consumeSessionToken = useCallback(
    async (token: string): Promise<boolean> => {
      if (!token) return false;
      setAuthError(null);
      persistSessionToken(token);
      return refreshSession();
    },
    [persistSessionToken, refreshSession]
  );

  const fetchAuthWithRetry = async (url: string, body: Record<string, unknown>) => {
    const reqInit: RequestInit = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(body),
    };
    try {
      return await fetch(url, reqInit);
    } catch (firstErr) {
      if (firstErr instanceof TypeError) {
        await new Promise((resolve) => setTimeout(resolve, 450));
        return await fetch(url, reqInit);
      }
      throw firstErr;
    }
  };

  const signInWithEmail = async (email: string, password: string): Promise<AuthActionResult> => {
    setAuthError(null);
    try {
      const res = await fetchAuthWithRetry('/api/auth/login', { email, password });
      const parsed = await parseAuthApiResponse(res, 'Invalid email or password.');
      if (!parsed.ok || !parsed.token) {
        const message = parsed.error || 'Invalid email or password.';
        setAuthError(message);
        return { ok: false, error: message };
      }
      if (auth.currentUser) {
        await signOut(auth).catch(() => null);
      }
      const ok = await consumeSessionToken(parsed.token);
      if (!ok) {
        const message = 'Signed in, but workspace failed to initialize. Please try again.';
        setAuthError(message);
        return { ok: false, error: message };
      }
      return { ok: true };
    } catch (err) {
      const message =
        err instanceof Error && !/failed to fetch|networkerror|load failed/i.test(err.message)
          ? err.message
          : 'Unable to reach the sign-in service. Please check your connection and try again.';
      setAuthError(message);
      return { ok: false, error: message };
    }
  };

  const registerWithEmail = async (
    name: string,
    email: string,
    password: string
  ): Promise<AuthActionResult> => {
    setAuthError(null);
    try {
      const res = await fetchAuthWithRetry('/api/auth/register', { name, email, password });
      const parsed = await parseAuthApiResponse(res, 'Could not create account.');
      if (!parsed.ok || !parsed.token) {
        const message = parsed.error || 'Could not create account.';
        setAuthError(message);
        return { ok: false, error: message };
      }
      if (auth.currentUser) {
        await signOut(auth).catch(() => null);
      }
      const ok = await consumeSessionToken(parsed.token);
      if (!ok) {
        const message = 'Account created, but workspace failed to initialize.';
        setAuthError(message);
        return { ok: false, error: message };
      }
      return { ok: true };
    } catch (err) {
      const message =
        err instanceof Error && !/failed to fetch|networkerror|load failed/i.test(err.message)
          ? err.message
          : 'Unable to reach the sign-in service. Please check your connection and try again.';
      setAuthError(message);
      return { ok: false, error: message };
    }
  };

  const signInWithGoogle = async (): Promise<boolean> => {
    setAuthError(null);
    if (!googleAuthAvailable) {
      const message =
        googleAuthDomainNotice ||
        'Google Sign-In is not enabled for this domain. Please sign in with your email and password.';
      setAuthError(message);
      return false;
    }
    try {
      await signInWithPopup(auth, googleAuthProvider);
      persistSessionToken(null);
      return await refreshSession();
    } catch (err) {
      const code = (err as { code?: string } | null)?.code || '';
      if (code === 'auth/unauthorized-domain') {
        const hostname =
          typeof window !== 'undefined' ? window.location.hostname.trim().toLowerCase() : 'this domain';
        setGoogleAuthAvailable(false);
        setGoogleAuthDomainNotice(
          `Google Sign-In is not enabled on "${hostname}". Use your email and password below, or add "${hostname}" under Firebase Console → Authentication → Settings → Authorized domains.`
        );
      }
      const message = formatFirebaseAuthError(err);
      setAuthError(message);
      return false;
    }
  };

  const logout = async () => {
    persistSessionToken(null);
    setSession(null);
    setIsFirestoreAdmin(false);
    setAuthError(null);
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
    }).catch(() => null);
    if (auth.currentUser) {
      await signOut(auth);
    }
  };

  const isAuthenticated = Boolean(firebaseUser || sessionToken || session);
  const isAdmin = Boolean(
    isPrimaryAdminEmail(session?.user.email) ||
      isPrimaryAdminEmail(firebaseUser?.email) ||
      isFirestoreAdmin
  );

  return (
    <AuthContext.Provider
      value={{
        loading,
        firebaseUser,
        isAuthenticated,
        isAdmin,
        session,
        authError,
        googleAuthAvailable,
        googleAuthDomainNotice,
        clearAuthError,
        signInWithEmail,
        registerWithEmail,
        signInWithGoogle,
        consumeSessionToken,
        logout,
        refreshSession,
        apiFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
