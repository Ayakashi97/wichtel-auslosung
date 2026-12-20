import crypto from 'node:crypto';
import { db, t } from './db';

const g = globalThis as unknown as { __wichtelSetupCode?: string };

export const hasUsers = () => !!db().select({ id: t.users.id }).from(t.users).limit(1).get();

/** Ohne Admin wird ein Einmal-Code ins Add-on-Log geschrieben. Wer ihn sieht, hat Zugriff auf Home Assistant. */
export function ensureSetupCode(): string | null {
  if (hasUsers()) {
    g.__wichtelSetupCode = undefined;
    return null;
  }
  if (!g.__wichtelSetupCode) {
    g.__wichtelSetupCode = crypto.randomInt(0, 1e8).toString().padStart(8, '0');
    console.log('');
    console.log('==============================================');
    console.log(`  Wichtel-Auslosung – Setup-Code: ${g.__wichtelSetupCode}`);
    console.log('  Öffne die Weboberfläche und lege den ersten Admin an.');
    console.log('==============================================');
    console.log('');
  }
  return g.__wichtelSetupCode;
}

export const clearSetupCode = () => {
  g.__wichtelSetupCode = undefined;
};
