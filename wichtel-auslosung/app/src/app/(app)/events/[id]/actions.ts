'use server';

import crypto from 'node:crypto';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { and, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { action, int, parseMoney, str, UserError } from '@/lib/action';
import { db, t } from '@/lib/db';
import { audit } from '@/lib/audit';
import { requirePermission } from '@/lib/auth';
import { encrypt } from '@/lib/crypto';
import { activeDraw, assertDraft, buildHistory, previousChain, forbiddenPairs, getEvent, listParticipants, personInput, upsertPerson } from '@/lib/events';
import { copyParticipants } from '@/lib/participants';
import { parseParticipants } from '@/lib/import';
import { ALGORITHM_VERSION, draw, type HistoryWeights } from '@/lib/draw/algorithm';
import { simulate } from '@/lib/draw/simulate';

const pct = z.coerce.number({ error: 'Prozentwerte bitte als Zahl.' }).int().min(1, 'Prozentwerte: 1–100.').max(100, 'Prozentwerte: 1–100.');

function parseWeights(fd: FormData): HistoryWeights {
  const byAge = [1, 2, 3, 4, 5].map((a) => pct.parse(str(fd, `w${a}`))) as HistoryWeights['byAge'];
  return { strictLastYear: fd.get('strictLastYear') === 'on', byAge, perRepeat: pct.parse(str(fd, 'perRepeat')) };
}

const sameText = (a: string, b: string) => a.replace(/\r\n?/g, '\n').trim() === b.replace(/\r\n?/g, '\n').trim();

const done = (eventId: number, ok = 'Gespeichert.') => {
  revalidatePath(`/events/${eventId}`);
  return { ok };
};

export const saveParticipant = action(async (fd) => {
  await requirePermission('event.manage');
  const eventId = int(fd, 'eventId');
  assertDraft(eventId);
  const participantId = Number(fd.get('participantId')) || null;
  const person = personInput.parse({ name: str(fd, 'name'), email: str(fd, 'email'), phone: str(fd, 'phone') });
  const values = {
    budgetCentsOverride: parseMoney(str(fd, 'budget')),
    household: str(fd, 'household') || null,
    notes: str(fd, 'notes').slice(0, 2000),
  };
  const wishlist = str(fd, 'wishlist').slice(0, 2000);
  db().transaction((tx) => {
    if (participantId) {
      const p = tx.select().from(t.participants).where(and(eq(t.participants.id, participantId), eq(t.participants.eventId, eventId))).get();
      if (!p) throw new UserError('Teilnehmer nicht gefunden.');
      // Die Person trägt Wünsche selbst ein: nur anfassen, wenn der Admin das Feld geändert hat – und nie einen neueren Stand überschreiben
      const before = str(fd, 'wishlistBefore');
      const wishesEdited = !sameText(wishlist, before);
      if (wishesEdited && !sameText(p.wishlist, before))
        throw new UserError(`${person.name} hat die Wünsche inzwischen selbst geändert. Bitte die Seite neu laden.`);
      upsertPerson(tx, person, p.personId);
      tx.update(t.participants).set(wishesEdited ? { ...values, wishlist } : values).where(eq(t.participants.id, p.id)).run();
    } else {
      const personId = upsertPerson(tx, person);
      const dup = tx.select().from(t.participants).where(and(eq(t.participants.eventId, eventId), eq(t.participants.personId, personId))).get();
      if (dup) throw new UserError(`${person.name} ist bereits dabei.`);
      tx.insert(t.participants).values({ eventId, personId, ...values, wishlist }).run();
    }
  });
  return done(eventId);
});

export const deleteParticipant = action(async (fd) => {
  await requirePermission('event.manage');
  const eventId = int(fd, 'eventId');
  assertDraft(eventId);
  db().delete(t.participants).where(and(eq(t.participants.id, int(fd, 'participantId')), eq(t.participants.eventId, eventId))).run();
  return done(eventId, 'Entfernt.');
});

export const importParticipants = action(async (fd) => {
  await requirePermission('event.manage');
  const eventId = int(fd, 'eventId');
  assertDraft(eventId);
  const { rows, errors } = parseParticipants(str(fd, 'data'));
  if (fd.get('mode') !== 'commit' || errors.length) return { data: { rows, errors, committed: false } };
  const added = db().transaction((tx) => {
    let n = 0;
    for (const r of rows) {
      const personId = upsertPerson(tx, r);
      const res = tx
        .insert(t.participants)
        .values({ eventId, personId, household: r.household, budgetCentsOverride: r.budgetCents, wishlist: r.wishlist, notes: r.notes })
        .onConflictDoNothing()
        .run();
      n += res.changes;
    }
    return n;
  });
  revalidatePath(`/events/${eventId}`);
  return { ok: `${added} übernommen, ${rows.length - added} waren schon dabei.`, data: { rows, errors, committed: true } };
});

export const copyFromEvent = action(async (fd) => {
  await requirePermission('event.manage');
  const eventId = int(fd, 'eventId');
  assertDraft(eventId);
  const from = int(fd, 'fromEventId');
  getEvent(from);
  const n = db().transaction((tx) => copyParticipants(tx, from, eventId));
  return done(eventId, `${n} Personen übernommen.`);
});

export const updateEvent = action(async (fd) => {
  await requirePermission('event.manage');
  const eventId = int(fd, 'eventId');
  assertDraft(eventId);
  const data = z
    .object({
      name: z.string().min(1, 'Name fehlt.').max(100),
      year: z.coerce.number().int().min(2000).max(2100),
      historyYears: z.coerce.number().int().min(0).max(99),
    })
    .parse({ name: str(fd, 'name'), year: str(fd, 'year'), historyYears: str(fd, 'historyYears') });
  const previousEventId = Number(fd.get('previousEventId')) || null;
  if (previousEventId) {
    const prev = getEvent(previousEventId);
    // Kette darf nicht auf das Event selbst zurückführen
    if (previousEventId === eventId || previousChain(prev, 1000).some((e) => e.id === eventId))
      throw new UserError('Dieses Vorjahres-Event würde einen Kreis in der Historie erzeugen.');
  }
  db()
    .update(t.events)
    .set({
      ...data,
      previousEventId,
      budgetCents: parseMoney(str(fd, 'budget')) ?? 0,
      historyWeights: parseWeights(fd),
      noTwoCycles: fd.get('noTwoCycles') === 'on',
      singleCycle: fd.get('singleCycle') === 'on',
    })
    .where(eq(t.events.id, eventId))
    .run();
  return done(eventId);
});

export const addExclusion = action(async (fd) => {
  await requirePermission('event.manage');
  const eventId = int(fd, 'eventId');
  assertDraft(eventId);
  const [a, b] = [int(fd, 'a'), int(fd, 'b')].sort((x, y) => x - y);
  if (a === b) throw new UserError('Bitte zwei verschiedene Personen wählen.');
  const ok = db()
    .select({ id: t.participants.id })
    .from(t.participants)
    .where(and(eq(t.participants.eventId, eventId), inArray(t.participants.id, [a, b])))
    .all();
  if (ok.length !== 2) throw new UserError('Teilnehmer nicht gefunden.');
  db().insert(t.exclusions).values({ eventId, aParticipantId: a, bParticipantId: b }).onConflictDoNothing().run();
  return done(eventId);
});

export const deleteExclusion = action(async (fd) => {
  await requirePermission('event.manage');
  const eventId = int(fd, 'eventId');
  assertDraft(eventId);
  db().delete(t.exclusions).where(and(eq(t.exclusions.id, int(fd, 'exclusionId')), eq(t.exclusions.eventId, eventId))).run();
  return done(eventId);
});

/** Losen und atomar speichern. Es werden nur Anzahl und Phase angezeigt – nie Namen. */
export const runDraw = action(async (fd) => {
  const s = await requirePermission('event.manage');
  const eventId = int(fd, 'eventId');
  const ev = getEvent(eventId);
  const replacing = ev.status !== 'draft';
  if (replacing && str(fd, 'confirm') !== 'NEU') throw new UserError('Zum Neu-Auslosen bitte NEU eingeben.');

  const parts = listParticipants(eventId);
  const seed = crypto.randomBytes(16).toString('hex');
  const history = buildHistory(ev);
  const res = draw({
    ids: parts.map((x) => x.p.id),
    names: Object.fromEntries(parts.map((x) => [x.p.id, x.person.name])),
    forbidden: forbiddenPairs(eventId),
    history,
    noTwoCycles: ev.noTwoCycles,
    singleCycle: ev.singleCycle,
    weights: ev.historyWeights,
    seed,
  });
  if (!res.ok) throw new UserError(res.error);
  const lastYear = history.filter((h) => h.age === 1).length;
  // Bijektion prüfen, bevor verschlüsselt wird (die DB kann es wegen Verschlüsselung nicht)
  const receivers = new Set(res.pairs.map(([, r]) => r));
  if (receivers.size !== parts.length || res.pairs.some(([g, r]) => g === r)) throw new Error('Interner Fehler: ungültige Zuordnung');

  const drawId = db().transaction((tx) => {
    tx.update(t.draws).set({ active: false }).where(eq(t.draws.eventId, eventId)).run();
    const d = tx
      .insert(t.draws)
      .values({ eventId, algorithmVersion: ALGORITHM_VERSION, phase: res.phase, repeatCount: res.repeatCount, historyPairs: history.length, createdBy: s.user.id })
      .returning()
      .get();
    tx.update(t.draws).set({ seedEnc: encrypt(seed, `seed:${d.id}`) }).where(eq(t.draws.id, d.id)).run();
    for (const [g, r] of res.pairs)
      tx.insert(t.assignments).values({ drawId: d.id, giverParticipantId: g, receiverEnc: encrypt(String(r), `${d.id}:${g}`) }).run();
    tx.update(t.participants).set({ revealTokenHash: null, firstRevealedAt: null }).where(eq(t.participants.eventId, eventId)).run();
    tx.update(t.events).set({ status: 'drawn' }).where(eq(t.events.id, eventId)).run();
    return d.id;
  });
  audit('DRAW_CREATED', { userId: s.user.id, eventId, details: { drawId, phase: res.phase, repeatCount: res.repeatCount, historyPairs: history.length, lastYearPairs: lastYear, replacing } });
  revalidatePath(`/events/${eventId}`);
  return {
    ok:
      res.repeatCount > 0
        ? `Ausgelost. Achtung: ${res.repeatCount} Vorjahres-Paar(e) waren mit diesen Regeln unvermeidbar.`
        : history.length
          ? `Ausgelost – ${history.length} Paare aus der Historie berücksichtigt, keine Vorjahres-Wiederholung.`
          : 'Ausgelost – ohne Historie (kein ausgelostes Vorjahr).',
  };
});

export const discardDraw = action(async (fd) => {
  const s = await requirePermission('event.manage');
  const eventId = int(fd, 'eventId');
  const ev = getEvent(eventId);
  const d = activeDraw(eventId);
  db().transaction((tx) => {
    tx.update(t.draws).set({ active: false }).where(eq(t.draws.eventId, eventId)).run();
    tx.update(t.participants).set({ revealTokenHash: null, firstRevealedAt: null }).where(eq(t.participants.eventId, eventId)).run();
    tx.update(t.events).set({ status: 'draft' }).where(eq(t.events.id, eventId)).run();
  });
  audit('DRAW_DISCARDED', { userId: s.user.id, eventId, details: { drawId: d?.id } });
  return done(eventId, 'Auslosung verworfen. Alte Links sind ungültig.');
});

export const deleteEvent = action(async (fd) => {
  const s = await requirePermission('event.manage');
  const eventId = int(fd, 'eventId');
  const ev = getEvent(eventId);
  if (str(fd, 'confirm') !== ev.name) throw new UserError('Zum Löschen bitte den Event-Namen exakt eingeben.');
  db().delete(t.events).where(eq(t.events.id, eventId)).run();
  audit('EVENT_DELETED', { userId: s.user.id, eventId, details: { name: ev.name, year: ev.year } });
  revalidatePath('/');
  redirect('/');
});

export const runSimulation = action(async (fd) => {
  await requirePermission('event.manage');
  const eventId = int(fd, 'eventId');
  const ev = getEvent(eventId);
  if (fd.get('mode') !== 'event') return { data: simulate(1000) };
  const parts = listParticipants(eventId);
  return {
    data: simulate(1000, {
      ids: parts.map((x) => x.p.id),
      forbidden: forbiddenPairs(eventId),
      history: buildHistory(ev),
      noTwoCycles: ev.noTwoCycles,
      singleCycle: ev.singleCycle,
      weights: ev.historyWeights,
    }),
  };
});
