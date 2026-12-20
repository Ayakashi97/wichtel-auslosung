import crypto from 'node:crypto';
import { env } from './env';

/** AES-256-GCM. AAD bindet den Chiffretext an seine Zeile (z. B. drawId:giverId), damit Werte nicht vertauscht werden können. */
export function encrypt(plain: string, aad: string, key: Buffer = env().key): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(aad));
  const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64'), cipher.getAuthTag().toString('base64'), ct.toString('base64')].join(':');
}

export function decrypt(blob: string, aad: string, key: Buffer = env().key): string {
  const [version, iv, tag, ct] = blob.split(':');
  if (version !== 'v1' || !iv || !tag || ct === undefined) throw new Error('Unbekanntes Chiffretext-Format');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'));
  decipher.setAAD(Buffer.from(aad));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(ct, 'base64')), decipher.final()]).toString('utf8');
}

export const newToken = () => crypto.randomBytes(32).toString('base64url');

export const sha256 = (value: string) => crypto.createHash('sha256').update(value).digest('hex');

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}
