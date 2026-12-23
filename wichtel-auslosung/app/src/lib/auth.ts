import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { eq, lt } from 'drizzle-orm';
import { hash, verify } from '@node-rs/argon2';
import { db, t } from './db';
import { newToken, sha256 } from './crypto';
import { can, type Action } from './rbac';
import { ForbiddenError, UserError } from './action';

const COOKIE = 'wichtel_session';
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;

export const hashPassword = (pw: string) => hash(pw); // @node-rs/argon2: Argon2id als Standard
export const verifyPassword = (hashValue: string, pw: string) => verify(hashValue, pw).catch(() => false);

export const PASSWORD_MIN = 10;

/** Secure nur über HTTPS – sonst funktioniert der Login über http://homeassistant.local:3000 nicht. */
async function isHttps() {
  const h = await headers();
  return (h.get('x-forwarded-proto') ?? '').split(',')[0].trim() === 'https';
}

export async function createSession(userId: number) {
  const token = newToken();
  const expiresAt = new Date(Date.now() + SESSION_MS);
  const d = db();
  d.delete(t.sessions).where(lt(t.sessions.expiresAt, new Date())).run();
  d.insert(t.sessions).values({ id: sha256(token), userId, expiresAt }).run();
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: await isHttps(),
    path: '/',
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) db().delete(t.sessions).where(eq(t.sessions.id, sha256(token))).run();
  jar.delete(COOKIE);
}

export const getSession = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const row = db()
    .select({ session: t.sessions, user: t.users })
    .from(t.sessions)
    .innerJoin(t.users, eq(t.users.id, t.sessions.userId))
    .where(eq(t.sessions.id, sha256(token)))
    .get();
  if (!row || row.session.expiresAt < new Date() || row.user.disabledAt) return null;
  const { passwordHash: _omit, ...user } = row.user;
  return {
    sessionId: row.session.id,
    user,
    actor: { canAudit: user.canAudit, disabledAt: user.disabledAt, auditUntil: row.session.auditUntil },
  };
});

export type Session = NonNullable<Awaited<ReturnType<typeof getSession>>>;

export async function requireUser(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect('/login');
  return s;
}

/** Muss in jeder Server Action / Page aufgerufen werden – nie nur im UI prüfen. */
export async function requirePermission(action: Action): Promise<Session> {
  const s = await requireUser();
  if (!can(s.actor, action)) throw new ForbiddenError('Keine Berechtigung für diese Aktion.');
  return s;
}

// shortcut: Rate-Limit nur im Speicher eines Prozesses – reicht für ein Add-on mit einer Instanz.
const attempts = new Map<string, { count: number; until: number }>();
const WINDOW_MS = 15 * 60 * 1000;

/**
 * Prüft ein Passwort/einen Code mit Sperre: 5 Fehlversuche pro Schlüssel in 15 Minuten.
 * Bewusst nicht pro IP – X-Forwarded-For kann der Client frei setzen und damit die Sperre umgehen.
 */
export async function rateLimited(key: string, check: () => boolean | Promise<boolean>): Promise<boolean> {
  const now = Date.now();
  for (const [k, a] of attempts) if (a.until <= now) attempts.delete(k);
  const a = attempts.get(key) ?? { count: 0, until: now + WINDOW_MS };
  if (a.count >= 5) throw new UserError('Zu viele Versuche. Bitte in 15 Minuten erneut versuchen.');
  // vor der Prüfung zählen, damit parallele Anfragen nicht alle durchrutschen
  a.count++;
  attempts.set(key, a);
  const ok = await check();
  if (ok) attempts.delete(key);
  return ok;
}
