'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { action, str, UserError } from '@/lib/action';
import { db, t } from '@/lib/db';
import { audit } from '@/lib/audit';
import { createSession, hashPassword, PASSWORD_MIN, rateLimited } from '@/lib/auth';
import { safeEqual } from '@/lib/crypto';
import { clearSetupCode, ensureSetupCode, hasUsers } from '@/lib/setup';

export const setup = action(async (fd) => {
  const code = ensureSetupCode();
  if (!code) throw new UserError('Die Einrichtung ist bereits abgeschlossen.');
  if (!(await rateLimited('setup', () => safeEqual(str(fd, 'code'), code)))) throw new UserError('Setup-Code ist falsch. Er steht im Add-on-Log.');
  const data = z
    .object({
      name: z.string().min(1, 'Name fehlt.'),
      email: z.email('Ungültige E-Mail.'),
      password: z.string().min(PASSWORD_MIN, `Passwort braucht mindestens ${PASSWORD_MIN} Zeichen.`),
    })
    .parse({ name: str(fd, 'name'), email: str(fd, 'email').toLowerCase(), password: String(fd.get('password') ?? '') });
  const passwordHash = await hashPassword(data.password);
  const user = db().transaction((tx) => {
    if (hasUsers()) throw new UserError('Die Einrichtung ist bereits abgeschlossen.');
    return tx.insert(t.users).values({ name: data.name, email: data.email, passwordHash, canAudit: true }).returning().get();
  });
  clearSetupCode();
  audit('SETUP_COMPLETED', { userId: user.id });
  await createSession(user.id);
  redirect('/');
});
