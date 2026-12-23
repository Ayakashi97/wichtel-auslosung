import { desc, eq } from 'drizzle-orm';
import { Check, Plus, Trash2, Lock, ArrowLeftRight } from 'lucide-react';
import { db, t } from '@/lib/db';
import { listParticipants, previousChain } from '@/lib/events';
import { pairWeight } from '@/lib/draw/algorithm';
import { Banner, Empty, Field, Row, Section, Select, Toggle } from '@/components/ui';
import { ActionForm, InlineAction, SubmitButton } from '@/components/ui/client';
import { addExclusion, deleteExclusion, updateEvent } from '../actions';
import type { Ev } from './types';

const AGES = ['Paar im Vorjahr', 'vor 2 Jahren', 'vor 3 Jahren', 'vor 4 Jahren', 'vor 5+ Jahren'];
const fmtPct = (x: number) => `${(x * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 })} %`;

function PercentField({ label, name, value }: { label: string; name: string; value: number }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[13px] font-medium text-label-2">{label}</span>
      <span className="flex items-center rounded-lg bg-fill pr-3 focus-within:ring-3 focus-within:ring-accent/40">
        <input type="number" name={name} defaultValue={value} min={1} max={100} step={1} required className="w-full bg-transparent px-3 py-2 tabular-nums outline-none" />
        <span className="text-label-2">%</span>
      </span>
    </label>
  );
}

export function RulesTab({ ev }: { ev: Ev }) {
  const locked = ev.status !== 'draft';
  const w = ev.historyWeights;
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
            footer="Wie stark frühere Paare vermieden werden, stellst du unten unter Wahrscheinlichkeiten ein."
          >
            <Row><Toggle label="Keine 2er-Paare" hint="A beschenkt B und B beschenkt A ist verboten" name="noTwoCycles" defaultChecked={ev.noTwoCycles} /></Row>
            <Row><Toggle label="Ein großer Kreis" hint="Alle bilden eine einzige Kette (Hamiltonscher Zyklus)" name="singleCycle" defaultChecked={ev.singleCycle} /></Row>
          </Section>
          <Section
            title="Wahrscheinlichkeiten"
            footer={`100 % = normale Chance. Es zählt das jüngste Vorkommen eines Paares, jedes weitere Vorkommen multipliziert zusätzlich. Beispiel mit diesen Werten: Paar vor 2 und vor 4 Jahren → ${fmtPct(pairWeight([2, 4], w))}.`}
          >
            <Row>
              <Toggle
                label="Vorjahres-Paare strikt vermeiden"
                hint="Nur wenn sonst keine Auslosung möglich ist – dann so wenige wie möglich, mit Warnung. Aus: der Prozentwert fürs Vorjahr gilt."
                name="strictLastYear"
                defaultChecked={w.strictLastYear}
              />
            </Row>
            <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3">
              {AGES.map((label, i) => (
                <PercentField key={label} label={label} name={`w${i + 1}`} value={w.byAge[i]} />
              ))}
              <PercentField label="Je weiteres Vorkommen ×" name="perRepeat" value={w.perRepeat} />
            </div>
          </Section>
          {!locked && <div className="-mt-4 mb-8 flex justify-end"><SubmitButton icon={<Check />} label="Regeln speichern" /></div>}
        </fieldset>
      </ActionForm>

      <Section
        title="Ausschlüsse"
        footer="Gilt in beide Richtungen. Personen mit gleichem Haushalt schließen sich automatisch aus."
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
            {!locked && <InlineAction action={deleteExclusion} fields={{ eventId: ev.id, exclusionId: e.id }} icon={<Trash2 />} label="Ausschluss entfernen" variant="danger" confirm={{
              title: 'Ausschluss entfernen?',
              text: `Der Ausschluss zwischen ${name.get(e.aParticipantId)} und ${name.get(e.bParticipantId)} gilt dann nicht mehr.`,
              icon: <Trash2 />,
              label: 'Entfernen',
              danger: true,
            }} />}
          </Row>
        ))}
        {!locked && parts.length >= 2 && (
          <Row>
            <ActionForm action={addExclusion} className="min-w-0 flex-1">
              <input type="hidden" name="eventId" value={ev.id} />
              <div className="flex items-center gap-2">
                <select name="a" aria-label="Person A" className="min-w-0 flex-1 rounded-lg bg-fill px-2 py-1.5">
                  {parts.map((x) => <option key={x.p.id} value={x.p.id}>{x.person.name}</option>)}
                </select>
                <ArrowLeftRight className="size-4 shrink-0 text-label-2" aria-hidden />
                <select name="b" aria-label="Person B" defaultValue={parts[1].p.id} className="min-w-0 flex-1 rounded-lg bg-fill px-2 py-1.5">
                  {parts.map((x) => <option key={x.p.id} value={x.p.id}>{x.person.name}</option>)}
                </select>
                <SubmitButton icon={<Plus />} label="Ausschluss hinzufügen" variant="plain" />
              </div>
            </ActionForm>
          </Row>
        )}
      </Section>
    </>
  );
}
