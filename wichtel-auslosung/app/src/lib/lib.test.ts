import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { decrypt, encrypt } from './crypto';
import { can } from './rbac';
import { loadEnv } from './env';
import { escapeHtml, renderHtml, renderText } from './notify/template';
import { parseParticipants } from './import';
import { normalizePhone } from './phone';
import { parseMoney } from './action';

const key = crypto.randomBytes(32);

describe('crypto', () => {
  it('ver- und entschlüsselt mit AAD', () => {
    const blob = encrypt('42', '7:3', key);
    expect(blob.startsWith('v1:')).toBe(true); // Klartext-Check entfällt: base64 kann zufällig "42" enthalten
    expect(decrypt(blob, '7:3', key)).toBe('42');
  });
  it('erkennt Manipulation, falsche AAD und falschen Schlüssel', () => {
    const blob = encrypt('42', '7:3', key);
    const [v, iv, tag, ct] = blob.split(':');
    const flipped = Buffer.from(ct, 'base64');
    flipped[0] ^= 1;
    expect(() => decrypt([v, iv, tag, flipped.toString('base64')].join(':'), '7:3', key)).toThrow();
    expect(() => decrypt(blob, '7:4', key)).toThrow();
    expect(() => decrypt(blob, '7:3', crypto.randomBytes(32))).toThrow();
  });
});

describe('rbac', () => {
  const base = { canAudit: false, disabledAt: null, auditUntil: null };
  const future = new Date(Date.now() + 60_000);
  it('erlaubt Einsicht nur mit Audit-Recht UND aktivem Audit-Modus', () => {
    expect(can(base, 'event.manage')).toBe(true);
    expect(can(base, 'audit.enable')).toBe(false);
    expect(can({ ...base, auditUntil: future }, 'assignment.reveal')).toBe(false);
    expect(can({ ...base, canAudit: true }, 'assignment.reveal')).toBe(false);
    expect(can({ ...base, canAudit: true, auditUntil: new Date(Date.now() - 1) }, 'assignment.reveal')).toBe(false);
    expect(can({ ...base, canAudit: true, auditUntil: future }, 'assignment.reveal')).toBe(true);
  });
  it('sperrt deaktivierte Admins komplett', () => {
    expect(can({ canAudit: true, disabledAt: new Date(), auditUntil: future }, 'event.manage')).toBe(false);
  });
});

describe('env', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wichtel-'));
  it('liest Add-on-Optionen, ENV hat Vorrang, leere Werte gelten als nicht gesetzt', () => {
    const file = path.join(dir, 'options.json');
    fs.writeFileSync(file, JSON.stringify({ audit_mode_minutes: 5, smtp_host: 'mail.local', smtp_secure: true, public_url: '' }));
    const e = loadEnv({ AUDIT_MODE_MINUTES: '7' }, file);
    expect(e.audit_mode_minutes).toBe(7);
    expect(e.smtp_host).toBe('mail.local');
    expect(e.smtp_secure).toBe(true);
    expect(e.public_url).toBeUndefined();
    expect(e.database_path).toBe('/data/wichteln.db');
  });
  it('funktioniert ohne options.json und meldet ungültige Werte', () => {
    expect(loadEnv({}, path.join(dir, 'fehlt.json')).smtp_port).toBe(587);
    expect(() => loadEnv({ PUBLIC_URL: 'javascript:alert(1)' }, path.join(dir, 'fehlt.json'))).toThrow(/public_url/);
  });
});

describe('template', () => {
  const vars = { name: '<b>Anna</b>', event: 'Wichteln', budget: '25,00 €', link: 'https://x.test/r/abc' };
  it('ersetzt Platzhalter, kennt aber keinen Empfänger-Platzhalter', () => {
    expect(renderText('Hi {{name}} {{ link }} {{receiver}}', vars)).toBe('Hi <b>Anna</b> https://x.test/r/abc {{receiver}}');
  });
  it('escaped HTML in E-Mails und verlinkt den Link', () => {
    const html = renderHtml('Hallo {{name}}\n{{link}}', vars);
    expect(html).toContain('&lt;b&gt;Anna&lt;/b&gt;');
    expect(html).toContain('<a href="https://x.test/r/abc"');
    expect(escapeHtml(`"'&`)).toBe('&quot;&#39;&amp;');
  });
});

describe('import', () => {
  it('liest CSV mit Semikolon, normalisiert Telefon und meldet Zeilenfehler', () => {
    const { rows, errors } = parseParticipants(
      'name;email;handy;haushalt;budget\nAnna;ANNA@example.com;0171 1234567;A;20,50\nBen;;;B;\nCarl;kaputt;;;\nAnna2;anna@example.com;;;',
    );
    expect(rows[0]).toMatchObject({ name: 'Anna', email: 'anna@example.com', phone: '+491711234567', household: 'A', budgetCents: 2050 });
    expect(errors).toEqual([
      expect.stringContaining('Zeile 3: E-Mail oder Handynummer'),
      expect.stringContaining('Zeile 4: Ungültige E-Mail'),
      expect.stringContaining('Zeile 5: anna@example.com ist doppelt'),
    ]);
  });
  it('liest JSON', () => {
    const { rows } = parseParticipants('[{"name":"Dora","phone":"+43 660 1234567"}]');
    expect(rows[0].phone).toBe('+436601234567');
  });
});

describe('helpers', () => {
  it('normalisiert Telefonnummern und Beträge', () => {
    expect(normalizePhone('abc')).toMatchObject({ ok: false });
    expect(normalizePhone('')).toEqual({ ok: true, value: null });
    expect(parseMoney('25,5 €')).toBe(2550);
    expect(parseMoney('')).toBeNull();
    expect(() => parseMoney('-3')).toThrow();
  });
});
