import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../context/AuthContext';

interface NotificationItem {
  id: number;
  type: string;
  title: string;
  message: string;
  linkPath: string;
  isRead: boolean;
  createdAt: string;
}

export function NotificationsPage() {
  const { apiFetch, refreshSession } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ notifications: NotificationItem[] }>('/api/notifications');
      setItems(res.notifications);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id: number) => {
    setError(null);
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: 'POST' });
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      await refreshSession();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark notification as read.');
    }
  };

  const markAllRead = async () => {
    setError(null);
    try {
      await apiFetch('/api/notifications/read-all', { method: 'POST' });
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      await refreshSession();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark all notifications as read.');
    }
  };

  return (
    <AppShell title="Notifications">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[#526075] dark:text-[#98A6B8]">
            Scan completions, critical vulnerability alerts, verification failures, and PR updates.
          </p>
          <button
            type="button"
            disabled={loading || items.length === 0 || items.every((n) => n.isRead)}
            onClick={markAllRead}
            className="glass-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            <span>Mark all read</span>
          </button>
        </div>

        {error ? (
          <div role="alert" className="p-3 rounded-md border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        ) : null}

        <div className="border border-[#E8E8ED] dark:border-[#2B2B34] rounded-lg divide-y divide-[#E8E8ED] dark:divide-[#2B2B34]">
          {loading ? (
            <div className="divide-y divide-[#E8E8ED] dark:divide-[#2B2B34] animate-pulse" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="p-4 flex items-start gap-3">
                  <div className="h-4 w-4 rounded bg-[#E8E8ED] dark:bg-[#2B2B34] mt-0.5 shrink-0" />
                  <div className="space-y-2 flex-1">
                    <div className="h-4 w-48 rounded bg-[#E8E8ED] dark:bg-[#2B2B34]" />
                    <div className="h-3 w-full max-w-md rounded bg-[#E8E8ED] dark:bg-[#2B2B34]" />
                  </div>
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#526075] dark:text-[#98A6B8]">No notifications yet.</div>
          ) : (
            items.map((n) => (
              <div
                key={n.id}
                className={`p-4 flex items-start justify-between gap-4 transition-colors ${
                  n.isRead ? 'opacity-70' : 'bg-[#F8F8FA]/60 dark:bg-[#19191F]/60'
                }`}
              >
                <div className="flex items-start gap-3">
                  <Bell className={`h-4 w-4 mt-0.5 shrink-0 ${n.isRead ? 'text-[#526075] dark:text-[#98A6B8]' : 'text-[#165B43] dark:text-[#34D399]'}`} />
                  <div>
                    <div className="text-sm font-semibold">{n.title}</div>
                    <p className="text-xs text-[#526075] dark:text-[#98A6B8] mt-0.5">{n.message}</p>
                    <div className="mt-1.5 flex items-center gap-3 text-xs">
                      <Link to={n.linkPath} className="text-[#165B43] dark:text-[#34D399] font-medium hover:underline">
                        View details
                      </Link>
                      <span className="font-mono text-[#526075] dark:text-[#98A6B8] tabular-nums">
                        {new Date(n.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
                {!n.isRead ? (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="text-xs font-medium text-[#165B43] dark:text-[#34D399] hover:underline shrink-0"
                  >
                    Mark read
                  </button>
                ) : null}
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
