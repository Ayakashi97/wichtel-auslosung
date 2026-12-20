import type { TemplateVars } from './template';

export interface Recipient {
  name: string;
  email: string | null;
  phone: string | null;
}

/** draw = Link zur Ziehung, wish = Einladung zur Wunsch-Seite */
export type MessageKind = 'draw' | 'wish';

export interface OutgoingMessage {
  kind: MessageKind;
  to: Recipient;
  vars: TemplateVars;
  template: string;
}

export type SendResult = { ok: true; providerMessageId?: string } | { ok: false; error: string };

/** Gemeinsame Schnittstelle für Versandkanäle. wa.me ist kein Provider (kein Versand, nur Link). */
export interface NotificationProvider {
  channel: 'email' | 'whatsapp_api';
  label: string;
  /** Grund, warum der Kanal nicht nutzbar ist – oder null. */
  unavailable(kind: MessageKind): string | null;
  canReach(to: Recipient): boolean;
  send(msg: OutgoingMessage): Promise<SendResult>;
}
