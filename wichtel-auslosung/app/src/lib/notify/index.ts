import { emailProvider } from './email';
import { whatsappProvider } from './whatsapp-cloud';
import { waMeLink } from './wame';
import { renderText, type TemplateVars } from './template';
import type { MessageKind, Recipient } from './types';
import type { Channel } from '../db/schema';

export const providers = { email: emailProvider, whatsapp_api: whatsappProvider };

export type DeliverResult = { ok: true; link?: string; providerMessageId?: string } | { ok: false; error: string };

/** Einheitlicher Versand über alle Kanäle. wa.me verschickt nichts, sondern liefert einen Link zurück. */
export async function deliver(channel: Channel, kind: MessageKind, to: Recipient, vars: TemplateVars, template: string): Promise<DeliverResult> {
  if (channel === 'wa_me') {
    if (!to.phone) return { ok: false, error: 'Keine Handynummer hinterlegt.' };
    return { ok: true, link: waMeLink(to.phone, renderText(template, vars)) };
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
  { key: 'wa_me', label: 'wa.me-Link', disabled: null },
];
