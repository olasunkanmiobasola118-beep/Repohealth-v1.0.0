import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { updatePassword } from 'firebase/auth';
import { Github, KeyRound, Loader2, LogOut, Mail, Moon, Sun } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { UserAvatar } from '../../components/UserAvatar';
import { formatFirebaseAuthError, useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

export function SettingsPage() {
  const navigate = useNavigate();
  const { session, firebaseUser, apiFetch, refreshSession, resetPassword, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const [wsName, setWsName] = useState(session?.workspace.name || '');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (session?.workspace.name) {
      setWsName(session.workspace.name);
    }
  }, [session?.workspace.name]);

  const displayName =
    firebaseUser?.displayName?.trim() ||
    session?.user.name ||
    firebaseUser?.email?.split('@')[0] ||
    'Engineer';
  const userEmail = firebaseUser?.email || session?.user.email || '';
  const avatarUrl = firebaseUser?.photoURL || session?.user.avatarUrl || null;

  const providerLabels = (firebaseUser?.providerData || [])
    .map((p) => {
      if (p.providerId === 'google.com') return 'Google';
      if (p.providerId === 'password') return 'Email & Password';
      return p.providerId;
    })
    .filter(Boolean);

  const handleRename = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      await apiFetch('/api/workspace/name', {
        method: 'PUT',
        body: JSON.stringify({ name: wsName }),
      });
      await refreshSession();
      setMsg({ ok: true, text: 'Workspace name updated.' });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : 'Update failed.' });
    } finally {
      setSaving(false);
    }
  };

  const handleUpdatePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);
    if (!firebaseUser) {
      setPasswordMsg({ ok: false, text: 'Sign in again to update your password.' });
      return;
    }
    if (newPassword.length < 6) {
      setPasswordMsg({ ok: false, text: 'Password must be at least 6 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg({ ok: false, text: 'New password and confirmation do not match.' });
      return;
    }
    setSavingPassword(true);
    try {
      await updatePassword(firebaseUser, newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMsg({ ok: true, text: 'Password updated successfully.' });
    } catch (err) {
      setPasswordMsg({
        ok: false,
        text: formatFirebaseAuthError(err, 'signin'),
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSendResetEmail = async () => {
    if (!userEmail) return;
    setPasswordMsg(null);
    setSendingReset(true);
    try {
      const result = await resetPassword(userEmail);
      if (result.ok) {
        setPasswordMsg({
          ok: true,
          text: `Password reset email sent to ${userEmail}. Check your inbox.`,
        });
      } else {
        setPasswordMsg({
          ok: false,
          text: result.error || 'Could not send password reset email.',
        });
      }
    } finally {
      setSendingReset(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/');
  };

  const handleDisconnectGh = async () => {
    setMsg(null);
    try {
      await apiFetch('/api/github/disconnect', { method: 'POST' });
      await refreshSession();
      setMsg({ ok: true, text: 'GitHub integration disconnected.' });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : 'Failed to disconnect GitHub.' });
    }
  };

  return (
    <AppShell title="General Settings">
      <div className="max-w-3xl space-y-6">
        <div className="p-6 rounded-lg border border-[#E8E8ED] dark:border-[#2B2B34] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <UserAvatar
                src={avatarUrl}
                name={displayName}
                email={userEmail}
                sizeClass="w-12 h-12"
                textSizeClass="text-sm"
              />
              <div className="min-w-0">
                <h2 className="font-display text-base font-semibold truncate">{displayName}</h2>
                <div className="text-xs text-[#526075] dark:text-[#98A6B8] truncate">{userEmail}</div>
                <div className="mt-1 text-[11px] text-[#526075] dark:text-[#98A6B8]">
                  Role: <span className="capitalize font-medium text-[#17171C] dark:text-[#F4F4F6]">{session?.user.role || 'owner'}</span>
                  {' · '}
                  Sign-in methods:{' '}
                  <span className="font-medium text-[#17171C] dark:text-[#F4F4F6]">
                    {providerLabels.length > 0 ? providerLabels.join(', ') : 'Firebase Auth'}
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="glass-btn-secondary px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>

          <form onSubmit={handleRename} className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-[#E8E8ED] dark:border-[#2B2B34]">
            <label htmlFor="ws-name" className="sr-only">Workspace name</label>
            <input
              id="ws-name"
              type="text"
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              className="flex-1 px-3 py-2 rounded-md border border-[#E8E8ED] dark:border-[#2B2B34] bg-white dark:bg-[#19191F] text-sm focus:outline-none focus:border-[#1E7A5A]"
            />
            <button
              type="submit"
              disabled={saving}
              className="glass-btn-primary px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
              <span>{saving ? 'Saving...' : 'Save Workspace'}</span>
            </button>
          </form>
          {msg ? (
            <div
              role={msg.ok ? 'status' : 'alert'}
              className={`text-xs ${msg.ok ? 'text-[#165B43] dark:text-[#34D399]' : 'text-red-600 dark:text-red-400'}`}
            >
              {msg.text}
            </div>
          ) : null}
        </div>

        <div className="p-6 rounded-lg border border-[#E8E8ED] dark:border-[#2B2B34] space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#165B43] dark:text-[#34D399]" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold">Password &amp; Account Security</h2>
          </div>
          <p className="text-xs text-[#526075] dark:text-[#98A6B8]">
            Manage your Firebase password directly or send a password reset email to {userEmail || 'your inbox'}.
          </p>
          <form onSubmit={handleUpdatePassword} className="space-y-3 max-w-md">
            <div>
              <label htmlFor="settings-new-pw" className="block text-xs font-medium mb-1">
                New password (min 6 characters)
              </label>
              <input
                id="settings-new-pw"
                type="password"
                required
                minLength={6}
                disabled={savingPassword || sendingReset}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2 rounded-md border border-[#E8E8ED] dark:border-[#2B2B34] bg-white dark:bg-[#19191F] text-sm focus:outline-none focus:border-[#1E7A5A]"
              />
            </div>
            <div>
              <label htmlFor="settings-confirm-pw" className="block text-xs font-medium mb-1">
                Confirm password
              </label>
              <input
                id="settings-confirm-pw"
                type="password"
                required
                minLength={6}
                disabled={savingPassword || sendingReset}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2 rounded-md border border-[#E8E8ED] dark:border-[#2B2B34] bg-white dark:bg-[#19191F] text-sm focus:outline-none focus:border-[#1E7A5A]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                disabled={savingPassword || sendingReset}
                className="glass-btn-primary px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
              >
                {savingPassword ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
                <span>{savingPassword ? 'Updating...' : 'Update Password'}</span>
              </button>
              {userEmail ? (
                <button
                  type="button"
                  disabled={savingPassword || sendingReset}
                  onClick={handleSendResetEmail}
                  className="glass-btn-secondary px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                >
                  {sendingReset ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{sendingReset ? 'Sending...' : 'Send Reset Email'}</span>
                </button>
              ) : null}
            </div>
          </form>
          {passwordMsg ? (
            <div
              role={passwordMsg.ok ? 'status' : 'alert'}
              className={`text-xs ${passwordMsg.ok ? 'text-[#165B43] dark:text-[#34D399]' : 'text-red-600 dark:text-red-400'}`}
            >
              {passwordMsg.text}
            </div>
          ) : null}
        </div>

        <div className="p-6 rounded-lg border border-[#E8E8ED] dark:border-[#2B2B34] space-y-4">
          <h2 className="font-display text-base font-semibold">Appearance</h2>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                theme === 'light' ? 'glass-tab-active' : 'glass-btn-secondary'
              }`}
            >
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Light Mode</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                theme === 'dark' ? 'glass-tab-active' : 'glass-btn-secondary'
              }`}
            >
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Dark Mode</span>
            </button>
          </div>
        </div>

        <div className="p-6 rounded-lg border border-[#E8E8ED] dark:border-[#2B2B34] space-y-3">
          <div className="flex items-center gap-2">
            <Github className="h-4 w-4 text-[#165B43] dark:text-[#34D399]" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold">GitHub Connection</h2>
          </div>
          {session?.github.connected ? (
            <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
              <span>Connected as <strong className="font-mono">@{session.github.githubUsername}</strong></span>
              <button
                type="button"
                onClick={handleDisconnectGh}
                className="glass-btn-secondary px-3.5 py-1.5 rounded-lg hover:!border-red-500 text-red-600 dark:text-red-400 text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                Disconnect
              </button>
            </div>
          ) : (
            <div className="text-xs text-[#526075] dark:text-[#98A6B8] space-y-1.5">
              <p>No GitHub Personal Access Token is connected for this workspace.</p>
              <p>Public GitHub repositories can be imported directly by owner/name on the Repositories page, or you can add a Personal Access Token there for private repositories and Pull Requests.</p>
            </div>
          )}
        </div>

        <div className="p-6 rounded-lg border border-[#E8E8ED] dark:border-[#2B2B34] bg-[#F8F8FA] dark:bg-[#19191F] space-y-2">
          <h2 className="font-display text-base font-semibold">Credits &amp; Authorship</h2>
          <p className="text-xs text-[#526075] dark:text-[#98A6B8] leading-relaxed">
            Repo Health was designed, architected, and engineered in full by{' '}
            <strong className="font-semibold text-[#17171C] dark:text-[#F4F4F6]">Olasunkanmi Obasola</strong>.
          </p>
          <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#526075] dark:text-[#98A6B8]">
            <span>Creator &amp; Lead Engineer: <span className="font-medium text-[#17171C] dark:text-[#F4F4F6]">Olasunkanmi Obasola</span></span>
            <span aria-hidden="true">·</span>
            <span>© 2026 Repo Health</span>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
