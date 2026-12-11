import type { FindingSeverity } from '../lib/scoring.ts';

export interface OsvQueryPackage {
  name: string;
  version: string;
  ecosystem: string;
}

export interface OsvVulnerabilitySummary {
  id: string;
  summary: string;
  severity: FindingSeverity;
  fixedVersion?: string;
}

interface OsvRawVuln {
  id: string;
  summary?: string;
  details?: string;
  database_specific?: { severity?: string };
  severity?: Array<{ type?: string; score?: string }>;
  affected?: Array<{
    database_specific?: { severity?: string };
    ecosystem_specific?: { severity?: string };
    ranges?: Array<{ events?: Array<{ fixed?: string }> }>;
  }>;
}

function mapCvssOrSeverity(vuln: OsvRawVuln): FindingSeverity {
  const candidates = [
    vuln.database_specific?.severity,
    vuln.affected?.[0]?.database_specific?.severity,
    vuln.affected?.[0]?.ecosystem_specific?.severity,
  ];
  for (const cand of candidates) {
    const sev = cand?.toUpperCase();
    if (sev === 'CRITICAL') return 'critical';
    if (sev === 'HIGH') return 'high';
    if (sev === 'MODERATE' || sev === 'MEDIUM') return 'medium';
    if (sev === 'LOW') return 'low';
  }
  const numericScore = vuln.severity
    ?.map((s) => Number(s.score))
    .find((n) => Number.isFinite(n) && n >= 0 && n <= 10);
  if (numericScore !== undefined) {
    if (numericScore >= 9.0) return 'critical';
    if (numericScore >= 7.0) return 'high';
    if (numericScore >= 4.0) return 'medium';
    return 'low';
  }
  return 'medium';
}

async function fetchVulnDetail(id: string): Promise<OsvRawVuln | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`https://api.osv.dev/v1/vulns/${encodeURIComponent(id)}`, {
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as OsvRawVuln;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function queryOsvBatch(packages: OsvQueryPackage[]): Promise<{
  results: Record<string, OsvVulnerabilitySummary[]>;
  skippedReason?: string;
}> {
  if (packages.length === 0) {
    return { results: {} };
  }

  const bounded = packages.slice(0, 60);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch('https://api.osv.dev/v1/querybatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        queries: bounded.map((p) => ({
          package: { name: p.name, ecosystem: p.ecosystem },
          version: p.version,
        })),
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        results: {},
        skippedReason: `OSV API returned HTTP ${response.status}; live vulnerability lookup skipped.`,
      };
    }

    const json = (await response.json()) as {
      results: Array<{
        vulns?: OsvRawVuln[];
      }>;
    };

    const uniqueIds = Array.from(
      new Set(
        (json.results || []).flatMap((r) => (r.vulns || []).slice(0, 5).map((v) => v.id))
      )
    ).slice(0, 12);

    const detailsMap = new Map<string, OsvRawVuln>();
    if (uniqueIds.length > 0) {
      const detailResults = await Promise.allSettled(uniqueIds.map((id) => fetchVulnDetail(id)));
      detailResults.forEach((res, idx) => {
        if (res.status === 'fulfilled' && res.value) {
          detailsMap.set(uniqueIds[idx], res.value);
        }
      });
    }

    const output: Record<string, OsvVulnerabilitySummary[]> = {};
    bounded.forEach((pkg, idx) => {
      const vulns = json.results?.[idx]?.vulns || [];
      if (vulns.length > 0) {
        const key = `${pkg.ecosystem}:${pkg.name}@${pkg.version}`;
        output[key] = vulns.slice(0, 5).map((v) => {
          const full = detailsMap.get(v.id) || v;
          const fixed = full.affected
            ?.flatMap((a) => a.ranges || [])
            .flatMap((r) => r.events || [])
            .find((e) => e.fixed)?.fixed;
          return {
            id: v.id,
            summary:
              full.summary ||
              full.details?.slice(0, 220) ||
              `Advisory ${v.id} affects ${pkg.name}@${pkg.version}`,
            severity: mapCvssOrSeverity(full),
            fixedVersion: fixed,
          };
        });
      }
    });

    return { results: output };
  } catch (error) {
    return {
      results: {},
      skippedReason: `OSV vulnerability lookup unreachable (${error instanceof Error ? error.message : 'network error'}).`,
    };
  } finally {
    clearTimeout(timeout);
  }
}
