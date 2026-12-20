export type Action = 'event.manage' | 'user.manage' | 'assignment.reveal' | 'audit.enable';

export interface Actor {
  canAudit: boolean;
  disabledAt: Date | null;
  auditUntil: Date | null;
}

/** Eine Rolle (Admin). Einziges Zusatzrecht: canAudit. Einsicht in Zuordnungen nur bei aktivem Audit-Modus. */
export function can(actor: Actor, action: Action, now = new Date()): boolean {
  if (actor.disabledAt) return false;
  switch (action) {
    case 'event.manage':
    case 'user.manage':
      return true;
    case 'audit.enable':
      return actor.canAudit;
    case 'assignment.reveal':
      return actor.canAudit && !!actor.auditUntil && actor.auditUntil > now;
  }
}

export const auditActive = (actor: Actor, now = new Date()) => can(actor, 'assignment.reveal', now);
