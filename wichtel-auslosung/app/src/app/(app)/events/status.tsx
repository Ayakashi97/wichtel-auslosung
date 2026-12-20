import { Badge } from '@/components/ui';
import type { EventStatus } from '@/lib/db/schema';

const map: Record<EventStatus, { label: string; tone: 'gray' | 'blue' | 'green' | 'orange' }> = {
  draft: { label: 'Entwurf', tone: 'gray' },
  drawn: { label: 'Ausgelost', tone: 'blue' },
  notified: { label: 'Benachrichtigt', tone: 'green' },
};

export const StatusBadge = ({ status }: { status: EventStatus }) => <Badge tone={map[status].tone}>{map[status].label}</Badge>;
