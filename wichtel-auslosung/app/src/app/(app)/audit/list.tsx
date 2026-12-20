import { desc, eq, inArray } from 'drizzle-orm';
import { db, t } from '@/lib/db';
import { AUDIT_LABELS } from '@/lib/audit';
import { Badge, Empty, Row, Section, fmtDate } from '@/components/ui';

const tone = (action: string) =>
  action.startsWith('ASSIGNMENTS') || action.startsWith('AUDIT_MODE_ENABLED') ? 'red' : action.endsWith('FAILED') || action.endsWith('DENIED') ? 'orange' : 'gray';

/** Liest das Audit-Log. Details enthalten nie Namen gezogener Personen. */
export function AuditList({ eventId, limit = 200, title }: { eventId?: number; limit?: number; title?: string }) {
  const d = db();
  const rows = d
    .select()
    .from(t.auditLog)
    .where(eventId ? eq(t.auditLog.eventId, eventId) : undefined)
    .orderBy(desc(t.auditLog.id))
    .limit(limit)
    .all();
  const userIds = [...new Set(rows.map((r) => r.userId).filter((x): x is number => !!x))];
  const users = new Map(userIds.length ? d.select().from(t.users).where(inArray(t.users.id, userIds)).all().map((u) => [u.id, u.name]) : []);
  const eventIds = [...new Set(rows.map((r) => r.eventId).filter((x): x is number => !!x))];
  const events = new Map(eventIds.length ? d.select().from(t.events).where(inArray(t.events.id, eventIds)).all().map((e) => [e.id, e.name]) : []);

  return (
    <Section title={title} footer={`Neueste ${limit} Einträge. Das Log kann weder geändert noch gelöscht werden.`}>
      {rows.length === 0 && <Empty>Keine Einträge.</Empty>}
      {rows.map((r) => (
        <Row key={r.id}>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={tone(r.action)}>{AUDIT_LABELS[r.action] ?? r.action}</Badge>
              {!eventId && r.eventId && <span className="text-[13px]">{events.get(r.eventId) ?? `Event #${r.eventId} (gelöscht)`}</span>}
              {r.details?.selfParticipant === true && <Badge tone="orange">selbst Teilnehmer</Badge>}
            </div>
            <div className="mt-0.5 text-[12px] text-label-2">
              {fmtDate(r.ts)} · {r.userId ? (users.get(r.userId) ?? `Admin #${r.userId}`) : 'System/Teilnehmer'} · Event-ID {r.eventId ?? '–'}
            </div>
          </div>
        </Row>
      ))}
    </Section>
  );
}
