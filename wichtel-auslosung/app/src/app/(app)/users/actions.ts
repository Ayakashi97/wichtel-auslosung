'use server';

import { revalidatePath } from 'next/cache';
import { and, eq, isNull, ne } from 'drizzle-orm';
import { z } from 'zod';
import { action, int, str, UserError } from '@/lib/action';
import { db, t } from '@/lib/db';
import { audit } from '@/lib/audit';
import { hashPassword, PASSWORD_MIN, rateLimited, requirePermission, verifyPassword } from '@/lib/auth';

const password = z.string().min(PASSWORD_MIN, `Passwort braucht mindestens ${PASSWORD_MIN} Zeichen.`);

export const createUser = action(async (fd) => {
  const s = await requirePermission('user.manage');
  const data = z
    .object({ name: z.string().min(1, 'Name fehlt.'), email: z.email('Ungültige E-Mail.'), password })
    .parse({ name: str(fd, 'name'), email: str(fd, 'email').toLowerCase(), password: String(fd.get('password') ?? '') });
  const canAudit = fd.get('canAudit') === 'on';
  if (canAudit && !s.user.canAudit) throw new UserError('Nur Admins mit Audit-Recht dürfen es vergeben.');
  if (db().select().from(t.users).where(eq(t.users.email, data.email)).get()) throw new UserError('E-Mail ist schon vergeben.');
  const u = db()
    .insert(t.users)
    .values({ name: data.name, email: data.email, passwordHash: await hashPassword(data.password), canAudit })
    .returning()
    .get();
  audit('USER_CREATED', { userId: s.user.id, details: { targetUserId: u.id, canAudit } });
  revalidatePath('/users');
  return { ok: 'Admin angelegt.' };
});

export const updateUser = action(async (fd) => {
  const s = await requirePermission('user.manage');
  const id = int(fd, 'id');
  if (id === s.user.id) throw new UserError('Eigene Rechte kann man nicht selbst ändern.');
  const target = db().select().from(t.users).where(eq(t.users.id, id)).get();
  if (!target) throw new UserError('Admin nicht gefunden.');
  const op = str(fd, 'op');
  if (op === 'toggleAudit') {
    if (!s.user.canAudit) throw new UserError('Nur Admins mit Audit-Recht dürfen es vergeben oder entziehen.');
    db().update(t.users).set({ canAudit: !target.canAudit }).where(eq(t.users.id, id)).run();
    // laufenden Audit-Modus des Ziels sofort beenden
    if (target.canAudit) db().update(t.sessions).set({ auditUntil: null }).where(eq(t.sessions.userId, id)).run();
    audit('USER_UPDATED', { userId: s.user.id, details: { targetUserId: id, canAudit: !target.canAudit } });
  } else if (op === 'toggleDisabled') {
    const disable = !target.disabledAt;
    if (disable) {
      const others = db()
        .select({ id: t.users.id })
        .from(t.users)
        .where(and(isNull(t.users.disabledAt), ne(t.users.id, id)))
        .all();
      if (others.length === 0) throw new UserError('Der letzte aktive Admin kann nicht deaktiviert werden.');
      db().delete(t.sessions).where(eq(t.sessions.userId, id)).run();
    }
    db().update(t.users).set({ disabledAt: disable ? new Date() : null }).where(eq(t.users.id, id)).run();
    audit('USER_UPDATED', { userId: s.user.id, details: { targetUserId: id, disabled: disable } });
  } else if (op === 'setPassword') {
    // sonst käme man über das fremde Konto an das Audit-Recht
    if (target.canAudit && !s.user.canAudit) throw new UserError('Nur Admins mit Audit-Recht dürfen das Passwort eines Audit-Admins setzen.');
    const pw = password.parse(String(fd.get('password') ?? ''));
    db().update(t.users).set({ passwordHash: await hashPassword(pw) }).where(eq(t.users.id, id)).run();
    db().delete(t.sessions).where(eq(t.sessions.userId, id)).run();
    audit('PASSWORD_CHANGED', { userId: s.user.id, details: { targetUserId: id } });
  } else throw new UserError('Unbekannte Aktion.');
  revalidatePath('/users');
});

export const changeOwnPassword = action(async (fd) => {
  const s = await requirePermission('user.manage');
  const row = db().select().from(t.users).where(eq(t.users.id, s.user.id)).get()!;
  if (!(await rateLimited(`pw|${s.user.id}`, () => verifyPassword(row.passwordHash, String(fd.get('current') ?? ''))))) throw new UserError('Aktuelles Passwort ist falsch.');
  const pw = password.parse(String(fd.get('password') ?? ''));
  db().update(t.users).set({ passwordHash: await hashPassword(pw) }).where(eq(t.users.id, s.user.id)).run();
  db().delete(t.sessions).where(and(eq(t.sessions.userId, s.user.id), ne(t.sessions.id, s.sessionId))).run();
  audit('PASSWORD_CHANGED', { userId: s.user.id });
  return { ok: 'Passwort geändert.' };
});
