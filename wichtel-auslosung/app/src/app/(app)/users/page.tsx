import { asc } from 'drizzle-orm';
import { Check, KeyRound, ShieldCheck, ShieldOff, UserCheck, UserPlus, UserX } from 'lucide-react';
import { db, t } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Badge, Field, PageHeader, Row, Section, Toggle, fmtDate } from '@/components/ui';
import { ActionForm, InlineAction, Sheet, SubmitButton } from '@/components/ui/client';
import { changeOwnPassword, createUser, updateUser } from './actions';

export default async function UsersPage() {
  const { user: me } = await requirePermission('user.manage');
  const users = db().select().from(t.users).orderBy(asc(t.users.name)).all();

  return (
    <>
      <PageHeader
        title="Admins"
        subtitle="Alle Admins verwalten Events. Zuordnungen sehen nur Admins mit Audit-Recht – und nur im Audit-Modus."
        actions={
          <Sheet icon={<UserPlus />} label="Admin hinzufügen" title="Admin hinzufügen" variant="primary">
            <ActionForm action={createUser} className="space-y-3">
              <Field label="Name" name="name" required />
              <Field label="E-Mail" name="email" type="email" required />
              <Field label="Passwort" name="password" type="password" minLength={10} required autoComplete="new-password" />
              {me.canAudit && <Toggle label="Audit-Recht" hint="Darf Zuordnungen im Audit-Modus einsehen" name="canAudit" />}
              <div className="flex justify-end"><SubmitButton icon={<Check />} label="Anlegen" /></div>
            </ActionForm>
          </Sheet>
        }
      />
      <Section footer="Eigene Rechte lassen sich nicht selbst ändern. Der letzte aktive Admin kann nicht deaktiviert werden.">
        {users.map((u) => {
          const self = u.id === me.id;
          return (
            <Row key={u.id}>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 font-medium">
                  <span className={u.disabledAt ? 'text-label-3 line-through' : ''}>{u.name}</span>
                  {self && <Badge>Du</Badge>}
                  {u.canAudit && <Badge tone="orange">Audit-Recht</Badge>}
                  {u.disabledAt && <Badge tone="red">Deaktiviert</Badge>}
                </div>
                <div className="truncate text-[13px] text-label-2">{u.email} · seit {fmtDate(u.createdAt)}</div>
              </div>
              {self ? (
                <Sheet icon={<KeyRound />} label="Eigenes Passwort ändern" title="Passwort ändern">
                  <ActionForm action={changeOwnPassword} className="space-y-3" keepOpen>
                    <Field label="Aktuelles Passwort" name="current" type="password" required autoComplete="current-password" />
                    <Field label="Neues Passwort" name="password" type="password" minLength={10} required autoComplete="new-password" />
                    <div className="flex justify-end"><SubmitButton icon={<Check />} label="Speichern" /></div>
                  </ActionForm>
                </Sheet>
              ) : (
                <div className="flex items-center gap-2">
                  {me.canAudit && (
                    <InlineAction action={updateUser} fields={{ id: u.id, op: 'toggleAudit' }} icon={u.canAudit ? <ShieldOff /> : <ShieldCheck />} label={u.canAudit ? 'Audit-Recht entziehen' : 'Audit-Recht geben'} confirm={
                      u.canAudit
                        ? { title: 'Audit-Recht entziehen?', text: `${u.name} kann Zuordnungen dann nicht mehr einsehen. Ein laufender Audit-Modus endet sofort.`, icon: <ShieldOff />, label: 'Entziehen', danger: true }
                        : { title: 'Audit-Recht geben?', text: `${u.name} kann dann im Audit-Modus alle Zuordnungen einsehen.`, icon: <ShieldCheck />, label: 'Geben' }
                    } />
                  )}
                  {(me.canAudit || !u.canAudit) && <Sheet icon={<KeyRound />} label="Passwort setzen" title={`Passwort für ${u.name}`}>
                    <ActionForm
                      action={updateUser}
                      className="space-y-3"
                      confirm={{ title: 'Passwort ersetzen?', text: `Das bisherige Passwort von ${u.name} gilt dann nicht mehr. Die Person wird überall abgemeldet.`, icon: <Check />, label: 'Ersetzen', danger: true }}
                    >
                      <input type="hidden" name="id" value={u.id} />
                      <input type="hidden" name="op" value="setPassword" />
                      <Field label="Neues Passwort" name="password" type="password" minLength={10} required autoComplete="new-password" />
                      <div className="flex justify-end"><SubmitButton icon={<Check />} label="Speichern" /></div>
                    </ActionForm>
                  </Sheet>}
                  <InlineAction action={updateUser} fields={{ id: u.id, op: 'toggleDisabled' }} icon={u.disabledAt ? <UserCheck /> : <UserX />} label={u.disabledAt ? 'Aktivieren' : 'Deaktivieren'} variant={u.disabledAt ? 'plain' : 'danger'} confirm={
                    u.disabledAt
                      ? { title: `${u.name} aktivieren?`, text: 'Die Person kann sich danach wieder mit ihrem bisherigen Passwort anmelden.', icon: <UserCheck />, label: 'Aktivieren' }
                      : { title: `${u.name} deaktivieren?`, text: 'Die Person wird sofort abgemeldet und kann sich nicht mehr anmelden. Du kannst das jederzeit rückgängig machen.', icon: <UserX />, label: 'Deaktivieren', danger: true }
                  } />
                </div>
              )}
            </Row>
          );
        })}
      </Section>
    </>
  );
}
