import { emailProvider } from './email';
import { whatsappProvider } from './whatsapp-cloud';
import { waMeLink } from './wame';
import { renderText, type TemplateVars } from './template';
import type { MessageKind, Recipient } from './types';
import type { Channel } from '../db/schema';

export const providers = { email: emailProvider, whatsapp_api: whatsappProvider };

/** Manueller Versand: fertiger Text zum Kopieren, dazu ein wa.me-Link, falls eine Handynummer da ist. */
export type ManualMessage = { name: string; text: string; link: string; wa: string | null };

export type DeliverResult =
  | { ok: true; manual?: Omit<ManualMessage, 'name'>; providerMessageId?: string }
  | { ok: false; error: string };

/** Einheitlicher Versand über alle Kanäle. wa.me verschickt nichts, sondern liefert einen Link zurück. */
export async function deliver(channel: Channel, kind: MessageKind, to: Recipient, vars: TemplateVars, template: string): Promise<DeliverResult> {
  if (channel === 'wa_me') {
    const text = renderText(template, vars);
    return { ok: true, manual: { text, link: vars.link, wa: to.phone ? waMeLink(to.phone, text) : null } };
  }
  const provider = providers[channel];
  const reason = provider.unavailable(kind);
  if (reason) return { ok: false, error: reason };
  if (!provider.canReach(to)) return { ok: false, error: channel === 'email' ? 'Keine E-Mail-Adresse hinterlegt.' : 'Keine Handynummer hinterlegt.' };
  return provider.send({ kind, to, vars, template });
}

export const channelOptions = (kind: MessageKind) => [
  { key: 'email', label: 'E-Mail', disabled: providers.email.unavailable(kind) },
  { key: 'whatsapp_api', label: 'WhatsApp API', disabled: providers.whatsapp_api.unavailable(kind) },
  { key: 'wa_me', label: 'Manuell / wa.me', disabled: null },
];
