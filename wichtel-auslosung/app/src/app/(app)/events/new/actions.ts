'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { action, parseMoney, str } from '@/lib/action';
import { db, t } from '@/lib/db';
import { DRAW_TEMPLATE } from '@/lib/db/schema';
import { audit } from '@/lib/audit';
import { requirePermission } from '@/lib/auth';
import { getEvent } from '@/lib/events';
import { copyParticipants } from '@/lib/participants';

export const createEvent = action(async (fd) => {
  const s = await requirePermission('event.manage');
  const data = z
    .object({
      name: z.string().min(1, 'Name fehlt.').max(100),
      year: z.coerce.number().int().min(2000, 'Ungültiges Jahr.').max(2100, 'Ungültiges Jahr.'),
    })
    .parse({ name: str(fd, 'name'), year: str(fd, 'year') });
  const budgetCents = parseMoney(str(fd, 'budget')) ?? 0;
  const previousEventId = Number(fd.get('previousEventId')) || null;
  // Regeln und Wahrscheinlichkeiten vom Vorjahr übernehmen
  const prev = previousEventId ? getEvent(previousEventId) : null;
  const rules = prev
    ? { noTwoCycles: prev.noTwoCycles, singleCycle: prev.singleCycle, historyYears: prev.historyYears, historyWeights: prev.historyWeights, messageTemplate: prev.messageTemplate, wishTemplate: prev.wishTemplate }
    : { messageTemplate: DRAW_TEMPLATE };
  const copy = previousEventId && fd.get('copyParticipants') === 'on';
  const ev = db().transaction((tx) => {
    const created = tx.insert(t.events).values({ ...data, ...rules, budgetCents, previousEventId, createdBy: s.user.id }).returning().get();
    if (copy) copyParticipants(tx, previousEventId, created.id);
    return created;
  });
  audit('EVENT_CREATED', { userId: s.user.id, eventId: ev.id, details: { previousEventId, copiedParticipants: !!copy } });
  redirect(`/events/${ev.id}`);
});
