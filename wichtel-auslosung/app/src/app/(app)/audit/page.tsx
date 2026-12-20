import { requirePermission } from '@/lib/auth';
import { PageHeader } from '@/components/ui';
import { AuditList } from './list';

export default async function AuditPage() {
  await requirePermission('event.manage');
  return (
    <>
      <PageHeader title="Audit-Log" subtitle="Anmeldungen, Auslosungen, Versand und jede Einsicht in Zuordnungen." />
      <AuditList limit={500} />
    </>
  );
}
