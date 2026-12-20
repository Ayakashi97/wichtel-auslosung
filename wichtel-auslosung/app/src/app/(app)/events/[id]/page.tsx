import Link from 'next/link';
import { eq } from 'drizzle-orm';
import { Trash2 } from 'lucide-react';
import { db, t } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { getEvent } from '@/lib/events';
import { Field, PageHeader, Segmented, fmtMoney } from '@/components/ui';
import { ActionForm, Sheet, SubmitButton } from '@/components/ui/client';
import { StatusBadge } from '../status';
import { deleteEvent } from './actions';
import { ParticipantsTab } from './tabs/participants';
import { RulesTab } from './tabs/rules';
import { DrawTab } from './tabs/draw';
import { SendTab } from './tabs/send';
import { AuditTab } from './tabs/audit';

const TABS = [
  { key: 'teilnehmer', label: 'Teilnehmer' },
  { key: 'regeln', label: 'Regeln' },
  { key: 'auslosung', label: 'Auslosung' },
  { key: 'versand', label: 'Versand' },
  { key: 'audit', label: 'Audit' },
] as const;

export default async function EventPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await requirePermission('event.manage');
  const ev = getEvent(Number((await params).id));
  const prev = ev.previousEventId ? db().select().from(t.events).where(eq(t.events.id, ev.previousEventId)).get() : undefined;
  const requested = (await searchParams).tab;
  const tab = TABS.find((x) => x.key === requested)?.key ?? 'teilnehmer';

  return (
    <>
      <PageHeader
        title={ev.name}
        subtitle={
          <span className="flex items-center gap-2">
            {ev.year} · {fmtMoney(ev.budgetCents, ev.currency)} <StatusBadge status={ev.status} />
            {prev && <Link href={`/events/${prev.id}`} className="text-accent hover:underline">Vorjahr: {prev.name}</Link>}
          </span>
        }
        actions={
          <Sheet icon={<Trash2 />} label="Event löschen" title="Event löschen" variant="danger">
            <ActionForm action={deleteEvent} className="space-y-3">
              <p className="text-[14px] text-label-2">
                Löscht das Event mit allen Teilnehmenden, Ziehungen und Versanddaten. Die Historie für Folgejahre geht verloren. Das Audit-Log bleibt erhalten.
              </p>
              <input type="hidden" name="eventId" value={ev.id} />
              <Field label={`Zum Bestätigen „${ev.name}“ eingeben`} name="confirm" required autoComplete="off" />
              <div className="flex justify-end"><SubmitButton icon={<Trash2 />} label="Endgültig löschen" variant="danger" /></div>
            </ActionForm>
          </Sheet>
        }
      />
      <Segmented active={tab} items={TABS.map((x) => ({ ...x, href: `/events/${ev.id}?tab=${x.key}` }))} />
      {tab === 'teilnehmer' && <ParticipantsTab ev={ev} />}
      {tab === 'regeln' && <RulesTab ev={ev} />}
      {tab === 'auslosung' && <DrawTab ev={ev} />}
      {tab === 'versand' && <SendTab ev={ev} />}
      {tab === 'audit' && <AuditTab ev={ev} session={session} />}
    </>
  );
}
