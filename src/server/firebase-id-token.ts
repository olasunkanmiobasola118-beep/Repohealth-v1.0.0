import crypto from 'node:crypto';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

const SECURE_TOKEN_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

export interface DecodedFirebaseIdToken {
  uid: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
  iat: number;
  exp: number;
  aud: string;
  iss: string;
  sub: string;
  auth_time?: number;
}

interface CertCache {
  certs: Record<string, string>;
  expiresAt: number;
  fetchedAt: number;
}

let certCache: CertCache | null = null;
let inflightCertFetch: Promise<Record<string, string>> | null = null;

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 3600;
  const match = cacheControl.match(/max-age=(\d+)/i);
  if (!match) return 3600;
  const seconds = Number(match[1]);
  return Number.isFinite(seconds) && seconds > 60 ? seconds : 3600;
}

async function fetchGooglePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && certCache && now < certCache.expiresAt) {
    return certCache.certs;
  }
  if (inflightCertFetch) {
    return inflightCertFetch;
  }

  inflightCertFetch = (async () => {
    const res = await fetch(SECURE_TOKEN_CERTS_URL);
    if (!res.ok) {
      throw new Error(`Failed to fetch Firebase public certificates (${res.status})`);
    }
    const certs = (await res.json()) as Record<string, string>;
    const maxAgeSec = parseMaxAgeSeconds(res.headers.get('cache-control'));
    certCache = {
      certs,
      fetchedAt: Date.now(),
      expiresAt: Date.now() + maxAgeSec * 1000,
    };
    return certs;
  })().finally(() => {
    inflightCertFetch = null;
  });

  return inflightCertFetch;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const json = Buffer.from(segment, 'base64url').toString('utf8');
  return JSON.parse(json) as T;
}

export async function verifyFirebaseIdToken(idToken: string): Promise<DecodedFirebaseIdToken> {
  if (!idToken || typeof idToken !== 'string') {
    throw new Error('Missing Firebase ID token.');
  }
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Firebase ID token.');
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  if (!headerB64 || !payloadB64 || !signatureB64) {
    throw new Error('Malformed Firebase ID token segments.');
  }

  const header = decodeBase64UrlJson<{ alg?: string; kid?: string; typ?: string }>(headerB64);
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Invalid Firebase ID token algorithm or key identifier.');
  }

  let certs = await fetchGooglePublicCerts(false);
  let certPem = certs[header.kid];
  if (!certPem && (!certCache || Date.now() - certCache.fetchedAt > 10_000)) {
    certs = await fetchGooglePublicCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) {
    throw new Error('Firebase ID token signing key is unknown or expired.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const signature = Buffer.from(signatureB64, 'base64url');
  const isValidSignature = verifier.verify(certPem, signature);
  if (!isValidSignature) {
    throw new Error('Invalid Firebase ID token signature.');
  }

  const payload = decodeBase64UrlJson<DecodedFirebaseIdToken>(payloadB64);
  const nowSeconds = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${firebaseConfig.projectId}`;

  if (payload.aud !== firebaseConfig.projectId) {
    throw new Error('Firebase ID token audience mismatch.');
  }
  if (payload.iss !== expectedIssuer) {
    throw new Error('Firebase ID token issuer mismatch.');
  }
  if (typeof payload.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 128) {
    throw new Error('Firebase ID token subject (uid) is invalid.');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSeconds) {
    throw new Error('Firebase ID token has expired.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSeconds + 300) {
    throw new Error('Firebase ID token issued-at time is invalid.');
  }
  if (typeof payload.auth_time === 'number' && payload.auth_time > nowSeconds + 300) {
    throw new Error('Firebase ID token auth_time is invalid.');
  }

  return {
    ...payload,
    uid: payload.sub,
    email_verified: Boolean(payload.email_verified),
  };
}
