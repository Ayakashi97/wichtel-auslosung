import { eq } from 'drizzle-orm';
import { AlertTriangle, CheckCircle2, RefreshCw, Shuffle, Undo2, EyeOff } from 'lucide-react';
import { db, t } from '@/lib/db';
import { activeDraw, listParticipants } from '@/lib/events';
import { Banner, Field, Row, Section, fmtDate } from '@/components/ui';
import { ActionForm, Sheet, SubmitButton } from '@/components/ui/client';
import { discardDraw, runDraw } from '../actions';
import { Simulation } from './simulation';
import type { Ev } from './types';

export function DrawTab({ ev }: { ev: Ev }) {
  const n = listParticipants(ev.id).length;
  const d = activeDraw(ev.id);
  const by = d?.createdBy ? db().select({ name: t.users.name }).from(t.users).where(eq(t.users.id, d.createdBy)).get()?.name : null;
  const sent = d ? db().select().from(t.notifications).where(eq(t.notifications.drawId, d.id)).all().filter((x) => x.status !== 'pending').length : 0;

  return (
    <>
      {!d ? (
        <Section title="Auslosung" footer="Die Zuordnungen werden verschlüsselt gespeichert. Admins sehen sie nicht – nur im Audit-Modus.">
          <Row className="py-4">
            <div className="flex-1">
              <div className="font-medium">{n} Teilnehmende bereit</div>
              <div className="text-[13px] text-label-2">Regeln und Historie werden automatisch berücksichtigt.</div>
            </div>
            <ActionForm action={runDraw} keepOpen className="flex flex-col items-end">
              <input type="hidden" name="eventId" value={ev.id} />
              <SubmitButton icon={<Shuffle />} label="Auslosen" />
            </ActionForm>
          </Row>
        </Section>
      ) : (
        <>
          {d.repeatCount > 0 ? (
            <Banner icon={<AlertTriangle />}>
              <strong>{d.repeatCount} Vorjahres-Paar{d.repeatCount > 1 ? 'e' : ''}</strong> waren mit den aktuellen Regeln nicht vermeidbar. Mehr Teilnehmende oder weniger Ausschlüsse helfen.
            </Banner>
          ) : (
            <Banner tone="green" icon={<CheckCircle2 />}>Ausgelost ohne Wiederholung aus dem Vorjahr.</Banner>
          )}
          <Section
            title="Aktuelle Auslosung"
            actions={
              <>
                <Sheet icon={<Undo2 />} label="Auslosung verwerfen" title="Auslosung verwerfen" variant="danger">
                  <ActionForm action={discardDraw} className="space-y-3">
                    <input type="hidden" name="eventId" value={ev.id} />
                    <p className="text-[14px] text-label-2">Das Event geht zurück in den Entwurf. Bereits verschickte Links werden ungültig.</p>
                    <div className="flex justify-end"><SubmitButton icon={<Undo2 />} label="Verwerfen" variant="danger" /></div>
                  </ActionForm>
                </Sheet>
                <Sheet icon={<RefreshCw />} label="Neu auslosen" title="Neu auslosen">
                  <ActionForm action={runDraw} className="space-y-3">
                    <input type="hidden" name="eventId" value={ev.id} />
                    <p className="text-[14px] text-label-2">
                      Erstellt eine neue Zuordnung mit den gesperrten Teilnehmenden und Regeln.
                      {sent > 0 && <strong className="text-red"> {sent} Person(en) wurden schon benachrichtigt – deren Links werden ungültig und müssen neu verschickt werden.</strong>}
                    </p>
                    <Field label="Zum Bestätigen NEU eingeben" name="confirm" required autoComplete="off" />
                    <div className="flex justify-end"><SubmitButton icon={<RefreshCw />} label="Neu auslosen" /></div>
                  </ActionForm>
                </Sheet>
              </>
            }
          >
            <Row><span className="flex-1 text-label-2">Ausgelost am</span>{fmtDate(d.createdAt)}</Row>
            <Row><span className="flex-1 text-label-2">Von</span>{by ?? '–'}</Row>
            <Row><span className="flex-1 text-label-2">Verfahren</span>{d.phase === 'sampling' ? 'Gewichtetes Zufallsverfahren' : 'Backtracking (Fallback)'}</Row>
            <Row><span className="flex-1 text-label-2">Algorithmus</span><code className="text-[13px]">{d.algorithmVersion}</code></Row>
            <Row><span className="flex-1 text-label-2">Zuordnungen</span><span className="inline-flex items-center gap-1.5 text-label-2"><EyeOff className="size-4" aria-hidden />verborgen</span></Row>
          </Section>
        </>
      )}
      <Simulation eventId={ev.id} hasParticipants={n >= 2} />
    </>
  );
}
