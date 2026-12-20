import { redirect } from 'next/navigation';
import { Check } from 'lucide-react';
import { ensureSetupCode } from '@/lib/setup';
import { Field } from '@/components/ui';
import { ActionForm, SubmitButton } from '@/components/ui/client';
import { AuthShell } from '../login/shell';
import { setup } from './actions';

export default function SetupPage() {
  if (!ensureSetupCode()) redirect('/login');
  return (
    <AuthShell title="Einrichtung" subtitle="Den Setup-Code findest du im Log des Add-ons.">
      <ActionForm action={setup} className="space-y-3">
        <Field label="Setup-Code" name="code" inputMode="numeric" autoComplete="one-time-code" required autoFocus />
        <Field label="Name" name="name" autoComplete="name" required />
        <Field label="E-Mail" name="email" type="email" autoComplete="username" required />
        <Field label="Passwort" name="password" type="password" autoComplete="new-password" minLength={10} required hint="Mindestens 10 Zeichen" />
        <div className="flex justify-end pt-1">
          <SubmitButton icon={<Check />} label="Admin anlegen" />
        </div>
      </ActionForm>
    </AuthShell>
  );
}
