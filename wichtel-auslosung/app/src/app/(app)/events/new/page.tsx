import { desc } from 'drizzle-orm';
import { Check } from 'lucide-react';
import { db, t } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Field, PageHeader, Row, Section, Select, Toggle } from '@/components/ui';
import { ActionForm, SubmitButton } from '@/components/ui/client';
import { createEvent } from './actions';

export default async function NewEventPage() {
  await requirePermission('event.manage');
  const previous = db().select().from(t.events).orderBy(desc(t.events.year), desc(t.events.id)).all();
  const year = new Date().getFullYear();
  return (
    <>
      <PageHeader title="Neues Event" />
      <ActionForm action={createEvent}>
        <Section>
          <div className="space-y-4 p-4">
            <Field label="Name" name="name" defaultValue={`Wichteln ${year}`} required maxLength={100} />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Jahr" name="year" type="number" defaultValue={year} min={2000} max={2100} required />
              <Field label="Budget (€)" name="budget" inputMode="decimal" placeholder="25" />
            </div>
          </div>
        </Section>
        {previous.length > 0 && (
          <Section
            title="Vorjahr"
            footer="Die Historie folgt dieser Kette: 2026 verweist auf 2025, 2025 auf 2024 usw. Paare aus dem Vorjahres-Event werden vermieden."
          >
            <div className="p-4">
              <Select label="Vorjahres-Event" name="previousEventId" defaultValue={String(previous[0].id)}>
                <option value="">– keins –</option>
                {previous.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.year})</option>)}
              </Select>
            </div>
            <Row><Toggle label="Teilnehmende übernehmen" hint="Personen, Haushalte, Budgets und Ausschlüsse – Wünsche werden neu gesammelt" name="copyParticipants" defaultChecked /></Row>
          </Section>
        )}
        <div className="flex justify-end"><SubmitButton icon={<Check />} label="Event anlegen" /></div>
      </ActionForm>
    </>
  );
}
