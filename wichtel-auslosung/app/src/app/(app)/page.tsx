import Link from 'next/link';
import { desc, eq, inArray, sql } from 'drizzle-orm';
import { ChevronRight, Plus } from 'lucide-react';
import { db, t } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Empty, IconLink, PageHeader, Section, fmtMoney } from '@/components/ui';
import { StatusBadge } from './events/status';

export default async function Dashboard() {
  await requirePermission('event.manage');
  const d = db();
  const events = d.select().from(t.events).orderBy(desc(t.events.year), desc(t.events.id)).all();
  const counts = new Map(
    d
      .select({ eventId: t.participants.eventId, n: sql<number>`count(*)` })
      .from(t.participants)
      .groupBy(t.participants.eventId)
      .all()
      .map((r) => [r.eventId, r.n]),
  );
  const activeDraws = d.select({ id: t.draws.id, eventId: t.draws.eventId }).from(t.draws).where(eq(t.draws.active, true)).all();
  const done = new Map<number, number>();
  if (activeDraws.length) {
    const drawToEvent = new Map(activeDraws.map((x) => [x.id, x.eventId]));
    for (const r of d
      .select({ drawId: t.notifications.drawId, n: sql<number>`sum(case when ${t.notifications.status} in ('sent','manual_link_generated') then 1 else 0 end)` })
      .from(t.notifications)
      .where(inArray(t.notifications.drawId, [...drawToEvent.keys()]))
      .groupBy(t.notifications.drawId)
      .all())
      done.set(drawToEvent.get(r.drawId)!, r.n);
  }
  const visible = events;

  return (
    <>
      <PageHeader title="Events" actions={<IconLink href="/events/new" icon={<Plus />} label="Neues Event" variant="primary" />} />
      {visible.length === 0 ? (
        <Section>
          <Empty>Noch keine Events. Lege oben rechts das erste an.</Empty>
        </Section>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {visible.map((e) => {
            const n = counts.get(e.id) ?? 0;
            const sent = done.get(e.id) ?? 0;
            return (
              <Link key={e.id} href={`/events/${e.id}`} className="group rounded-2xl bg-card p-4 transition hover:brightness-[0.98] dark:hover:brightness-125">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate text-[17px] font-semibold">{e.name}</div>
                    <div className="text-[13px] text-label-2">{e.year}</div>
                  </div>
                  <ChevronRight className="mt-1 size-5 shrink-0 text-label-3" aria-hidden />
                </div>
                <dl className="mt-4 grid grid-cols-3 gap-2 text-[13px]">
                  <div><dt className="text-label-2">Personen</dt><dd className="text-[17px] font-semibold tabular-nums">{n}</dd></div>
                  <div><dt className="text-label-2">Budget</dt><dd className="text-[17px] font-semibold tabular-nums">{fmtMoney(e.budgetCents, e.currency)}</dd></div>
                  <div><dt className="text-label-2">Status</dt><dd className="mt-1"><StatusBadge status={e.status} /></dd></div>
                </dl>
                {e.status !== 'draft' && n > 0 && (
                  <div className="mt-4">
                    <div className="mb-1 flex justify-between text-[12px] text-label-2"><span>Benachrichtigt</span><span className="tabular-nums">{sent}/{n}</span></div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-fill" role="progressbar" aria-valuemin={0} aria-valuemax={n} aria-valuenow={sent} aria-label="Versandfortschritt">
                      <div className="h-full rounded-full bg-green" style={{ width: `${(sent / n) * 100}%` }} />
                    </div>
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
