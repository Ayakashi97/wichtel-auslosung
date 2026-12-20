import { eq } from 'drizzle-orm';
import { ShieldAlert, ShieldCheck, Lock, AlertTriangle } from 'lucide-react';
import { db, t } from '@/lib/db';
import { audit } from '@/lib/audit';
import { decrypt } from '@/lib/crypto';
import { env } from '@/lib/env';
import { can } from '@/lib/rbac';
import { activeDraw, listParticipants } from '@/lib/events';
import type { Session } from '@/lib/auth';
import { Banner, Empty, Field, Row, Section } from '@/components/ui';
import { ActionForm, Sheet, SubmitButton } from '@/components/ui/client';
import { enableAudit } from '../../../audit/actions';
import { AuditList } from '../../../audit/list';
import type { Ev } from './types';

export function AuditTab({ ev, session }: { ev: Ev; session: Session }) {
  return (
    <>
      <Assignments ev={ev} session={session} />
      <AuditList eventId={ev.id} limit={100} title="Protokoll dieses Events" />
    </>
  );
}

/**
 * Einzige Stelle, an der Zuordnungen entschlüsselt angezeigt werden. Wird nur nach Rechteprüfung gerendert,
 * damit die Namen ohne Audit-Modus nie im HTML/RSC-Payload landen.
 */
function Assignments({ ev, session }: { ev: Ev; session: Session }) {
  if (!can(session.actor, 'audit.enable')) {
    return <Banner icon={<Lock />} tone="blue">Für die Einsicht in Zuordnungen fehlt dir das Audit-Recht.</Banner>;
  }
  const parts = listParticipants(ev.id);
  const self = parts.some((x) => x.person.email && x.person.email === session.user.email);

  if (!can(session.actor, 'assignment.reveal')) {
    return (
      <Section
        title="Zuordnungen"
        footer={`Der Audit-Modus gilt ${env().audit_mode_minutes} Minuten für deine Sitzung. Jede Einsicht wird mit Zeit, Admin und Event protokolliert.`}
      >
        <Row className="py-4">
          <div className="flex-1">
            <div className="font-medium">Verborgen (Blind Draw)</div>
            <div className="text-[13px] text-label-2">Nur zur Kontrolle, z. B. wenn jemand seinen Link verloren hat.</div>
          </div>
          <Sheet icon={<ShieldAlert />} label="Audit-Modus aktivieren" title="Audit-Modus aktivieren" variant="danger">
            <ActionForm action={enableAudit} className="space-y-3">
              {self && (
                <Banner icon={<AlertTriangle />} tone="red">
                  Du bist selbst Teilnehmer dieses Events. Du würdest sehen, wen du beschenkst – und wer dich beschenkt. Das wird im Log vermerkt.
                </Banner>
              )}
              <input type="hidden" name="eventId" value={ev.id} />
              <Field label="Passwort erneut eingeben" name="password" type="password" required autoComplete="current-password" />
              <Field label="Grund (optional)" name="reason" maxLength={200} placeholder="z. B. Link verloren" />
              <div className="flex justify-end"><SubmitButton icon={<ShieldCheck />} label="Aktivieren" variant="danger" /></div>
            </ActionForm>
          </Sheet>
        </Row>
      </Section>
    );
  }

  const d = activeDraw(ev.id);
  if (!d) return <Section title="Zuordnungen"><Empty>Noch nicht ausgelost.</Empty></Section>;

  const name = new Map(parts.map((x) => [x.p.id, x.person.name]));
  const rows = db()
    .select()
    .from(t.assignments)
    .where(eq(t.assignments.drawId, d.id))
    .all()
    .map((a) => ({ giver: name.get(a.giverParticipantId) ?? '?', receiver: name.get(Number(decrypt(a.receiverEnc, `${d.id}:${a.giverParticipantId}`))) ?? '?' }))
    .sort((a, b) => a.giver.localeCompare(b.giver, 'de'));
  audit('ASSIGNMENTS_VIEWED', { userId: session.user.id, eventId: ev.id, details: { drawId: d.id, selfParticipant: self || undefined } });

  return (
    <>
      {self && <Banner icon={<AlertTriangle />} tone="red">Du bist selbst Teilnehmer dieses Events. Diese Einsicht ist im Log vermerkt.</Banner>}
      <Section title="Zuordnungen · Audit-Modus">
        <table className="w-full text-[15px]">
          <thead>
            <tr className="text-left text-[12px] text-label-2">
              <th className="px-4 py-2 font-medium">Schenkt</th>
              <th className="px-4 py-2 font-medium">an</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.giver} className="border-t border-separator">
                <td className="px-4 py-2.5">{r.giver}</td>
                <td className="px-4 py-2.5 font-medium">{r.receiver}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </>
  );
}
