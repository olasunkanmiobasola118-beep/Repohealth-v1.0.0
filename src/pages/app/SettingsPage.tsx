import { useEffect, useState, type FormEvent } from 'react';
import { Github, KeyRound, Moon, Sun } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

export function SettingsPage() {
  const { session, apiFetch, refreshSession } = useAuth();
  const { theme, setTheme } = useTheme();
  const [wsName, setWsName] = useState(session?.workspace.name || '');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (session?.workspace.name) {
      setWsName(session.workspace.name);
    }
  }, [session?.workspace.name]);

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

  const handleSetPassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);
    if (newPassword.length < 8) {
      setPasswordMsg({ ok: false, text: 'Password must be at least 8 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg({ ok: false, text: 'New password and confirmation do not match.' });
      return;
    }
    setSavingPassword(true);
    try {
      await apiFetch('/api/auth/set-password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: session?.user.hasPassword ? currentPassword : undefined,
          newPassword,
        }),
      });
      await refreshSession();
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMsg({
        ok: true,
        text: session?.user.hasPassword
          ? 'Sign-in password updated.'
          : 'Password saved. You can now sign in with email and password as well as Google.',
      });
    } catch (err) {
      setPasswordMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to update password.',
      });
    } finally {
      setSavingPassword(false);
    }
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
        <div className="p-6 rounded-lg border border-[#E8E8ED] dark:border-[#2B2B34] space-y-4">
          <h2 className="font-display text-base font-semibold">Profile &amp; Workspace</h2>
          <div className="text-xs text-[#777783] dark:text-[#9898A6] space-y-1">
            <div>Account: <span className="text-[#17171C] dark:text-[#F4F4F6] font-medium">{session?.user.email}</span></div>
            <div>Role: <span className="capitalize font-medium">{session?.user.role}</span></div>
          </div>
          <form onSubmit={handleRename} className="flex flex-col sm:flex-row gap-3 pt-2">
            <label htmlFor="ws-name" className="sr-only">Workspace name</label>
            <input
              id="ws-name"
              type="text"
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              className="flex-1 px-3 py-2 rounded-md border border-[#E8E8ED] dark:border-[#2B2B34] bg-white dark:bg-[#19191F] text-sm"
            />
            <button
              type="submit"
              disabled={saving}
              className="glass-btn-primary px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap"
            >
              {saving ? 'Saving...' : 'Save Workspace'}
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
            <KeyRound className="h-4 w-4 text-[#165B43] dark:text-[#34D399]" />
            <h2 className="font-display text-base font-semibold">Sign-In Password</h2>
          </div>
          <p className="text-xs text-[#555562] dark:text-[#9898A6]">
            {session?.user.hasPassword
              ? 'Email & password sign-in is enabled for this account. Update your password below.'
              : 'This account currently uses Google Sign-In only. Set a password below so you can also sign in with your email on any deployment domain.'}
          </p>
          <form onSubmit={handleSetPassword} className="space-y-3 max-w-md">
            {session?.user.hasPassword ? (
              <div>
                <label htmlFor="settings-current-pw" className="block text-xs font-medium mb-1">
                  Current password
                </label>
                <input
                  id="settings-current-pw"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded-md border border-[#E8E8ED] dark:border-[#2B2B34] bg-white dark:bg-[#19191F] text-sm"
                />
              </div>
            ) : null}
            <div>
              <label htmlFor="settings-new-pw" className="block text-xs font-medium mb-1">
                New password (min 8 characters)
              </label>
              <input
                id="settings-new-pw"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2 rounded-md border border-[#E8E8ED] dark:border-[#2B2B34] bg-white dark:bg-[#19191F] text-sm"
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
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2 rounded-md border border-[#E8E8ED] dark:border-[#2B2B34] bg-white dark:bg-[#19191F] text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={savingPassword}
              className="glass-btn-primary px-4 py-2 rounded-lg text-xs font-semibold"
            >
              {savingPassword
                ? 'Saving...'
                : session?.user.hasPassword
                  ? 'Update Password'
                  : 'Set Sign-In Password'}
            </button>
          </form>
          {passwordMsg ? (
            <div
              role="status"
              className={`text-xs ${passwordMsg.ok ? 'text-[#12B76A]' : 'text-red-600 dark:text-red-400'}`}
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
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold ${
                theme === 'light' ? 'glass-tab-active' : 'glass-btn-secondary'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>Light Mode</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold ${
                theme === 'dark' ? 'glass-tab-active' : 'glass-btn-secondary'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>Dark Mode</span>
            </button>
          </div>
        </div>

        <div className="p-6 rounded-lg border border-[#E8E8ED] dark:border-[#2B2B34] space-y-3">
          <div className="flex items-center gap-2">
            <Github className="h-4 w-4 text-[#165B43] dark:text-[#34D399]" />
            <h2 className="font-display text-base font-semibold">GitHub Connection</h2>
          </div>
          {session?.github.connected ? (
            <div className="flex items-center justify-between gap-4 text-sm">
              <span>Connected as <strong className="font-mono">@{session.github.githubUsername}</strong></span>
              <button
                type="button"
                onClick={handleDisconnectGh}
                className="px-3 py-1.5 rounded border border-red-300 text-red-600 text-xs font-semibold"
              >
                Disconnect
              </button>
            </div>
          ) : (
            <div className="text-xs text-[#777783] dark:text-[#9898A6] space-y-1.5">
              <p>No GitHub Personal Access Token is connected for this workspace.</p>
              <p>Public GitHub repositories can be imported directly by owner/name on the Repositories page, or you can add a Personal Access Token there for private repositories and Pull Requests.</p>
            </div>
          )}
        </div>

        <div className="p-6 rounded-lg border border-[#E8E8ED] dark:border-[#2B2B34] bg-[#F8F8FA] dark:bg-[#19191F] space-y-2">
          <h2 className="font-display text-base font-semibold">Credits &amp; Authorship</h2>
          <p className="text-xs text-[#555562] dark:text-[#9898A6] leading-relaxed">
            Repo Health was designed, architected, and engineered in full by{' '}
            <strong className="font-semibold text-[#17171C] dark:text-[#F4F4F6]">Olasunkanmi Obasola</strong>.
          </p>
          <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#777783] dark:text-[#8E8E9E]">
            <span>Creator &amp; Lead Engineer: <span className="font-medium text-[#17171C] dark:text-[#F4F4F6]">Olasunkanmi Obasola</span></span>
            <span aria-hidden="true">·</span>
            <span>© 2026 Repo Health</span>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
