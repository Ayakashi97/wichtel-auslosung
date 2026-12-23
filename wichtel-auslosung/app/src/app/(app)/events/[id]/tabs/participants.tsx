import { Fragment } from 'react';
import { desc, ne } from 'drizzle-orm';
import { CopyPlus, Pencil, Trash2, Upload, UserPlus, Lock, Check } from 'lucide-react';
import { db, t } from '@/lib/db';
import { listParticipants } from '@/lib/events';
import { Badge, Banner, Empty, Row, Section, Select, fmtMoney } from '@/components/ui';
import { ActionForm, InlineAction, Sheet, SubmitButton } from '@/components/ui/client';
import { copyFromEvent, deleteParticipant, saveParticipant } from '../actions';
import { ImportForm } from './import-form';
import { ParticipantFields } from './participant-fields';
import type { Ev } from './types';

export function ParticipantsTab({ ev }: { ev: Ev }) {
  const rows = listParticipants(ev.id);
  const locked = ev.status !== 'draft';
  const others = db().select().from(t.events).where(ne(t.events.id, ev.id)).orderBy(desc(t.events.year)).all();

  return (
    <>
      {locked && (
        <Banner icon={<Lock />}>Nach der Auslosung sind die Teilnehmenden gesperrt. Zum Ändern die Auslosung verwerfen.</Banner>
      )}
      <Section
        title={`${rows.length} Teilnehmende`}
        actions={
          !locked && (
            <>
              {others.length > 0 && (
                <Sheet icon={<CopyPlus />} label="Aus anderem Event übernehmen" title="Aus anderem Event übernehmen">
                  <ActionForm action={copyFromEvent} className="space-y-3">
                    <input type="hidden" name="eventId" value={ev.id} />
                    <Select label="Event" name="fromEventId" required>
                      {others.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.year})</option>)}
                    </Select>
                    <p className="text-[13px] text-label-2">Übernimmt Personen, Haushalte, Budgets und Ausschlüsse. Wünsche werden neu gesammelt.</p>
                    <div className="flex justify-end"><SubmitButton icon={<Check />} label="Übernehmen" /></div>
                  </ActionForm>
                </Sheet>
              )}
              <Sheet icon={<Upload />} label="CSV/JSON importieren" title="Teilnehmende importieren">
                <ImportForm eventId={ev.id} />
              </Sheet>
              <Sheet icon={<UserPlus />} label="Person hinzufügen" title="Person hinzufügen" variant="primary">
                <ActionForm action={saveParticipant} className="space-y-3">
                  <input type="hidden" name="eventId" value={ev.id} />
                  <ParticipantFields budgetPlaceholder={fmtMoney(ev.budgetCents, ev.currency)} />
                  <div className="flex justify-end"><SubmitButton icon={<Check />} label="Hinzufügen" /></div>
                </ActionForm>
              </Sheet>
            </>
          )
        }
      >
        {rows.length === 0 && <Empty>Noch niemand dabei.</Empty>}
        {rows.map(({ p, person }) => (
          <Row key={p.id}>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 font-medium">
                {person.name}
                {p.household && <Badge>Haushalt {p.household}</Badge>}
                {p.budgetCentsOverride !== null && <Badge tone="blue">{fmtMoney(p.budgetCentsOverride, ev.currency)}</Badge>}
              </div>
              <div className="truncate text-[13px] text-label-2">
                {[person.email, person.phone].filter(Boolean).join(' · ')}
                {p.wishlist && ` · Wünsche: ${p.wishlist}`}
              </div>
            </div>
            {!locked && (
              <div className="flex gap-2">
                <Sheet icon={<Pencil />} label="Bearbeiten" title={person.name}>
                  <ActionForm action={saveParticipant} className="space-y-3">
                    <input type="hidden" name="eventId" value={ev.id} />
                    <input type="hidden" name="participantId" value={p.id} />
                    {/* key: Vergleichswert und Textfeld immer gemeinsam erneuern, sonst gilt alter Text als Änderung */}
                    <Fragment key={p.wishlist}>
                      <input type="hidden" name="wishlistBefore" value={p.wishlist} />
                      <ParticipantFields
                        budgetPlaceholder={fmtMoney(ev.budgetCents, ev.currency)}
                        defaults={{
                          name: person.name,
                          email: person.email ?? '',
                          phone: person.phone ?? '',
                          household: p.household ?? '',
                          budget: p.budgetCentsOverride !== null ? String(p.budgetCentsOverride / 100).replace('.', ',') : '',
                          wishlist: p.wishlist,
                          notes: p.notes,
                        }}
                      />
                    </Fragment>
                    <div className="flex justify-end"><SubmitButton icon={<Check />} label="Speichern" /></div>
                  </ActionForm>
                </Sheet>
                <InlineAction action={deleteParticipant} fields={{ eventId: ev.id, participantId: p.id }} icon={<Trash2 />} label="Entfernen" variant="danger" confirm={{
                  title: `${person.name} entfernen?`,
                  text: 'Wünsche, Notizen und Ausschlüsse dieser Person in diesem Event werden gelöscht. Ein schon verschickter Wunsch-Link funktioniert dann nicht mehr.',
                  icon: <Trash2 />,
                  label: 'Entfernen',
                  danger: true,
                }} />
              </div>
            )}
          </Row>
        ))}
      </Section>
    </>
  );
}
