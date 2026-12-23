'use server';

import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { action, str, UserError } from '@/lib/action';
import { db, t } from '@/lib/db';
import { audit } from '@/lib/audit';
import {
  createSession,
  destroySession,
  getSession,
  rateLimited,
  verifyPassword,
} from '@/lib/auth';

export const login = action(async (fd) => {
  const email = str(fd, 'email').toLowerCase();
  const password = String(fd.get('password') ?? '');

  const user = db().select().from(t.users).where(eq(t.users.email, email)).get();
  const ok = await rateLimited(`login|${email}`, async () => !!user && !user.disabledAt && (await verifyPassword(user.passwordHash, password)));
  if (!user || !ok) {
    audit('LOGIN_FAILED', { userId: user?.id, details: { email } });
    throw new UserError('E-Mail oder Passwort ist falsch.');
  }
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
