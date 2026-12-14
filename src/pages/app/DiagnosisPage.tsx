import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Sparkles, Stethoscope, Wrench } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { SeverityLabel, StatusLabel } from '../../components/SeverityTag';
import { useAuth } from '../../context/AuthContext';

interface FindingWithMeta {
  id: number;
  repositoryId: number;
  repositoryName: string;
  ruleId: string;
  category: string;
  severity: string;
  confidence: string;
  scannerEngine: string;
  title: string;
  description: string;
  whyItMatters: string;
  filePath: string;
  lineStart: number;
  codeExcerpt: string;
  status: string;
  diagnosis: {
    id: number;
    provider: string;
    model: string;
    rootCause: string;
    explanation: string;
    whyItMatters: string;
    recommendedSolution: string;
    verificationRequirements: string;
    evidenceRefsJson: string[];
    confidenceNote: string;
    createdAt: string;
  } | null;
}

export function DiagnosisPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { apiFetch } = useAuth();
  const [findings, setFindings] = useState<FindingWithMeta[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(
    searchParams.get('findingId') ? Number(searchParams.get('findingId')) : null
  );
  const [loading, setLoading] = useState(true);
  const [diagnosing, setDiagnosing] = useState(false);
  const [proposingFix, setProposingFix] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ findings: FindingWithMeta[] }>('/api/findings');
      setFindings(res.findings);
      setSelectedId((prev) =>
        prev && res.findings.some((f) => f.id === prev) ? prev : (res.findings[0]?.id ?? null)
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load findings.');
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  const findingParam = searchParams.get('findingId');

  useEffect(() => {
    if (findingParam) {
      const parsed = Number(findingParam);
      if (Number.isInteger(parsed) && parsed > 0) {
        setSelectedId(parsed);
      }
    }
  }, [findingParam]);

  useEffect(() => {
    load();
  }, [load]);

  const selected = findings.find((f) => f.id === selectedId) || findings[0] || null;

  const handleRunDiagnosis = async () => {
    if (!selected) return;
    setDiagnosing(true);
    setError(null);
    try {
      const res = await apiFetch<{ diagnosis: FindingWithMeta['diagnosis'] }>('/api/ai/diagnose', {
        method: 'POST',
        body: JSON.stringify({ findingId: selected.id }),
      });
      setFindings((prev) =>
        prev.map((f) =>
          f.id === selected.id
            ? { ...f, status: f.status === 'open' ? 'diagnosed' : f.status, diagnosis: res.diagnosis }
            : f
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI Doctor diagnosis failed.');
    } finally {
      setDiagnosing(false);
    }
  };

  const handleProposeFix = async () => {
    if (!selected) return;
    setProposingFix(true);
    setError(null);
    try {
      const res = await apiFetch<{ fix: { id: number } }>('/api/ai/propose-fix', {
        method: 'POST',
        body: JSON.stringify({ findingId: selected.id }),
      });
      navigate(`/app/fix-center?fixId=${res.fix.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate proposed fix.');
    } finally {
      setProposingFix(false);
    }
  };

  return (
    <AppShell title="AI Doctor · Diagnosis">
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse" aria-busy="true" aria-label="Loading scanner findings">
          <div className="lg:col-span-4 h-72 rounded-lg border border-[#E8E8ED] dark:border-[#2B2B34] bg-[#F8F8FA] dark:bg-[#19191F]" />
          <div className="lg:col-span-8 h-96 rounded-lg border border-[#E8E8ED] dark:border-[#2B2B34] bg-[#F8F8FA] dark:bg-[#19191F]" />
        </div>
      ) : findings.length === 0 ? (
        <div className="p-10 rounded-lg border border-[#E8E8ED] dark:border-[#2B2B34] text-center text-sm text-[#526075] dark:text-[#98A6B8]">
          No findings available yet. Run a repository scan to inspect issues with AI Doctor.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Findings Queue */}
          <div className="lg:col-span-4 border border-[#E8E8ED] dark:border-[#2B2B34] rounded-lg overflow-hidden max-h-[38vh] lg:max-h-[78vh] flex flex-col">
            <div className="px-4 py-3 bg-[#F8F8FA] dark:bg-[#19191F] border-b border-[#E8E8ED] dark:border-[#2B2B34] text-xs font-semibold tabular-nums">
              Scanner Findings ({findings.length})
            </div>
            <div className="overflow-y-auto divide-y divide-[#E8E8ED] dark:divide-[#2B2B34]">
              {findings.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(f.id);
                    setError(null);
                  }}
                  className={`w-full text-left px-4 py-3 transition-colors ${
                    f.id === selectedId
                      ? 'bg-[#1E7A5A]/10 dark:bg-[#1E7A5A]/20 border-l-2 border-l-[#165B43] dark:border-l-[#34D399]'
                      : 'hover:bg-[#F8F8FA] dark:hover:bg-[#19191F]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <SeverityLabel severity={f.severity} />
                    <span className="text-[11px] capitalize text-[#526075] dark:text-[#98A6B8]">{f.category}</span>
                  </div>
                  <div className="mt-1 text-sm font-medium line-clamp-1">{f.title}</div>
                  <div className="mt-0.5 text-xs font-mono text-[#526075] dark:text-[#98A6B8] truncate">
                    {f.repositoryName} · {f.filePath}:{f.lineStart}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Selected Finding & AI Diagnosis */}
          <div className="lg:col-span-8 space-y-6">
            {selected ? (
              <>
                <div className="p-6 rounded-lg border border-[#E8E8ED] dark:border-[#2B2B34] bg-white dark:bg-[#101014] space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#526075] dark:text-[#98A6B8]">
                        <SeverityLabel severity={selected.severity} />
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{selected.confidence} confidence</span>
                        <span aria-hidden="true">·</span>
                        <StatusLabel status={selected.status} />
                      </div>
                      <h2 className="mt-2 font-display text-xl font-bold">{selected.title}</h2>
                      <div className="mt-1 font-mono text-xs text-[#526075] dark:text-[#98A6B8]">
                        {selected.repositoryName} · {selected.filePath}:{selected.lineStart}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={diagnosing}
                        onClick={handleRunDiagnosis}
                        className="glass-btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-lg disabled:opacity-60 text-xs font-semibold whitespace-nowrap"
                      >
                        <Stethoscope className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{diagnosing ? 'Analyzing Evidence...' : selected.diagnosis ? 'Re-run AI Diagnosis' : 'Run AI Diagnosis'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={proposingFix}
                        onClick={handleProposeFix}
                        className="glass-btn-secondary inline-flex items-center gap-2 px-4 py-2 rounded-lg disabled:opacity-60 text-xs font-semibold whitespace-nowrap"
                      >
                        <Wrench className="h-3.5 w-3.5 text-[#165B43] dark:text-[#34D399]" aria-hidden="true" />
                        <span>{proposingFix ? 'Generating Patch...' : 'Propose Fix'}</span>
                      </button>
                    </div>
                  </div>

                  {error ? (
                    <div role="alert" className="p-3 rounded-md border border-red-300 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
                      {error}
                    </div>
                  ) : null}

                  <div>
                    <div className="text-xs font-semibold text-[#526075] dark:text-[#98A6B8] mb-1.5">Code Excerpt</div>
                    <pre className="p-4 rounded-md bg-[#F8F8FA] dark:bg-[#19191F] border border-[#E8E8ED] dark:border-[#2B2B34] font-mono text-xs overflow-x-auto leading-6">
                      {selected.codeExcerpt || 'No excerpt captured.'}
                    </pre>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm pt-2">
                    <div>
                      <div className="text-xs font-semibold text-[#526075] dark:text-[#98A6B8]">Issue Summary</div>
                      <p className="mt-1 text-[#40516A] dark:text-[#98A6B8] leading-relaxed">{selected.description}</p>
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-[#526075] dark:text-[#98A6B8]">Why It Matters</div>
                      <p className="mt-1 text-[#40516A] dark:text-[#98A6B8] leading-relaxed">{selected.whyItMatters}</p>
                    </div>
                  </div>
                </div>

                {/* Structured AI Diagnosis Output */}
                {selected.diagnosis ? (
                  <div className="p-6 rounded-lg border border-[#1E7A5A]/50 bg-[#F8F8FA] dark:bg-[#19191F] space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-display text-base font-semibold">
                        <Sparkles className="h-4 w-4 text-[#165B43] dark:text-[#34D399]" aria-hidden="true" />
                        <span>AI Doctor Diagnosis</span>
                      </div>
                    </div>

                    <div className="space-y-4 text-sm">
                      <div>
                        <h3 className="text-xs font-semibold text-[#526075] dark:text-[#98A6B8]">Root Cause</h3>
                        <p className="mt-1 leading-relaxed">{selected.diagnosis.rootCause}</p>
                      </div>
                      <div>
                        <h3 className="text-xs font-semibold text-[#526075] dark:text-[#98A6B8]">Technical Explanation</h3>
                        <p className="mt-1 text-[#40516A] dark:text-[#98A6B8] leading-relaxed">{selected.diagnosis.explanation}</p>
                      </div>
                      <div>
                        <h3 className="text-xs font-semibold text-[#526075] dark:text-[#98A6B8]">Recommended Solution</h3>
                        <p className="mt-1 text-[#40516A] dark:text-[#98A6B8] leading-relaxed">{selected.diagnosis.recommendedSolution}</p>
                      </div>
                      <div>
                        <h3 className="text-xs font-semibold text-[#526075] dark:text-[#98A6B8]">Verification Requirements</h3>
                        <p className="mt-1 text-[#40516A] dark:text-[#98A6B8] leading-relaxed">{selected.diagnosis.verificationRequirements}</p>
                      </div>
                      {selected.diagnosis.evidenceRefsJson?.length ? (
                        <div>
                          <h3 className="text-xs font-semibold text-[#526075] dark:text-[#98A6B8]">Evidence References</h3>
                          <ul className="mt-1 list-disc list-inside font-mono text-xs text-[#40516A] dark:text-[#98A6B8]">
                            {selected.diagnosis.evidenceRefsJson.map((ref, idx) => (
                              <li key={idx}>{ref}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                      {selected.diagnosis.confidenceNote ? (
                        <div className="text-xs text-[#526075] dark:text-[#98A6B8] pt-2 border-t border-[#E8E8ED] dark:border-[#2B2B34]">
                          Confidence Note: {selected.diagnosis.confidenceNote}
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
        </div>
      )}
    </AppShell>
  );
}
