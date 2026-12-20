import { redirect } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { getSession } from '@/lib/auth';
import { hasUsers } from '@/lib/setup';
import { Field } from '@/components/ui';
import { ActionForm, SubmitButton } from '@/components/ui/client';
import { AuthShell } from './shell';
import { login } from './actions';

export default async function LoginPage() {
  if (!hasUsers()) redirect('/setup');
  if (await getSession()) redirect('/');
  return (
    <AuthShell title="Wichtel-Auslosung" subtitle="Mit deinem Admin-Konto anmelden">
      <ActionForm action={login} className="space-y-3">
        <Field label="E-Mail" name="email" type="email" autoComplete="username" required autoFocus />
        <div className="flex items-end gap-3">
          <Field label="Passwort" name="password" type="password" autoComplete="current-password" required className="flex-1" />
          <SubmitButton icon={<ArrowRight />} label="Anmelden" />
        </div>
      </ActionForm>
    </AuthShell>
  );
}
