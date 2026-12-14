import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../context/AuthContext';

interface ScanRecord {
  id: number;
  repositoryId: number;
  repositoryName: string;
  branch: string;
  scanType: string;
  status: string;
  filesAnalyzed: number;
  findingsCount: number;
  criticalCount: number;
  highCount: number;
  healthScore: number | null;
  errorMessage: string | null;
  createdAt: string;
  completedAt: string | null;
}

export function ScansPage() {
  const { apiFetch } = useAuth();
  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [rescanningId, setRescanningId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await apiFetch<{ scans: ScanRecord[] }>('/api/scans');
        setScans(res.scans);
        setError(null);
      } catch (err) {
        if (!silent) {
          setError(err instanceof Error ? err.message : 'Failed to load scan history.');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [apiFetch]
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  const hasActiveScan = scans.some((s) => s.status === 'queued' || s.status === 'running');

  useEffect(() => {
    if (!hasActiveScan) return;
    const timer = setInterval(() => {
      void load(true);
    }, 1500);
    return () => clearInterval(timer);
  }, [hasActiveScan, load]);

  const toggleCompare = (id: number) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleRescan = async (scan: ScanRecord) => {
    setRescanningId(scan.id);
    setError(null);
    try {
      await apiFetch('/api/scans/start', {
        method: 'POST',
        body: JSON.stringify({
          repositoryId: scan.repositoryId,
          branch: scan.branch,
          scanType: scan.scanType === 'custom' ? 'full' : scan.scanType,
        }),
      });
      await load(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to queue rescan.');
    } finally {
      setRescanningId(null);
    }
  };

  const compared = compareIds.map((id) => scans.find((s) => s.id === id)).filter(Boolean) as ScanRecord[];

  return (
    <AppShell title="Scan History">
      <div className="space-y-6">
        {error ? (
          <div role="alert" className="p-3 rounded-md border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        ) : null}
        {compared.length === 2 ? (
          <div className="p-5 rounded-lg border border-[#1E7A5A] bg-[#F8F8FA] dark:bg-[#19191F]">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-sm font-semibold">Scan Comparison</h2>
              <button type="button" onClick={() => setCompareIds([])} className="text-xs text-[#526075] dark:text-[#98A6B8] hover:underline">
                Clear comparison
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <div className="text-[#526075] dark:text-[#98A6B8]">Baseline Scan</div>
                <div className="font-semibold mt-0.5">{compared[0].repositoryName} ({compared[0].branch})</div>
                <div className="font-mono mt-1 tabular-nums">Score: {compared[0].healthScore ?? '—'} · Findings: {compared[0].findingsCount}</div>
              </div>
              <div>
                <div className="text-[#526075] dark:text-[#98A6B8]">Target Scan</div>
                <div className="font-semibold mt-0.5">{compared[1].repositoryName} ({compared[1].branch})</div>
                <div className="font-mono mt-1 tabular-nums">Score: {compared[1].healthScore ?? '—'} · Findings: {compared[1].findingsCount}</div>
              </div>
              <div>
                <div className="text-[#526075] dark:text-[#98A6B8]">Delta</div>
                <div className="font-mono text-base font-bold mt-1 tabular-nums">
                  {compared[1].healthScore !== null && compared[0].healthScore !== null
                    ? `${compared[1].healthScore - compared[0].healthScore >= 0 ? '+' : ''}${compared[1].healthScore - compared[0].healthScore} pts`
                    : 'N/A'}
                </div>
                <div className="font-mono text-[#526075] dark:text-[#98A6B8] tabular-nums">
                  Findings delta: {compared[1].findingsCount - compared[0].findingsCount}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        <div className="border border-[#E8E8ED] dark:border-[#2B2B34] rounded-lg overflow-hidden">
          {loading ? (
            <div className="p-4 space-y-3 animate-pulse" aria-busy="true" aria-label="Loading scan history">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 rounded-md bg-[#F8F8FA] dark:bg-[#19191F]" />
              ))}
            </div>
          ) : scans.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#526075] dark:text-[#98A6B8]">No scans executed yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F8F8FA] dark:bg-[#19191F] border-b border-[#E8E8ED] dark:border-[#2B2B34] text-xs text-[#526075] dark:text-[#98A6B8]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Compare</th>
                    <th className="py-3 px-4 font-semibold">Repository</th>
                    <th className="py-3 px-4 font-semibold">Type / Branch</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Files</th>
                    <th className="py-3 px-4 font-semibold text-right">Findings</th>
                    <th className="py-3 px-4 font-semibold text-right">Score</th>
                    <th className="py-3 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E8ED] dark:divide-[#2B2B34]">
                  {scans.map((s) => (
                    <tr key={s.id} className="hover:bg-[#F8F8FA]/60 dark:hover:bg-[#19191F]/60 transition-colors">
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          aria-label={`Compare scan ${s.id}`}
                          checked={compareIds.includes(s.id)}
                          onChange={() => toggleCompare(s.id)}
                          className="h-4 w-4 rounded border-[#E8E8ED] accent-[#165B43]"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <Link
                          to={`/app/repositories/${s.repositoryId}`}
                          className="font-semibold hover:text-[#165B43] dark:hover:text-[#34D399]"
                        >
                          {s.repositoryName}
                        </Link>
                        <div className="text-xs text-[#526075] dark:text-[#98A6B8] font-mono tabular-nums">
                          {new Date(s.createdAt).toLocaleString()}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs">{s.scanType} · {s.branch}</td>
                      <td className="py-3 px-4 text-xs">
                        <Link
                          to={`/app/scanner?scanId=${s.id}&repoId=${s.repositoryId}`}
                          className={`capitalize font-medium hover:underline ${
                            s.status === 'failed'
                              ? 'text-red-600 dark:text-red-400'
                              : s.status === 'completed'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-[#165B43] dark:text-[#34D399]'
                          }`}
                        >
                          {s.status}
                        </Link>
                        {s.errorMessage ? (
                          <div className="text-[11px] text-red-600 dark:text-red-400 max-w-xs truncate" title={s.errorMessage}>
                            {s.errorMessage}
                          </div>
                        ) : null}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{s.filesAnalyzed}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{s.findingsCount}</td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                        {s.healthScore !== null ? `${s.healthScore}/100` : '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          disabled={rescanningId === s.id || s.status === 'queued' || s.status === 'running'}
                          onClick={() => handleRescan(s)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#165B43] dark:text-[#34D399] hover:underline disabled:opacity-50 whitespace-nowrap"
                        >
                          <RefreshCw className="h-3 w-3" aria-hidden="true" />
                          <span>Rescan</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
