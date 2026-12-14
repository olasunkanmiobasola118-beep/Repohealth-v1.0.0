import { useEffect, useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../context/AuthContext';

interface ArchitectureData {
  repositories: Array<{ id: number; fullName: string }>;
  selectedRepo: { id: number; fullName: string } | null;
  architecture: {
    nodes: Array<{
      id: string;
      label: string;
      directory: string;
      language: string;
      linesOfCode: number;
      isEntryPoint: boolean;
      inDegree: number;
      outDegree: number;
    }>;
    edges: Array<{ source: string; target: string }>;
    circularDependencies: string[][];
    entryPoints: string[];
    directories: Array<{ name: string; fileCount: number }>;
  } | null;
}

export function ArchitecturePage() {
  const { apiFetch } = useAuth();
  const [data, setData] = useState<ArchitectureData | null>(null);
  const [repoId, setRepoId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const qs = repoId ? `?repositoryId=${repoId}` : '';
    apiFetch<ArchitectureData>(`/api/architecture${qs}`)
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load architecture graph.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [apiFetch, repoId]);

  const effectiveRepoId = repoId || (data?.selectedRepo ? String(data.selectedRepo.id) : '');

  const arch = data?.architecture;
  const nodes = arch?.nodes.slice(0, 16) || [];
  const edges = arch?.edges || [];

  // Deterministic radial layout for interactive SVG module dependency graph
  const cx = 360;
  const cy = 210;
  const rx = 250;
  const ry = 145;
  const coords = new Map<string, { x: number; y: number }>();
  nodes.forEach((n, idx) => {
    const angle = (idx / Math.max(1, nodes.length)) * Math.PI * 2 - Math.PI / 2;
    coords.set(n.id, {
      x: cx + Math.cos(angle) * rx,
      y: cy + Math.sin(angle) * ry,
    });
  });

  const cycleNodes = new Set((arch?.circularDependencies || []).flat());

  return (
    <AppShell title="Architecture Explorer">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-[#526075] dark:text-[#98A6B8]">
            Static import graph, entry points, and circular dependency cycles extracted from source modules.
          </p>
          <select
            aria-label="Select repository for architecture view"
            value={effectiveRepoId}
            onChange={(e) => {
              setError(null);
              setRepoId(e.target.value);
            }}
            className="px-3 py-2 rounded-md border border-[#E8E8ED] dark:border-[#2B2B34] bg-white dark:bg-[#101014] text-sm focus:outline-none focus:border-[#1E7A5A]"
          >
            {(data?.repositories || []).map((r) => (
              <option key={r.id} value={r.id}>{r.fullName}</option>
            ))}
          </select>
        </div>

        {error ? (
          <div role="alert" className="p-3 rounded-md border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        ) : null}

        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-pulse" aria-busy="true" aria-label="Loading module graph">
            <div className="lg:col-span-2 h-[400px] rounded-lg border border-[#E8E8ED] dark:border-[#2B2B34] bg-[#F8F8FA] dark:bg-[#19191F]" />
            <div className="space-y-4">
              <div className="h-28 rounded-lg border border-[#E8E8ED] dark:border-[#2B2B34] bg-[#F8F8FA] dark:bg-[#19191F]" />
              <div className="h-28 rounded-lg border border-[#E8E8ED] dark:border-[#2B2B34] bg-[#F8F8FA] dark:bg-[#19191F]" />
            </div>
          </div>
        ) : !arch ? (
          <div className="p-10 rounded-lg border border-[#E8E8ED] dark:border-[#2B2B34] text-center text-sm text-[#526075] dark:text-[#98A6B8]">
            No completed architecture scan for this repository yet.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 border border-[#E8E8ED] dark:border-[#2B2B34] rounded-lg p-4 bg-[#F8F8FA] dark:bg-[#19191F]">
                <div className="text-xs font-semibold mb-3">Module Import Graph</div>
                {nodes.length === 0 ? (
                  <div className="h-[360px] flex items-center justify-center bg-white dark:bg-[#101014] rounded border border-[#E8E8ED] dark:border-[#2B2B34] text-xs text-[#526075] dark:text-[#98A6B8]">
                    No code modules found in the scanned snapshot to build an import graph.
                  </div>
                ) : (
                  <svg viewBox="0 0 720 420" className="w-full h-[360px] bg-white dark:bg-[#101014] rounded border border-[#E8E8ED] dark:border-[#2B2B34]">
                    {edges.map((e, idx) => {
                      const from = coords.get(e.source);
                      const to = coords.get(e.target);
                      if (!from || !to) return null;
                      const isCyclic = cycleNodes.has(e.source) && cycleNodes.has(e.target);
                      return (
                        <line
                          key={idx}
                          x1={from.x}
                          y1={from.y}
                          x2={to.x}
                          y2={to.y}
                          stroke={isCyclic ? '#DC2626' : '#1E7A5A'}
                          strokeOpacity={isCyclic ? 0.85 : 0.4}
                          strokeWidth={isCyclic ? 2 : 1.2}
                        />
                      );
                    })}
                    {nodes.map((n) => {
                      const pos = coords.get(n.id);
                      if (!pos) return null;
                      const isCyclic = cycleNodes.has(n.id);
                      return (
                        <g key={n.id} transform={`translate(${pos.x},${pos.y})`}>
                          <circle
                            r={n.isEntryPoint ? 11 : 8}
                            fill={isCyclic ? '#DC2626' : n.isEntryPoint ? '#1E7A5A' : '#4B5563'}
                          />
                          <text
                            y={20}
                            textAnchor="middle"
                            className="fill-[#0B1320] dark:fill-[#F4F4F6] text-[10px] font-mono"
                          >
                            {n.label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                )}
              </div>

              <div className="space-y-4">
                <div className="p-4 rounded-lg border border-[#E8E8ED] dark:border-[#2B2B34]">
                  <div className="text-xs font-semibold mb-2">Entry Points</div>
                  {arch.entryPoints.length === 0 ? (
                    <div className="text-xs text-[#526075] dark:text-[#98A6B8]">None detected</div>
                  ) : (
                    <ul className="space-y-1 font-mono text-xs">
                      {arch.entryPoints.map((ep) => (
                        <li key={ep}>{ep}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="p-4 rounded-lg border border-[#E8E8ED] dark:border-[#2B2B34]">
                  <div className="text-xs font-semibold mb-2">Circular Dependencies ({arch.circularDependencies.length})</div>
                  {arch.circularDependencies.length === 0 ? (
                    <div className="text-xs text-emerald-700 dark:text-emerald-400">No circular import cycles detected.</div>
                  ) : (
                    <ul className="space-y-2 font-mono text-xs text-red-600 dark:text-red-400">
                      {arch.circularDependencies.map((c, idx) => (
                        <li key={idx}>{c.join(' -> ')}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="p-4 rounded-lg border border-[#E8E8ED] dark:border-[#2B2B34]">
                  <div className="text-xs font-semibold mb-2">Directory Structure</div>
                  <div className="space-y-1.5 text-xs">
                    {arch.directories.slice(0, 8).map((d) => (
                      <div key={d.name} className="flex justify-between font-mono">
                        <span className="truncate">{d.name}</span>
                        <span className="tabular-nums text-[#526075] dark:text-[#98A6B8]">{d.fileCount} files</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
