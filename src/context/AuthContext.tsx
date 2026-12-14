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
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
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
    avatarUrl?: string | null;
    role: string;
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
  redirecting?: boolean;
}

interface AuthContextValue {
  loading: boolean;
  firebaseUser: FirebaseUser | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  session: SessionBootstrap | null;
  authError: string | null;
  googleAuthDomainNotice: string | null;
  clearAuthError: () => void;
  signInWithEmail: (email: string, password: string) => Promise<AuthActionResult>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<AuthActionResult>;
  resetPassword: (email: string) => Promise<AuthActionResult>;
  signInWithGoogle: () => Promise<AuthActionResult>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<boolean>;
  apiFetch: <T = unknown>(path: string, init?: RequestInit) => Promise<T>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function formatFirebaseAuthError(
  err: unknown,
  context: 'signin' | 'signup' | 'reset' | 'google' = 'signin'
): string {
  const code = (err as { code?: string } | null)?.code || '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
      return 'Incorrect email or password.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/account-exists-with-different-credential':
      return 'This email is already registered with another sign-in method. Use your original login method.';
    case 'auth/user-not-found':
      return context === 'reset'
        ? 'No account found with this email address.'
        : 'Incorrect email or password.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/missing-password':
      return 'Please enter your password.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Redirecting to Google Sign-In instead.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before finishing.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in window is already open. Finish or close it and try again.';
    case 'auth/unauthorized-domain':
      return 'Google Sign-In is not authorized for this domain yet. Add this hostname in Firebase Console → Authentication → Settings → Authorized domains.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is currently disabled in Firebase Authentication settings.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact your workspace administrator.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    case 'auth/network-request-failed':
      return 'Network error contacting Firebase authentication. Check your connection and try again.';
    case 'auth/requires-recent-login':
      return 'For security, please sign out and sign in again before completing this action.';
    default:
      return err instanceof Error && err.message
        ? err.message
        : 'Authentication failed. Please try again.';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [session, setSession] = useState<SessionBootstrap | null>(null);
  const [isFirestoreAdmin, setIsFirestoreAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [googleAuthDomainNotice, setGoogleAuthDomainNotice] = useState<string | null>(null);

  const sessionRef = useRef<SessionBootstrap | null>(session);
  sessionRef.current = session;

  const lastSyncedUidRef = useRef<string | null>(null);
  const authActionInFlightRef = useRef<boolean>(false);
  const authEpochRef = useRef<number>(0);
  const inflightRefreshRef = useRef<Promise<boolean> | null>(null);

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

    fetch(
      `https://identitytoolkit.googleapis.com/v1/projects?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      { signal: controller.signal }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { authorizedDomains?: string[] } | null) => {
        if (!active || !data || !Array.isArray(data.authorizedDomains)) return;
        const allowed = new Set(
          data.authorizedDomains
            .filter((d): d is string => typeof d === 'string')
            .map((d) => d.trim().toLowerCase())
        );
        const isLocalDev = currentHost === 'localhost' || currentHost === '127.0.0.1';
        if (currentHost && !isLocalDev && allowed.size > 0 && !allowed.has(currentHost)) {
          setGoogleAuthDomainNotice(
            `Note: "${currentHost}" is not yet listed under Firebase Authorized Domains. Google Sign-In may require adding it in Firebase Console.`
          );
        } else {
          setGoogleAuthDomainNotice(null);
        }
      })
      .catch(() => {
        // ignore preflight failures offline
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

  const fetchBootstrapForUser = useCallback(async (user: FirebaseUser, forceRefreshToken = false): Promise<SessionBootstrap> => {
    const idToken = await user.getIdToken(forceRefreshToken);
    const attempt = async () =>
      fetch('/api/session/bootstrap', {
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
        credentials: 'same-origin',
      });

    let res: Response;
    try {
      res = await attempt();
    } catch (firstErr) {
      if (firstErr instanceof TypeError) {
        await new Promise((resolve) => setTimeout(resolve, 350));
        res = await attempt();
      } else {
        throw firstErr;
      }
    }

    if (res.status >= 500) {
      await new Promise((resolve) => setTimeout(resolve, 350));
      res = await attempt();
    }

    const payload = (await res.json().catch(() => null)) as
      | (SessionBootstrap & { error?: string })
      | null;
    if (!res.ok || !payload?.user) {
      throw new Error(payload?.error || 'Unable to load workspace session.');
    }
    return payload;
  }, []);

  const apiFetch = useCallback(async <T = unknown>(path: string, init: RequestInit = {}): Promise<T> => {
    const headers = new Headers(init.headers);
    if (!headers.has('Content-Type') && init.body) {
      headers.set('Content-Type', 'application/json');
    }

    const currentUser = auth.currentUser;
    if (currentUser) {
      const token = await currentUser.getIdToken();
      headers.set('Authorization', `Bearer ${token}`);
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
          throw new Error('Service is temporarily unavailable. Please try again shortly.');
        }
      }
    }
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data as T;
  }, []);

  const runRefreshSession = useCallback(async (): Promise<boolean> => {
    const epoch = authEpochRef.current;
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setSession(null);
      return false;
    }

    try {
      const data = await fetchBootstrapForUser(currentUser, false);
      if (authEpochRef.current !== epoch) {
        return Boolean(sessionRef.current);
      }
      lastSyncedUidRef.current = currentUser.uid;
      setSession(data);
      setAuthError(null);
      return true;
    } catch (err) {
      if (authEpochRef.current !== epoch) {
        return Boolean(sessionRef.current);
      }
      console.error('Session bootstrap failed:', err);
      setSession(null);
      setAuthError(err instanceof Error ? err.message : 'Unable to load workspace session.');
      return false;
    }
  }, [fetchBootstrapForUser]);

  const refreshSession = useCallback(async (): Promise<boolean> => {
    if (inflightRefreshRef.current) {
      return inflightRefreshRef.current;
    }
    const promise = runRefreshSession().finally(() => {
      if (inflightRefreshRef.current === promise) {
        inflightRefreshRef.current = null;
      }
    });
    inflightRefreshRef.current = promise;
    return promise;
  }, [runRefreshSession]);

  useEffect(() => {
    let active = true;

    const redirectResultPromise = getRedirectResult(auth)
      .then((result) => result)
      .catch((err) => {
        if (active && err) {
          setAuthError(formatFirebaseAuthError(err, 'google'));
        }
        return null;
      });

    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!active) return;

      const redirectResult = await redirectResultPromise;
      if (!active) return;

      const resolvedUser = user || redirectResult?.user || null;
      setFirebaseUser(resolvedUser);

      if (authActionInFlightRef.current) {
        if (active) setLoading(false);
        return;
      }

      if (resolvedUser) {
        if (lastSyncedUidRef.current === resolvedUser.uid && sessionRef.current) {
          if (active) setLoading(false);
          return;
        }
        await refreshSession();
      } else {
        lastSyncedUidRef.current = null;
        setSession(null);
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

  const signInWithEmail = async (email: string, password: string): Promise<AuthActionResult> => {
    setAuthError(null);
    authActionInFlightRef.current = true;
    authEpochRef.current += 1;

    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const bootstrap = await fetchBootstrapForUser(cred.user, false);
      authEpochRef.current += 1;
      lastSyncedUidRef.current = cred.user.uid;
      inflightRefreshRef.current = null;
      setFirebaseUser(cred.user);
      setSession(bootstrap);
      setAuthError(null);
      return { ok: true };
    } catch (err) {
      const message = formatFirebaseAuthError(err, 'signin');
      setAuthError(message);
      return { ok: false, error: message };
    } finally {
      authActionInFlightRef.current = false;
    }
  };

  const registerWithEmail = async (
    name: string,
    email: string,
    password: string
  ): Promise<AuthActionResult> => {
    setAuthError(null);
    authActionInFlightRef.current = true;
    authEpochRef.current += 1;

    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const trimmedName = name.trim();
      if (trimmedName) {
        await updateProfile(cred.user, { displayName: trimmedName });
      }
      const bootstrap = await fetchBootstrapForUser(cred.user, true);
      authEpochRef.current += 1;
      lastSyncedUidRef.current = cred.user.uid;
      inflightRefreshRef.current = null;
      setFirebaseUser(auth.currentUser || cred.user);
      setSession(bootstrap);
      setAuthError(null);
      return { ok: true };
    } catch (err) {
      const message = formatFirebaseAuthError(err, 'signup');
      setAuthError(message);
      return { ok: false, error: message };
    } finally {
      authActionInFlightRef.current = false;
    }
  };

  const resetPassword = async (email: string): Promise<AuthActionResult> => {
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return { ok: true };
    } catch (err) {
      const message = formatFirebaseAuthError(err, 'reset');
      setAuthError(message);
      return { ok: false, error: message };
    }
  };

  const signInWithGoogle = async (): Promise<AuthActionResult> => {
    setAuthError(null);
    authActionInFlightRef.current = true;
    authEpochRef.current += 1;

    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const bootstrap = await fetchBootstrapForUser(cred.user, false);
      authEpochRef.current += 1;
      lastSyncedUidRef.current = cred.user.uid;
      inflightRefreshRef.current = null;
      setFirebaseUser(cred.user);
      setSession(bootstrap);
      setAuthError(null);
      return { ok: true };
    } catch (err) {
      const code = (err as { code?: string } | null)?.code || '';
      if (code === 'auth/popup-blocked') {
        try {
          await signInWithRedirect(auth, googleAuthProvider);
          return { ok: true, redirecting: true };
        } catch (redirectErr) {
          const redirectMsg = formatFirebaseAuthError(redirectErr, 'google');
          setAuthError(redirectMsg);
          return { ok: false, error: redirectMsg };
        }
      }
      if (code === 'auth/unauthorized-domain' && typeof window !== 'undefined') {
        const hostname = window.location.hostname.trim().toLowerCase() || 'this domain';
        setGoogleAuthDomainNotice(
          `Note: "${hostname}" is not yet listed under Firebase Authorized Domains.`
        );
      }
      const message = formatFirebaseAuthError(err, 'google');
      setAuthError(message);
      return { ok: false, error: message };
    } finally {
      authActionInFlightRef.current = false;
    }
  };

  const logout = async () => {
    authEpochRef.current += 1;
    lastSyncedUidRef.current = null;
    inflightRefreshRef.current = null;
    setSession(null);
    setFirebaseUser(null);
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

  const isAuthenticated = Boolean(firebaseUser && session) || Boolean(firebaseUser);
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
        googleAuthDomainNotice,
        clearAuthError,
        signInWithEmail,
        registerWithEmail,
        resetPassword,
        signInWithGoogle,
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
