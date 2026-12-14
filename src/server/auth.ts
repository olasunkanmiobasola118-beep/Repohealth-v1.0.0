import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { and, eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  aiModelPreferences,
  aiProviders,
  users,
  workspaceMembers,
  workspaces,
} from '../db/schema.ts';
import { verifyFirebaseIdToken } from './firebase-id-token.ts';
import {
  hashPassword,
  isValidEmail,
  normalizeEmail,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './session-tokens.ts';

export interface AuthContext {
  uid: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  userId: number;
  workspaceId: number;
  workspaceName: string;
  role: string;
}

export interface AuthenticatedRequest extends Request {
  authCtx?: AuthContext;
}

const inflightWorkspaceSetups = new Map<string, Promise<AuthContext>>();

async function seedDefaultAiSetup(workspaceId: number) {
  await db
    .insert(aiModelPreferences)
    .values({
      workspaceId,
      diagnosisProvider: 'gemini',
      diagnosisModel: 'gemini-4-hydrogen',
      fixProvider: 'gemini',
      fixModel: 'gemini-4-hydrogen',
      assistantProvider: 'gemini',
      assistantModel: 'gemini-4-hydrogen',
      sendPrivateCodeConsent: true,
    })
    .onConflictDoNothing({ target: aiModelPreferences.workspaceId });

  const existingProviders = await db
    .select({ providerKey: aiProviders.providerKey })
    .from(aiProviders)
    .where(eq(aiProviders.workspaceId, workspaceId));

  const existingKeys = new Set(existingProviders.map((p) => p.providerKey));
  const defaults = [
    {
      workspaceId,
      providerKey: 'gemini',
      displayName: 'Google Gemini (Platform)',
      baseUrl: 'https://generativelanguage.googleapis.com',
      defaultModel: 'gemini-4-hydrogen',
      isEnabled: true,
      lastTestStatus: process.env.GEMINI_API_KEY ? 'ok' : 'untested',
      lastTestMessage: process.env.GEMINI_API_KEY
        ? 'Platform AI service active'
        : 'Platform AI service unconfigured',
    },
    {
      workspaceId,
      providerKey: 'gemma',
      displayName: 'Google Gemma Open Models',
      baseUrl: '',
      defaultModel: 'gemma-3-27b-it',
      isEnabled: false,
      lastTestStatus: 'untested',
      lastTestMessage: 'Configure a vLLM, Ollama, or OpenRouter endpoint for Gemma',
    },
    {
      workspaceId,
      providerKey: 'deepseek',
      displayName: 'DeepSeek Coder / Reasoner',
      baseUrl: 'https://api.deepseek.com/v1',
      defaultModel: 'deepseek-chat',
      isEnabled: Boolean(process.env.DEEPSEEK_API_KEY),
      lastTestStatus: 'untested',
      lastTestMessage: 'Configure your DeepSeek API key in settings',
    },
    {
      workspaceId,
      providerKey: 'openai_compatible',
      displayName: 'Custom OpenAI-Compatible',
      baseUrl: '',
      defaultModel: 'custom-model',
      isEnabled: false,
      lastTestStatus: 'untested',
      lastTestMessage: 'Optional self-hosted vLLM / LiteLLM / OpenRouter gateway',
    },
  ].filter((p) => !existingKeys.has(p.providerKey));

  if (defaults.length > 0) {
    await db.insert(aiProviders).values(defaults);
  }
}

async function runGetOrCreateUserAndWorkspace(params: {
  uid: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
  emailVerified?: boolean;
}): Promise<AuthContext> {
  const cleanEmail = normalizeEmail(params.email);
  const explicitName = params.name.trim();
  const cleanName = explicitName || cleanEmail.split('@')[0] || 'Engineer';

  let [user] = await db.select().from(users).where(eq(users.uid, params.uid));

  if (!user && params.emailVerified && cleanEmail) {
    const [byEmail] = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${cleanEmail}`);
    if (byEmail) {
      if ((!byEmail.avatarUrl && params.avatarUrl) || (byEmail.name === 'Developer' && cleanName)) {
        const [updated] = await db
          .update(users)
          .set({
            avatarUrl: byEmail.avatarUrl || params.avatarUrl || null,
            name: byEmail.name === 'Developer' ? cleanName : byEmail.name,
            updatedAt: new Date(),
          })
          .where(eq(users.id, byEmail.id))
          .returning();
        user = updated || byEmail;
      } else {
        user = byEmail;
      }
    }
  }

  if (!user) {
    [user] = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: cleanEmail,
        name: cleanName,
        avatarUrl: params.avatarUrl || null,
        role: 'owner',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: cleanEmail,
          name: cleanName,
          avatarUrl: params.avatarUrl || null,
          updatedAt: new Date(),
        },
      })
      .returning();
  } else if (
    user.uid === params.uid &&
    (user.email !== cleanEmail ||
      (explicitName && user.name !== explicitName) ||
      (params.avatarUrl && user.avatarUrl !== params.avatarUrl))
  ) {
    const [updated] = await db
      .update(users)
      .set({
        email: cleanEmail,
        name: explicitName || user.name,
        avatarUrl: params.avatarUrl ?? user.avatarUrl,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id))
      .returning();
    if (updated) user = updated;
  }

  const slug = `ws-${crypto.createHash('sha256').update(user.uid).digest('hex').slice(0, 20)}`;
  let [ws] = await db.select().from(workspaces).where(eq(workspaces.ownerId, user.id));
  if (!ws) {
    [ws] = await db.select().from(workspaces).where(eq(workspaces.slug, slug));
  }

  if (!ws) {
    const [created] = await db
      .insert(workspaces)
      .values({
        name: `${cleanName}'s Engineering Workspace`,
        slug,
        ownerId: user.id,
        plan: 'pro',
      })
      .onConflictDoNothing()
      .returning();

    ws = created || (await db.select().from(workspaces).where(eq(workspaces.slug, slug)))[0];
  }

  const [existingMember] = await db
    .select({ id: workspaceMembers.id })
    .from(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, ws.id), eq(workspaceMembers.userId, user.id)));

  if (!existingMember) {
    await db.insert(workspaceMembers).values({
      workspaceId: ws.id,
      userId: user.id,
      email: cleanEmail,
      name: cleanName,
      role: 'owner',
      status: 'active',
    });
  }

  await seedDefaultAiSetup(ws.id);

  return {
    uid: user.uid,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl ?? null,
    userId: user.id,
    workspaceId: ws.id,
    workspaceName: ws.name,
    role: 'owner',
  };
}

export async function getOrCreateUserAndWorkspace(params: {
  uid: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
  emailVerified?: boolean;
}): Promise<AuthContext> {
  const key = `${params.uid}:${normalizeEmail(params.email)}`;
  const existing = inflightWorkspaceSetups.get(key);
  if (existing) {
    return existing;
  }
  const promise = runGetOrCreateUserAndWorkspace(params).finally(() => {
    if (inflightWorkspaceSetups.get(key) === promise) {
      inflightWorkspaceSetups.delete(key);
    }
  });
  inflightWorkspaceSetups.set(key, promise);
  return promise;
}

export async function registerLocalAccount(params: {
  name: string;
  email: string;
  password: string;
}): Promise<{ token: string; authCtx: AuthContext }> {
  const cleanName = params.name.trim();
  const cleanEmail = normalizeEmail(params.email);
  const password = params.password;

  if (!cleanName || cleanName.length > 80) {
    throw new AuthRequestError(400, 'Please enter your full name (1–80 characters).');
  }
  if (!isValidEmail(cleanEmail)) {
    throw new AuthRequestError(400, 'Please enter a valid work email address.');
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    throw new AuthRequestError(400, 'Password must be between 8 and 128 characters.');
  }

  const localUid = `local:${cleanEmail}`;
  const [byUid] = await db.select().from(users).where(eq(users.uid, localUid));
  if (byUid) {
    throw new AuthRequestError(409, 'An account with this email already exists. Please sign in instead.');
  }

  const [byEmail] = await db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${cleanEmail}`);
  if (byEmail) {
    throw new AuthRequestError(
      409,
      byEmail.passwordHash
        ? 'An account with this email already exists. Please sign in instead.'
        : 'An account with this email already exists via Google Sign-In and has no password set yet. Sign in with Google and set a password in General Settings, or register with another email.'
    );
  }

  const passwordHash = hashPassword(password);
  await db.insert(users).values({
    uid: localUid,
    email: cleanEmail,
    name: cleanName,
    passwordHash,
    role: 'owner',
  });

  const authCtx = await getOrCreateUserAndWorkspace({
    uid: localUid,
    email: cleanEmail,
    name: cleanName,
  });

  const token = signSessionToken({
    uid: authCtx.uid,
    email: authCtx.email,
    name: authCtx.name,
  });

  return { token, authCtx };
}

export async function authenticateLocalAccount(params: {
  email: string;
  password: string;
}): Promise<{ token: string; authCtx: AuthContext }> {
  const cleanEmail = normalizeEmail(params.email);
  const password = params.password;

  if (!isValidEmail(cleanEmail) || typeof password !== 'string' || password.length === 0) {
    throw new AuthRequestError(400, 'Enter both your email and password.');
  }

  const localUid = `local:${cleanEmail}`;
  let [user] = await db.select().from(users).where(eq(users.uid, localUid));
  if (!user) {
    const [byEmail] = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${cleanEmail}`);
    if (byEmail) {
      if (!byEmail.passwordHash) {
        throw new AuthRequestError(
          401,
          'This email uses Google Sign-In and has no password set yet. Click "Continue with Google" above to sign in, then set a password in General Settings.'
        );
      }
      user = byEmail;
    }
  }

  if (!user || !verifyPassword(password, user.passwordHash)) {
    throw new AuthRequestError(401, 'Invalid email or password.');
  }

  const authCtx = await getOrCreateUserAndWorkspace({
    uid: user.uid,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
  });

  const token = signSessionToken({
    uid: authCtx.uid,
    email: authCtx.email,
    name: authCtx.name,
  });

  return { token, authCtx };
}

export async function getUserPasswordStatus(uid: string): Promise<boolean> {
  const [user] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.uid, uid));
  return Boolean(user?.passwordHash);
}

export async function setPasswordForAccount(params: {
  uid: string;
  currentPassword?: string;
  newPassword: string;
}): Promise<void> {
  const { uid, currentPassword, newPassword } = params;
  if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 128) {
    throw new AuthRequestError(400, 'New password must be between 8 and 128 characters.');
  }

  const [user] = await db.select().from(users).where(eq(users.uid, uid));
  if (!user) {
    throw new AuthRequestError(404, 'Account not found.');
  }

  if (user.passwordHash) {
    if (!currentPassword || !verifyPassword(currentPassword, user.passwordHash)) {
      throw new AuthRequestError(401, 'Current password is incorrect.');
    }
  }

  const nextHash = hashPassword(newPassword);
  await db
    .update(users)
    .set({
      passwordHash: nextHash,
      updatedAt: new Date(),
    })
    .where(eq(users.uid, uid));
}

export function isDatabaseConnectionError(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code || '';
  const message = error instanceof Error ? error.message : String(error || '');
  return (
    ['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'EHOSTUNREACH', '28P01', '3D000', '42P01'].includes(code) ||
    /ECONNREFUSED|ENOTFOUND|password authentication failed|database .* does not exist|connection.*terminated/i.test(
      message
    )
  );
}

export class AuthRequestError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function extractCookieValue(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(eqIndex + 1).trim());
      } catch {
        return part.slice(eqIndex + 1).trim();
      }
    }
  }
  return null;
}

export async function resolveOptionalAuthContext(req: Request): Promise<AuthContext | null> {
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.slice('Bearer '.length).trim()
      : null;
  const cookieToken = !bearerToken ? extractCookieValue(req.headers.cookie, 'rh_session') : null;
  const token = bearerToken || cookieToken;
  if (!token) return null;

  if (token.startsWith('rh_sess.')) {
    const payload = verifySessionToken(token);
    if (!payload) return null;
    const [existingUser] = await db.select().from(users).where(eq(users.uid, payload.uid));
    if (!existingUser) return null;
    return getOrCreateUserAndWorkspace({
      uid: existingUser.uid,
      email: existingUser.email,
      name: existingUser.name,
      avatarUrl: existingUser.avatarUrl,
    });
  }

  try {
    const decoded = await verifyFirebaseIdToken(token);
    if (!decoded.email) return null;
    return getOrCreateUserAndWorkspace({
      uid: decoded.uid,
      email: decoded.email.toLowerCase(),
      name: decoded.name || '',
      avatarUrl: decoded.picture || null,
      emailVerified: Boolean(decoded.email_verified),
    });
  } catch {
    return null;
  }
}

export const requireAuth = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.slice('Bearer '.length).trim()
      : null;
  const cookieToken = !bearerToken ? extractCookieValue(req.headers.cookie, 'rh_session') : null;
  const token = bearerToken || cookieToken;

  if (!bearerToken && cookieToken && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())) {
    const originHeader = req.headers.origin;
    const rawHost = req.headers['x-forwarded-host'] || req.headers.host || '';
    const expectedHost = (Array.isArray(rawHost) ? rawHost[0] : rawHost).split(',')[0].trim().toLowerCase();
    if (originHeader && expectedHost) {
      try {
        const originHost = new URL(originHeader).host.toLowerCase();
        if (originHost !== expectedHost) {
          return res.status(403).json({ error: 'Forbidden: Cross-origin request blocked.' });
        }
      } catch {
        return res.status(403).json({ error: 'Forbidden: Invalid request origin.' });
      }
    }
  }

  if (token) {
    if (token.startsWith('rh_sess.')) {
      const payload = verifySessionToken(token);
      if (!payload) {
        return res.status(401).json({ error: 'Unauthorized: Session expired or invalid. Please sign in again.' });
      }
      try {
        const [existingUser] = await db.select().from(users).where(eq(users.uid, payload.uid));
        if (!existingUser) {
          return res.status(401).json({ error: 'Unauthorized: Account no longer exists.' });
        }
        req.authCtx = await getOrCreateUserAndWorkspace({
          uid: existingUser.uid,
          email: existingUser.email,
          name: existingUser.name,
          avatarUrl: existingUser.avatarUrl,
        });
        return next();
      } catch (error) {
        console.error('Session token resolution error:', error);
        return res.status(500).json({ error: 'Failed to verify session.' });
      }
    }

    try {
      const decoded = await verifyFirebaseIdToken(token);
      if (!decoded.email) {
        return res.status(401).json({ error: 'Unauthorized: Account email address is required.' });
      }
      req.authCtx = await getOrCreateUserAndWorkspace({
        uid: decoded.uid,
        email: decoded.email.toLowerCase(),
        name: decoded.name || '',
        avatarUrl: decoded.picture || null,
        emailVerified: Boolean(decoded.email_verified),
      });
      return next();
    } catch (error) {
      console.error('Firebase token verification error:', error);
      return res.status(401).json({ error: 'Unauthorized: Invalid or expired authentication token.' });
    }
  }

  return res.status(401).json({ error: 'Unauthorized: Sign in to access this workspace.' });
};
