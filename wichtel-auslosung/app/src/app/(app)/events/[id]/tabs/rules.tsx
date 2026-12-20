import { desc, eq } from 'drizzle-orm';
import { Check, Plus, Trash2, Lock, ArrowLeftRight } from 'lucide-react';
import { db, t } from '@/lib/db';
import { listParticipants, previousChain } from '@/lib/events';
import { Banner, Empty, Field, Row, Section, Select, Toggle } from '@/components/ui';
import { ActionForm, InlineAction, SubmitButton } from '@/components/ui/client';
import { addExclusion, deleteExclusion, updateEvent } from '../actions';
import type { Ev } from './types';

export function RulesTab({ ev }: { ev: Ev }) {
  const locked = ev.status !== 'draft';
  const parts = listParticipants(ev.id);
  const name = new Map(parts.map((x) => [x.p.id, x.person.name]));
  const exclusions = db().select().from(t.exclusions).where(eq(t.exclusions.eventId, ev.id)).all();
  // Kandidaten: alle außer dem Event selbst und Events, deren Kette auf dieses zurückführt
  const candidates = db().select().from(t.events).orderBy(desc(t.events.year)).all()
    .filter((e) => e.id !== ev.id && !previousChain(e, 1000).some((x) => x.id === ev.id));
  const chain = previousChain(ev, 99);
  const households = Map.groupBy(parts.filter((x) => x.p.household), (x) => x.p.household!.trim().toLowerCase());

  return (
    <>
      {locked && <Banner icon={<Lock />}>Nach der Auslosung sind die Regeln gesperrt.</Banner>}
      <ActionForm action={updateEvent} keepOpen>
        <input type="hidden" name="eventId" value={ev.id} />
        <fieldset disabled={locked}>
          <Section title="Allgemein">
            <div className="grid gap-3 p-4 sm:grid-cols-3">
              <Field label="Name" name="name" defaultValue={ev.name} required className="sm:col-span-3" />
              <Field label="Jahr" name="year" type="number" defaultValue={ev.year} required />
              <Field label="Budget (€)" name="budget" inputMode="decimal" defaultValue={String(ev.budgetCents / 100).replace('.', ',')} />
              <Select label="Historie berücksichtigen" name="historyYears" defaultValue={String(ev.historyYears)}>
                <option value="99">Alle Vorjahre</option>
                <option value="1">Nur Vorjahr</option>
                <option value="2">2 Jahre zurück</option>
                <option value="3">3 Jahre zurück</option>
                <option value="0">Aus</option>
              </Select>
            </div>
          </Section>
          <Section
            title="Vorjahr"
            footer={chain.length ? `Kette: ${[ev, ...chain].map((e) => e.year).join(' → ')}` : 'Ohne Vorjahres-Event gibt es keine Historie.'}
          >
            <div className="p-4">
              <Select label="Vorjahres-Event" name="previousEventId" defaultValue={ev.previousEventId ? String(ev.previousEventId) : ''}>
                <option value="">– keins –</option>
                {candidates.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.year})</option>)}
              </Select>
            </div>
          </Section>
          <Section
            title="Ziehung"
            footer="Vorjahres-Paare werden vermieden. Ist das unmöglich, wird die kleinste Zahl an Wiederholungen gewählt und eine Warnung angezeigt. Ältere Paare sind nur seltener: vor 2 Jahren ¼ der normalen Wahrscheinlichkeit, vor 3 Jahren knapp ⅔, danach fast normal."
          >
            <Row><Toggle label="Keine 2er-Paare" hint="A beschenkt B und B beschenkt A ist verboten" name="noTwoCycles" defaultChecked={ev.noTwoCycles} /></Row>
            <Row><Toggle label="Ein großer Kreis" hint="Alle bilden eine einzige Kette (Hamiltonscher Zyklus)" name="singleCycle" defaultChecked={ev.singleCycle} /></Row>
          </Section>
          {!locked && <div className="-mt-4 mb-8 flex justify-end"><SubmitButton icon={<Check />} label="Regeln speichern" /></div>}
        </fieldset>
      </ActionForm>

      <Section
        title="Ausschlüsse"
        footer="Gilt in beide Richtungen. Personen mit gleichem Haushalt schließen sich automatisch aus."
        actions={
          !locked &&
          parts.length >= 2 && (
            <ActionForm action={addExclusion} className="flex items-center gap-2">
              <input type="hidden" name="eventId" value={ev.id} />
              <select name="a" aria-label="Person A" className="rounded-lg bg-fill px-2 py-1.5 text-[13px]">
                {parts.map((x) => <option key={x.p.id} value={x.p.id}>{x.person.name}</option>)}
              </select>
              <ArrowLeftRight className="size-4 text-label-2" aria-hidden />
              <select name="b" aria-label="Person B" defaultValue={parts[1].p.id} className="rounded-lg bg-fill px-2 py-1.5 text-[13px]">
                {parts.map((x) => <option key={x.p.id} value={x.p.id}>{x.person.name}</option>)}
              </select>
              <SubmitButton icon={<Plus />} label="Ausschluss hinzufügen" variant="plain" />
            </ActionForm>
          )
        }
      >
        {exclusions.length === 0 && households.size === 0 && <Empty>Keine Ausschlüsse.</Empty>}
        {[...households.values()].filter((m) => m.length > 1).map((members) => (
          <Row key={members[0].p.household}>
            <div className="flex-1">{members.map((m) => m.person.name).join(' · ')}</div>
            <span className="text-[13px] text-label-2">Haushalt {members[0].p.household}</span>
          </Row>
        ))}
        {exclusions.map((e) => (
          <Row key={e.id}>
            <div className="flex flex-1 items-center gap-2">
              {name.get(e.aParticipantId)} <ArrowLeftRight className="size-4 text-label-2" aria-label="schließen sich aus" /> {name.get(e.bParticipantId)}
            </div>
            {!locked && <InlineAction action={deleteExclusion} fields={{ eventId: ev.id, exclusionId: e.id }} icon={<Trash2 />} label="Ausschluss entfernen" variant="danger" />}
          </Row>
        ))}
      </Section>
    </>
  );
}
