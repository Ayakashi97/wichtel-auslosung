import { Field, TextArea } from '@/components/ui';

export function ParticipantFields({
  defaults = {},
  budgetPlaceholder,
}: {
  defaults?: Partial<Record<'name' | 'email' | 'phone' | 'household' | 'budget' | 'wishlist' | 'notes', string>>;
  budgetPlaceholder: string;
}) {
  return (
    <>
      <Field label="Name" name="name" defaultValue={defaults.name} required maxLength={100} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="E-Mail" name="email" type="email" defaultValue={defaults.email} />
        <Field label="Handy" name="phone" type="tel" defaultValue={defaults.phone} placeholder="0171 1234567" hint="Wird als +49… gespeichert" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Haushalt" name="household" defaultValue={defaults.household} hint="Gleicher Haushalt zieht sich nicht" />
        <Field label="Eigenes Budget (€)" name="budget" inputMode="decimal" defaultValue={defaults.budget} placeholder={budgetPlaceholder} hint="Leer = Event-Budget" />
      </div>
      <TextArea label="Wünsche & Tipps" name="wishlist" defaultValue={defaults.wishlist} maxLength={2000} hint="Trägt die Person normalerweise selbst über ihren Wunsch-Link ein" />
      <TextArea label="Notizen" name="notes" defaultValue={defaults.notes} maxLength={2000} hint="Nur für Admins" />
    </>
  );
}
