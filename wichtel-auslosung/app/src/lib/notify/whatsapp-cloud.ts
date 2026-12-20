import { env } from '../env';
import type { NotificationProvider } from './types';

/**
 * WhatsApp Cloud API (Meta). Vom Unternehmen gestartete Nachrichten brauchen ein freigegebenes Template
 * mit vier Body-Parametern in dieser Reihenfolge: {{1}} Name, {{2}} Event, {{3}} Budget, {{4}} Link –
 * je eins für die Ziehung und für die Wunsch-Einladung.
 */
export const whatsappProvider: NotificationProvider = {
  channel: 'whatsapp_api',
  label: 'WhatsApp API',
  unavailable(kind) {
    const e = env();
    if (!e.whatsapp_token || !e.whatsapp_phone_number_id) return 'WhatsApp Cloud API ist nicht konfiguriert (whatsapp_token, whatsapp_phone_number_id).';
    if (kind === 'wish' && !e.whatsapp_wish_template_name) return 'Für Wunsch-Einladungen fehlt whatsapp_wish_template_name.';
    if (kind === 'draw' && !e.whatsapp_template_name) return 'Es fehlt whatsapp_template_name.';
    return null;
  },
  canReach: (to) => !!to.phone,
  async send({ kind, to, vars }) {
    const e = env();
    try {
      const res = await fetch(`https://graph.facebook.com/${e.whatsapp_api_version}/${e.whatsapp_phone_number_id}/messages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${e.whatsapp_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: to.phone!.replace(/^\+/, ''),
          type: 'template',
          template: {
            name: kind === 'wish' ? e.whatsapp_wish_template_name : e.whatsapp_template_name,
            language: { code: e.whatsapp_template_lang },
            components: [
              { type: 'body', parameters: [vars.name, vars.event, vars.budget, vars.link].map((text) => ({ type: 'text', text })) },
            ],
          },
        }),
        signal: AbortSignal.timeout(15_000),
      });
      const json = (await res.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { message?: string } };
      if (!res.ok) return { ok: false, error: `HTTP ${res.status}: ${json.error?.message ?? 'unbekannter Fehler'}` };
      return { ok: true, providerMessageId: json.messages?.[0]?.id };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  },
};
