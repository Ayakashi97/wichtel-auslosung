import { db, t } from './db';

export function audit(
  action: string,
  opts: { userId?: number | null; eventId?: number | null; details?: Record<string, unknown> } = {},
) {
  db()
    .insert(t.auditLog)
    .values({ action, userId: opts.userId ?? null, eventId: opts.eventId ?? null, details: opts.details ?? null })
    .run();
}

export const AUDIT_LABELS: Record<string, string> = {
  SETUP_COMPLETED: 'Ersteinrichtung',
  LOGIN_SUCCESS: 'Anmeldung',
  LOGIN_FAILED: 'Anmeldung fehlgeschlagen',
  LOGOUT: 'Abmeldung',
  AUDIT_MODE_ENABLED: 'Audit-Modus aktiviert',
  AUDIT_MODE_DISABLED: 'Audit-Modus beendet',
  AUDIT_MODE_DENIED: 'Audit-Modus verweigert',
  ASSIGNMENTS_VIEWED: 'Zuordnungen eingesehen',
  DRAW_CREATED: 'Ausgelost',
  DRAW_DISCARDED: 'Auslosung verworfen',
  NOTIFICATION_SENT: 'Benachrichtigt',
  NOTIFICATION_FAILED: 'Versand fehlgeschlagen',
  MANUAL_LINK_GENERATED: 'wa.me-Link erzeugt',
  TOKEN_FIRST_OPENED: 'Ziehung erstmals aufgedeckt',
  WISH_INVITES_SENT: 'Wunsch-Links verschickt',
  WISHES_UPDATED: 'Wünsche eingetragen',
  EVENT_CREATED: 'Event angelegt',
  EVENT_DELETED: 'Event gelöscht',
  USER_CREATED: 'Admin angelegt',
  USER_UPDATED: 'Admin geändert',
  PASSWORD_CHANGED: 'Passwort geändert',
};
