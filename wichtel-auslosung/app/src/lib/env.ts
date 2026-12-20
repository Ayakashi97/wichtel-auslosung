import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { z } from 'zod';

const blank = (v: unknown) => (v === '' || v === null ? undefined : v);
const optStr = z.preprocess(blank, z.string().optional());
const bool = z.preprocess((v) => v === true || v === 'true' || v === '1', z.boolean());

const schema = z.object({
  database_path: z.preprocess(blank, z.string().default('/data/wichteln.db')),
  public_url: z.preprocess(blank, z.url({ protocol: /^https?$/ }).optional()),
  audit_mode_minutes: z.preprocess(blank, z.coerce.number().int().min(1).max(120).default(10)),
  encryption_key: optStr,
  smtp_host: optStr,
  smtp_port: z.preprocess(blank, z.coerce.number().int().min(1).max(65535).default(587)),
  smtp_secure: bool,
  smtp_user: optStr,
  smtp_password: optStr,
  smtp_from: optStr,
  whatsapp_token: optStr,
  whatsapp_phone_number_id: optStr,
  whatsapp_template_name: optStr,
  whatsapp_wish_template_name: optStr,
  whatsapp_template_lang: z.preprocess(blank, z.string().default('de')),
  whatsapp_api_version: z.preprocess(blank, z.string().default('v21.0')),
});

export type Env = z.infer<typeof schema> & { key: Buffer };

/** Home Assistant legt die Add-on-Optionen in /data/options.json ab; Prozess-ENV (z. B. .env) hat Vorrang. */
export function loadEnv(
  processEnv: Record<string, string | undefined> = process.env,
  optionsFile = processEnv.HA_OPTIONS_FILE ?? '/data/options.json',
): z.infer<typeof schema> {
  let options: Record<string, unknown> = {};
  try {
    options = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ optionsFile, 'utf8'));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw new Error(`Add-on-Optionen (${optionsFile}) nicht lesbar: ${(e as Error).message}`);
    }
  }
  const merged: Record<string, unknown> = {};
  for (const key of Object.keys(schema.shape)) {
    merged[key] = processEnv[key.toUpperCase()] ?? options[key];
  }
  const parsed = schema.safeParse(merged);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Ungültige Konfiguration: ${issues}`);
  }
  return parsed.data;
}

function resolveKey(configured: string | undefined, databasePath: string): Buffer {
  if (configured) {
    const key = Buffer.from(configured, 'base64');
    if (key.length !== 32) throw new Error('encryption_key muss 32 Byte base64 sein (openssl rand -base64 32).');
    return key;
  }
  const file = path.join(path.dirname(path.resolve(databasePath)), 'encryption.key');
  try {
    const key = Buffer.from(fs.readFileSync(/*turbopackIgnore: true*/ file, 'utf8').trim(), 'base64');
    if (key.length !== 32) throw new Error(`${file} enthält keinen gültigen 32-Byte-Schlüssel.`);
    return key;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
  }
  fs.mkdirSync(/*turbopackIgnore: true*/ path.dirname(file), { recursive: true });
  const key = crypto.randomBytes(32);
  // 'wx' schlägt fehl, falls parallel schon ein Key geschrieben wurde: dann den lesen
  try {
    fs.writeFileSync(/*turbopackIgnore: true*/ file, key.toString('base64'), { mode: 0o600, flag: 'wx' });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'EEXIST') return resolveKey(undefined, databasePath);
    throw new Error(`Schlüsseldatei ${file} nicht schreibbar: ${(e as Error).message}`);
  }
  console.log(`[wichteln] Neuer Verschlüsselungsschlüssel erzeugt: ${file}`);
  return key;
}

let cached: Env | undefined;

export function env(): Env {
  if (!cached) {
    const data = loadEnv();
    cached = { ...data, key: resolveKey(data.encryption_key, data.database_path) };
  }
  return cached;
}
