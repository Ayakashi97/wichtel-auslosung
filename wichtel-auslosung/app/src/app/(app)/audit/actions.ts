'use server';

import { revalidatePath } from 'next/cache';
import { eq } from 'drizzle-orm';
import { action, str, UserError } from '@/lib/action';
import { db, t } from '@/lib/db';
import { audit } from '@/lib/audit';
import { env } from '@/lib/env';
import { rateLimited, requirePermission, requireUser, verifyPassword } from '@/lib/auth';

/** Audit-Modus nur mit erneuter Passworteingabe, zeitlich begrenzt, an die Session gebunden. */
export const enableAudit = action(async (fd) => {
  const s = await requirePermission('audit.enable');
  const eventId = Number(fd.get('eventId')) || null;
  const row = db().select({ passwordHash: t.users.passwordHash }).from(t.users).where(eq(t.users.id, s.user.id)).get();
  if (!row || !(await rateLimited(`pw|${s.user.id}`, () => verifyPassword(row.passwordHash, String(fd.get('password') ?? ''))))) {
    audit('AUDIT_MODE_DENIED', { userId: s.user.id, eventId });
    throw new UserError('Passwort ist falsch.');
  }
  const minutes = env().audit_mode_minutes;
  db()
    .update(t.sessions)
    .set({ auditUntil: new Date(Date.now() + minutes * 60_000) })
    .where(eq(t.sessions.id, s.sessionId))
    .run();
  audit('AUDIT_MODE_ENABLED', { userId: s.user.id, eventId, details: { minutes, reason: str(fd, 'reason') || undefined } });
  revalidatePath('/', 'layout');
  return { ok: 'Audit-Modus aktiv.' };
});

export async function disableAudit() {
  const s = await requireUser();
  db().update(t.sessions).set({ auditUntil: null }).where(eq(t.sessions.id, s.sessionId)).run();
  audit('AUDIT_MODE_DISABLED', { userId: s.user.id });
  revalidatePath('/', 'layout');
}
