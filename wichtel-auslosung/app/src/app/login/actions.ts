'use server';

import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { eq } from 'drizzle-orm';
import { action, str, UserError } from '@/lib/action';
import { db, t } from '@/lib/db';
import { audit } from '@/lib/audit';
import {
  clearLoginFailures,
  createSession,
  destroySession,
  getSession,
  loginBlocked,
  recordLoginFailure,
  verifyPassword,
} from '@/lib/auth';

export const login = action(async (fd) => {
  const email = str(fd, 'email').toLowerCase();
  const password = String(fd.get('password') ?? '');
  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0].trim() ?? 'lokal';
  const key = `${email}|${ip}`;
  if (loginBlocked(key)) throw new UserError('Zu viele Versuche. Bitte in 15 Minuten erneut versuchen.');

  const user = db().select().from(t.users).where(eq(t.users.email, email)).get();
  const ok = user && !user.disabledAt && (await verifyPassword(user.passwordHash, password));
  if (!ok) {
    recordLoginFailure(key);
    audit('LOGIN_FAILED', { userId: user?.id, details: { email } });
    throw new UserError('E-Mail oder Passwort ist falsch.');
  }
  clearLoginFailures(key);
  await createSession(user.id);
  audit('LOGIN_SUCCESS', { userId: user.id });
  redirect('/');
});

export async function logout() {
  const s = await getSession();
  if (s) audit('LOGOUT', { userId: s.user.id });
  await destroySession();
  redirect('/login');
}
