import { eq } from 'drizzle-orm';
import { AlertTriangle, CheckCircle2, History, Info, RefreshCw, Shuffle, Undo2, EyeOff } from 'lucide-react';
import { db, t } from '@/lib/db';
import { activeDraw, historyInfo, listParticipants } from '@/lib/events';
import { Banner, Field, Row, Section, fmtDate } from '@/components/ui';
import { ActionForm, Sheet, SubmitButton } from '@/components/ui/client';
import { discardDraw, runDraw } from '../actions';
import { Simulation } from './simulation';
import type { Ev } from './types';

export function DrawTab({ ev }: { ev: Ev }) {
  const n = listParticipants(ev.id).length;
  const d = activeDraw(ev.id);
  const by = d?.createdBy ? db().select({ name: t.users.name }).from(t.users).where(eq(t.users.id, d.createdBy)).get()?.name : null;
  const h = historyInfo(ev);
  const sent = d ? db().select().from(t.notifications).where(eq(t.notifications.drawId, d.id)).all().filter((x) => x.status !== 'pending').length : 0;

  return (
    <>
      {!d && <HistoryNotice h={h} />}
      {!d ? (
        <Section title="Auslosung" footer="Die Zuordnungen werden verschlüsselt gespeichert. Admins sehen sie nicht – nur im Audit-Modus.">
          <Row className="py-4">
            <div className="flex-1">
              <div className="font-medium">{n} Teilnehmende bereit</div>
              <div className="text-[13px] text-label-2">
                {h.pairs ? `${h.pairs} Paare aus ${h.drawnEvents} Vorjahres-Event${h.drawnEvents > 1 ? 's' : ''} werden berücksichtigt.` : 'Ohne Historie.'}
              </div>
            </div>
            <ActionForm
              action={runDraw}
              keepOpen
              className="flex flex-col items-end"
              confirm={{
                title: 'Jetzt auslosen?',
                text: `${n} Teilnehmende werden ausgelost. Danach sind Teilnehmende und Regeln gesperrt, bis du die Auslosung verwirfst.`,
                icon: <Shuffle />,
                label: 'Auslosen',
              }}
            >
              <input type="hidden" name="eventId" value={ev.id} />
              <SubmitButton icon={<Shuffle />} label="Auslosen" />
            </ActionForm>
          </Row>
        </Section>
      ) : (
        <>
          {h.drawnSuccessors.length > 0 && (
            <Banner icon={<AlertTriangle />}>
              Folge-Event <strong>{h.drawnSuccessors.join(', ')}</strong> ist schon ausgelost und hat diese Zuordnung als Vorjahr berücksichtigt.
              Wenn du hier neu auslost, prüft niemand mehr, ob sich Paare wiederholen – lose dann das Folge-Event ebenfalls neu.
            </Banner>
          )}
          {d.repeatCount > 0 ? (
            <Banner icon={<AlertTriangle />}>
              <strong>{d.repeatCount} Vorjahres-Paar{d.repeatCount > 1 ? 'e' : ''}</strong> waren mit den aktuellen Regeln nicht vermeidbar. Mehr Teilnehmende oder weniger Ausschlüsse helfen.
            </Banner>
          ) : (
            d.historyPairs === 0 ? (
              <Banner icon={<Info />} tone="blue">Ausgelost <strong>ohne Historie</strong> – beim Losen gab es kein ausgelostes Vorjahres-Event mit diesen Personen.</Banner>
            ) : (
              <Banner tone="green" icon={<CheckCircle2 />}>
                Ausgelost ohne Wiederholung aus dem Vorjahr{d.historyPairs ? ` (${d.historyPairs} Paare aus der Historie berücksichtigt)` : ''}.
              </Banner>
            )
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

/** Erklärt vor dem Losen, warum die Historie ggf. leer ist – sonst kommt still dieselbe Zuordnung wie im Vorjahr. */
function HistoryNotice({ h }: { h: ReturnType<typeof historyInfo> }) {
  if (!h.enabled) return <Banner icon={<History />} tone="blue">Historie ist in den Regeln ausgeschaltet – Vorjahres-Paare werden nicht vermieden.</Banner>;
  if (!h.prev) return <Banner icon={<History />} tone="blue">Kein Vorjahres-Event gewählt (Regeln). Ohne Vorjahr gibt es keine Historie.</Banner>;
  if (!h.prev.drawn)
    return (
      <Banner icon={<AlertTriangle />}>
        Vorjahr <strong>{h.prev.name}</strong> ist noch nicht ausgelost. Lose zuerst das Vorjahr – sonst kann es zur gleichen Zuordnung kommen.
      </Banner>
    );
  if (h.prev.sharedPeople < 2)
    return (
      <Banner icon={<AlertTriangle />}>
        Im Vorjahr <strong>{h.prev.name}</strong> stehen {h.prev.sharedPeople === 0 ? 'keine' : 'kaum'} der aktuellen Personen. Personen werden über die E-Mail
        oder über Handynummer und Name wiedererkannt – am besten Teilnehmende über „Vorjahr übernehmen“ anlegen.
      </Banner>
    );
  return null;
}
