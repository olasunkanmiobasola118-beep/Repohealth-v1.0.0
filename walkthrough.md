# Security Summary

**Reviewed Files**: 14
**Issues Resolved**: 8

### Issues Resolved

| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Hardcoded Session Fallback Key | `src/server/session-tokens.ts` | 16–26 | Session token signing fell back to a static hardcoded string in source code when environment secrets were unset, allowing anyone reading the code to forge valid `rh_sess.` tokens. | Critical | Fixed | Removed the static fallback string, derived a domain-separated HMAC key when configured secrets exist, and generated a random 32-byte runtime fallback (`crypto.randomBytes(32)`) when unset. |
| Hardcoded Encryption Fallback Key | `src/server/crypto.ts` | 5–17 | AES-256-GCM encryption for stored GitHub and AI provider tokens used a static fallback string when environment secrets were unset. | Critical | Fixed | Replaced the static fallback string with domain-separated key derivation and a random 32-byte runtime fallback, and expanded secret redaction patterns (`AIza...`, `sk_test_...`, `sk-ant-...`, `sk-proj-...`). |
| Server-Side Request Forgery (SSRF) | `src/server/routes.ts`, `src/server/ai/providers.ts`, `src/server/url-guard.ts` | 883–896 (`routes.ts`), 208–238 (`providers.ts`) | Custom OpenAI-compatible AI provider `baseUrl` values were stored and fetched without validating protocol, hostnames, resolved IPs, or HTTP redirects, exposing internal/loopback services and cloud metadata endpoints (`169.254.169.254`). | High | Fixed | Enforced strict HTTPS-only URL validation at save time (`validateExternalHttpsUrl`) and DNS-rebinding + redirect checks at fetch time (`assertSafeExternalUrl` and `redirect: 'manual'`), blocking loopback, private, link-local, `.internal`, and metadata targets. |
| Auth Brute-Force Rate Limiting | `src/server/routes.ts` | 119–180 | Email login, registration, and password-setting routes shared only the general 240 requests/minute IP limit, permitting rapid password-guessing bursts. | High | Fixed | Added `authRateLimit` enforcing a 15-minute sliding window (max 10 attempts per IP/email pair and 25 per IP) on `/api/auth/register`, `/api/auth/login`, and `/api/auth/set-password`, plus bounded map pruning for expired entries. |
| Browser Session Token Storage | `src/context/AuthContext.tsx` | 143–158 | Custom session bearer tokens were stored in `window.localStorage`, leaving them readable by any script executing in the browser origin. | Medium | Fixed | Switched session token state strictly to in-memory React state/refs and explicitly cleared any legacy `repohealth-session-token` entry from `localStorage` on load. |
| Missing Admin Role Checks & Ownership Escalation | `src/server/routes.ts` | 66–74, 1730–1785 | Privileged workspace mutations (GitHub token replacement/disconnect, repository deletion, AI provider configuration, PR patch creation, team invites, role changes, workspace rename) checked authentication only without checking workspace role, and allowed assigning the `owner` role via `/api/team/:id/role`. | High | Fixed | Added `requireAdminRole` (`owner` or `admin` required) across privileged mutation endpoints and restricted `/api/team/:id/role` updates to `admin`, `engineer`, or `viewer`. |
| Unvalidated Paths, Branches, Providers & Child Queries | `src/server/routes.ts`, `src/server/url-guard.ts` | 57–59, 608–616, 1440–1447 | Scan branches, patch file paths, provider keys, scan types, report types, and some child table queries accepted unchecked strings or omitted explicit `workspaceId` filters on secondary lookups. | Medium | Fixed | Added allowlist checks for provider keys, scan types, and report types; enforced `isValidBranchName` and `isSafeRepoRelativePath`; and added explicit `workspaceId` filters to all child lookups and updates. |
| Missing HTTP Security Headers | `server.ts` | 14–22 | Express advertised `X-Powered-By` and omitted baseline defensive browser headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`). | Low | Fixed | Disabled `x-powered-by` and added `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, and `X-DNS-Prefetch-Control: off`. |
| Production Secret Persistence & Dependency Advisories | `.env.example`, `package.json` | 1–16 (`.env.example`) | Running without `ENCRYPTION_SECRET` and `SESSION_SECRET` configured causes runtime-generated keys to reset across server restarts; `bun audit` also reports transitive advisories in `@grpc/grpc-js` (via Firebase SDKs) and dev-only `esbuild` (via Vite/Drizzle/tsx). | Low | Needs Follow-Up | Documented `ENCRYPTION_SECRET` and `SESSION_SECRET` in `.env.example` for deployment secret configuration; dev-only `esbuild` is not exposed in production builds and Firebase SDK transitive upgrades can be applied during scheduled dependency maintenance. |

### Safeguards Verified

| Area | File | How It's Protected |
|---|---|---|
| SQL Injection Prevention | `src/server/routes.ts`, `src/server/auth.ts` | All PostgreSQL reads and writes use Drizzle ORM parameterized query builders (`eq`, `and`) with integer ID parsing (`parsePositiveInt`), preventing raw SQL string interpolation. |
| API Keys & Secrets | `src/server/routes.ts`, `src/server/crypto.ts` | GitHub PATs and third-party AI keys are encrypted server-side with AES-256-GCM before storage; `/api/ai/settings` returns only `hasApiKey` booleans, and `GEMINI_API_KEY` stays strictly server-side. |
| Password Storage | `src/server/session-tokens.ts` | Passwords are hashed with `crypto.scryptSync` using per-user 16-byte random salts and verified with `crypto.timingSafeEqual`. |
| Firebase Firestore Isolation | `firestore.rules` | Default deny-all rule blocks unlisted collections; user metric writes require verified auth (`email_verified == true`), strict field allowlists, and owner/admin isolation. |
| Cross-Site Scripting (XSS) | `src/` | React JSX escapes rendered values by default across components, with zero `dangerouslySetInnerHTML`, `innerHTML`, or `eval` sinks in runtime UI code. |

---

## PoC Verification

### 1. Forged Session Token Using Static Fallback Secret

#### Summary
| Field | Value |
|---|---|
| Issue Type | Broken Authentication / Predictable Token Signing Key |
| Impact | Critical |
| Affected File | `src/server/session-tokens.ts:16-26` |
| Test Scenario | `GET /api/dashboard` with `Authorization: Bearer rh_sess.<forged_payload>.<hmac_with_old_static_key>` |

#### How It Was Fixed
Removed the hardcoded fallback signing string `'repo-health-session-signing-key-v1'` and replaced it with a domain-separated HMAC key or a cryptographically random 32-byte key generated at runtime.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Forged `rh_sess.` bearer token signed with the legacy fallback key arrives at `requireAuth` (`src/server/auth.ts:349-353`). | Token enters verification |
| 2 | `verifySessionToken()` (`src/server/session-tokens.ts:79-95`) computes the expected HMAC signature using `getSigningKey()` (which never returns a static string) and compares via `crypto.timingSafeEqual`. | Signature mismatch rejected |
| 3 | `verifySessionToken()` returns `null`, and `requireAuth` responds with HTTP `401 Unauthorized`. | **Handled Safely** |

#### Conclusion
**Fix Verified** — Verified in both `src/server/session-tokens.test.ts` and a live `GET /api/dashboard` request returning `401`.

---

### 2. SSRF via Custom AI Provider Base URL (`169.254.169.254` & Loopback)

#### Summary
| Field | Value |
|---|---|
| Issue Type | Server-Side Request Forgery (SSRF) |
| Impact | High |
| Affected File | `src/server/routes.ts:883-896`, `src/server/ai/providers.ts:208-238`, `src/server/url-guard.ts:57-125` |
| Test Scenario | `PUT /api/ai/providers/openai_compatible` with `baseUrl: "http://169.254.169.254/latest/meta-data/"` and `"https://127.0.0.1:8080/v1"` |

#### How It Was Fixed
Added `validateExternalHttpsUrl` on provider configuration updates and `assertSafeExternalUrl` (with DNS resolution IP checks and `redirect: 'manual'`) before outbound AI fetch requests.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Authenticated request sends `PUT /api/ai/providers/openai_compatible` with metadata or loopback URL to `src/server/routes.ts:860`. | Input enters route handler |
| 2 | `requireAdminRole` verifies role, then `validateExternalHttpsUrl(trimmedUrl)` (`src/server/url-guard.ts:57-94`) rejects non-HTTPS protocols, internal hostnames, and private/loopback/metadata IP ranges. | Validation throws error |
| 3 | Route catches validation error and returns HTTP `400` without storing the URL; outbound calls in `providers.ts:208` also re-check resolved DNS records and block `3xx` redirects. | **Handled Safely** |

#### Conclusion
**Fix Verified** — Verified via `src/server/url-guard.test.ts` and live requests returning HTTP `400` (`Provider base URL must use HTTPS.` / `Provider base URL cannot target private, loopback, or metadata IP addresses.`).

---

### 3. Auth Brute-Force Rate Limiting on Login & Registration

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Brute-Force Protection on Authentication |
| Impact | High |
| Affected File | `src/server/routes.ts:119-180` |
| Test Scenario | 12 consecutive `POST /api/auth/login` attempts targeting the same email from one IP |

#### How It Was Fixed
Introduced `authRateLimit` tracking a 15-minute sliding window with a limit of 10 attempts per IP + email pair and 25 attempts per IP across `/api/auth/login`, `/api/auth/register`, and `/api/auth/set-password`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Requests 1–10 hit `POST /api/auth/login` (`src/server/routes.ts:180`) and pass `authRateLimit`. | Normal validation runs |
| 2 | Request 11 enters `authRateLimit` (`src/server/routes.ts:124`) where `consumeBucket(authHits, pairKey, 10, 15 * 60_000)` returns `false`. | Limit threshold enforced |
| 3 | Middleware short-circuits with HTTP `429 Too Many Requests` before reaching password hashing (`scrypt`) or database lookups. | **Handled Safely** |

#### Conclusion
**Fix Verified** — Confirmed via live Express router test: attempts 1–10 processed normally (`400` on missing password), and attempts 11–12 returned `429`.

---

### 4. Path Traversal & Invalid Branch Inputs on Scans, Reports, and PR Patches

#### Summary
| Field | Value |
|---|---|
| Issue Type | Path Traversal / Unvalidated Repository Reference |
| Impact | Medium |
| Affected File | `src/server/routes.ts:608-616, 1440-1442, 1605-1608`, `src/server/url-guard.ts:127-139` |
| Test Scenario | `POST /api/scans/start` with `branch: "../evil"` and `POST /api/reports/generate` with `reportType: "../../etc/passwd"` |

#### How It Was Fixed
Enforced `isValidBranchName`, `isSafeRepoRelativePath`, and strict allowlists (`ALLOWED_SCAN_TYPES`, `ALLOWED_REPORT_TYPES`, `ALLOWED_PROVIDER_KEYS`) before database persistence or GitHub API path construction.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Crafted `branch: "../evil"` or `reportType: "../../etc/passwd"` enters `src/server/routes.ts:603` or `1600`. | Input enters handler |
| 2 | `isValidBranchName("../evil")` (`src/server/url-guard.ts:135-139`) detects `..`, and `ALLOWED_REPORT_TYPES.has(...)` rejects unrecognized report types. | Rejected at validation boundary |
| 3 | Route returns HTTP `400` immediately before creating any database record or GitHub API call. | **Handled Safely** |

#### Conclusion
**Fix Verified** — Confirmed via unit tests in `src/server/url-guard.test.ts` and live HTTP tests returning `400`.
