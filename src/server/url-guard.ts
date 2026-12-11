import dns from 'node:dns/promises';
import net from 'node:net';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
  'instance-data',
]);

export function isPrivateOrReservedIp(ip: string): boolean {
  const trimmed = ip.trim().toLowerCase();
  if (!trimmed) return true;

  // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1 or ::ffff:7f00:1
  if (trimmed.startsWith('::ffff:')) {
    const mapped = trimmed.slice('::ffff:'.length);
    if (net.isIPv4(mapped)) {
      return isPrivateOrReservedIp(mapped);
    }
    return true;
  }

  if (net.isIPv4(trimmed)) {
    const parts = trimmed.split('.').map(Number);
    if (parts.length !== 4 || parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8 ("this network")
    if (a === 10) return true; // 10.0.0.0/8 (RFC1918)
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
    if (a === 127) return true; // 127.0.0.0/8 (loopback)
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local & cloud metadata)
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC1918)
    if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC1918)
    if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
    if (a === 192 && b === 0 && parts[2] === 2) return true; // TEST-NET-1
    if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 (benchmark)
    if (a >= 224) return true; // Multicast & reserved
    return false;
  }

  if (net.isIPv6(trimmed)) {
    const bare = trimmed.split('%')[0];
    if (bare === '::' || bare === '::1') return true;
    if (bare.startsWith('fc') || bare.startsWith('fd')) return true; // ULA fc00::/7
    if (/^fe[89ab]/.test(bare)) return true; // Link-local fe80::/10
    if (bare.startsWith('ff')) return true; // Multicast
    return false;
  }

  return true;
}

export function validateExternalHttpsUrl(rawUrl: string): URL {
  const input = rawUrl.trim();
  if (!input || input.length > 512) {
    throw new Error('Provider base URL must be a valid HTTPS URL (1–512 characters).');
  }

  let parsed: URL;
  try {
    parsed = new URL(input);
  } catch {
    throw new Error('Provider base URL is not a valid URL.');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('Provider base URL must use HTTPS.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Provider base URL must not contain embedded credentials.');
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    !hostname ||
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.arpa')
  ) {
    throw new Error('Provider base URL cannot point to localhost or internal network hosts.');
  }

  if (net.isIP(hostname) && isPrivateOrReservedIp(hostname)) {
    throw new Error('Provider base URL cannot target private, loopback, or metadata IP addresses.');
  }

  return parsed;
}

export async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  const parsed = validateExternalHttpsUrl(rawUrl);
  const hostname = parsed.hostname.replace(/^\[|\]$/g, '');

  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error('Provider base URL resolves to a restricted IP address.');
    }
    return parsed;
  }

  let records: Array<{ address: string; family: number }>;
  try {
    records = await dns.lookup(hostname, { all: true });
  } catch {
    throw new Error(`Could not resolve hostname "${hostname}".`);
  }

  if (!records || records.length === 0) {
    throw new Error(`Hostname "${hostname}" returned no DNS addresses.`);
  }

  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new Error('Provider base URL resolves to a restricted internal IP address.');
    }
  }

  return parsed;
}

export function isSafeRepoRelativePath(filePath: string): boolean {
  if (!filePath || filePath.length > 400) return false;
  if (filePath.startsWith('/') || filePath.startsWith('\\') || filePath.includes('\\')) return false;
  if (filePath.includes('\0')) return false;
  const segments = filePath.split('/');
  return segments.every((seg) => seg.length > 0 && seg !== '.' && seg !== '..');
}

export function isValidBranchName(branch: string): boolean {
  if (!branch || branch.length > 120) return false;
  if (branch.includes('..') || branch.startsWith('/') || branch.endsWith('/')) return false;
  return /^[A-Za-z0-9._\/\-]+$/.test(branch);
}
