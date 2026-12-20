/* Demo-Daten für die lokale Entwicklung: npm run db:seed */
import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import { hash } from '@node-rs/argon2';
import { db, t } from '../src/lib/db';
import { encrypt } from '../src/lib/crypto';
import { ALGORITHM_VERSION, draw } from '../src/lib/draw/algorithm';
import { forbiddenPairs } from '../src/lib/events';
import { copyParticipants } from '../src/lib/participants';

try {
  process.loadEnvFile('.env'); // env() liest erst beim ersten db()-Aufruf
} catch {}

const email = process.env.SEED_ADMIN_EMAIL?.toLowerCase();
const password = process.env.SEED_ADMIN_PASSWORD;
if (!email || !password || password.length < 10) {
  console.error('SEED_ADMIN_EMAIL und SEED_ADMIN_PASSWORD (mind. 10 Zeichen) in .env setzen.');
  process.exit(1);
}
const d = db();
if (d.select().from(t.users).limit(1).get()) {
  console.error('Die Datenbank enthält schon Admins – Seed abgebrochen.');
  process.exit(1);
}

const pw = await hash(password);
const ev25 = d.transaction((tx) => {
  const admin = tx.insert(t.users).values({ name: 'Admin', email, passwordHash: pw, canAudit: true }).returning().get();
  tx.insert(t.users).values({ name: 'Helfer', email: 'helfer@example.com', passwordHash: pw, canAudit: false }).run();
  const ev = tx.insert(t.events).values({ name: 'Wichteln 2025', year: 2025, budgetCents: 2500, status: 'notified', createdBy: admin.id }).returning().get();
  const people: [string, string | null][] = [
    ['Anna Becker', 'A'], ['Ben Becker', 'A'], ['Clara Schmidt', 'B'], ['David Schmidt', 'B'],
    ['Emil Wagner', null], ['Frieda Koch', null], ['Greta Wolf', null], ['Hans Richter', null],
  ];
  people.forEach(([name, household], i) => {
    const person = tx
      .insert(t.people)
      .values({ name, email: `${name.split(' ')[0].toLowerCase()}@example.com`, phone: `+491710000${String(i + 100)}` })
      .returning()
      .get();
    tx.insert(t.participants).values({ eventId: ev.id, personId: person.id, household, wishlist: 'Bücher, Tee, gute Socken' }).run();
  });
  return ev;
});

const parts = d.select().from(t.participants).where(eq(t.participants.eventId, ev25.id)).all();
const seed = crypto.randomBytes(16).toString('hex');
const res = draw({ ids: parts.map((p) => p.id), forbidden: forbiddenPairs(ev25.id), history: [], noTwoCycles: false, singleCycle: false, seed });
if (!res.ok) throw new Error(res.error);

d.transaction((tx) => {
  const dr = tx.insert(t.draws).values({ eventId: ev25.id, algorithmVersion: ALGORITHM_VERSION, phase: res.phase }).returning().get();
  tx.update(t.draws).set({ seedEnc: encrypt(seed, `seed:${dr.id}`) }).where(eq(t.draws.id, dr.id)).run();
  for (const [g, r] of res.pairs) {
    tx.insert(t.assignments).values({ drawId: dr.id, giverParticipantId: g, receiverEnc: encrypt(String(r), `${dr.id}:${g}`) }).run();
    tx.insert(t.notifications).values({ drawId: dr.id, participantId: g, channel: 'email', status: 'sent', attempts: 1, updatedAt: new Date() }).run();
  }
  const ev26 = tx.insert(t.events).values({ name: 'Wichteln 2026', year: 2026, budgetCents: 3000, previousEventId: ev25.id }).returning().get();
  copyParticipants(tx, ev25.id, ev26.id);
});

console.log(`Seed fertig. Login: ${email} (Audit-Recht) oder helfer@example.com – Passwort aus SEED_ADMIN_PASSWORD.`);
