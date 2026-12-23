import { eq } from 'drizzle-orm';
import { AlertTriangle, Check, Eye, Gift, Link, Pencil, Send, Ticket } from 'lucide-react';
import { db, t } from '@/lib/db';
import { activeDraw, listParticipants } from '@/lib/events';
import { channelOptions } from '@/lib/notify';
import { Badge, Banner, Row, Section, TextArea, fmtDate } from '@/components/ui';
import { env } from '@/lib/env';
import { ActionForm, Sheet, SubmitButton } from '@/components/ui/client';
import { saveTemplate, sendNotifications, sendWishInvites } from '../notify-actions';
import { Preview } from './preview';
import { SendForm } from './send-form';
import { CopyLink } from './copy-link';
import type { Ev } from './types';

const STATUS = {
  pending: { label: 'Ziehung offen', tone: 'gray' },
  sent: { label: 'Ziehung gesendet', tone: 'green' },
  failed: { label: 'Versand fehlgeschlagen', tone: 'red' },
  manual_link_generated: { label: 'Ziehungs-Link erzeugt', tone: 'blue' },
} as const;
const CHANNEL_LABEL = { email: 'E-Mail', whatsapp_api: 'WhatsApp', wa_me: 'Link' };

function TemplateSheet({ ev, kind }: { ev: Ev; kind: 'draw' | 'wish' }) {
  return (
    <Sheet icon={<Pencil />} label="Vorlage bearbeiten" title={kind === 'wish' ? 'Vorlage: Wunsch-Einladung' : 'Vorlage: Auslosung'}>
      <ActionForm action={saveTemplate} className="space-y-3">
        <input type="hidden" name="eventId" value={ev.id} />
        <input type="hidden" name="kind" value={kind} />
        <TextArea
          label="Text"
          name="template"
          defaultValue={kind === 'wish' ? ev.wishTemplate : ev.messageTemplate}
          className="min-h-56"
          required
          hint={
            kind === 'wish'
              ? 'Platzhalter: {{name}}, {{event}}, {{budget}}, {{link}} (Link zur Wunsch-Seite).'
              : 'Platzhalter: {{name}}, {{event}}, {{budget}}, {{link}}. Die gezogene Person steht nie im Text – nur hinter dem Link.'
          }
        />
        <div className="flex justify-end"><SubmitButton icon={<Check />} label="Vorlage speichern" /></div>
      </ActionForm>
    </Sheet>
  );
}

export function SendTab({ ev }: { ev: Ev }) {
  const d = activeDraw(ev.id);
  const parts = listParticipants(ev.id);
  const notes = new Map(d ? db().select().from(t.notifications).where(eq(t.notifications.drawId, d.id)).all().map((n) => [n.participantId, n]) : []);
  const wishChannels = channelOptions('wish');
  const drawChannels = channelOptions('draw');
  const wishes = parts.filter((x) => x.p.wishUpdatedAt).length;
  const uninvited = parts.filter((x) => !x.p.wishInvitedAt).length;
  const unsent = parts.filter((x) => !['sent', 'manual_link_generated'].includes(notes.get(x.p.id)?.status ?? '')).length;
  const sendAll = (title: string, count: number, link: string) =>
    count > 0
      ? {
          title,
          text: `${count === 1 ? 'Eine Person bekommt' : `${count} Personen bekommen`} über den gewählten Kanal ihren ${link}. Verschickte Nachrichten lassen sich nicht zurückholen.`,
          icon: <Send />,
          label: 'Senden',
        }
      : undefined;

  const publicUrl = env().public_url;
  return (
    <>
      {!publicUrl && (
        <Banner icon={<AlertTriangle />}>
          <strong>Keine öffentliche Adresse gesetzt.</strong> Links zeigen auf die Adresse, unter der du gerade angemeldet bist
          – von unterwegs ist sie meist nicht erreichbar. Trage in den Add-on-Optionen <code>public_url</code> ein (z. B. deine
          Proxy-Domain) und starte das Add-on neu.
        </Banner>
      )}
      <Section
        title="1 · Wünsche sammeln"
        footer={`Jede Person bekommt einen eigenen Link und trägt dort Wünsche und Tipps ein – am besten etwa eine Woche vor der Auslosung. Änderungen sind jederzeit möglich, die Ziehungs-Seite zeigt immer den aktuellen Stand. ${wishes}/${parts.length} haben Wünsche eingetragen.`}
        actions={
          <>
            <Sheet icon={<Eye />} label="Vorschau" title="Vorschau: Wunsch-Einladung">
              <Preview eventId={ev.id} kind="wish" />
            </Sheet>
            <TemplateSheet ev={ev} kind="wish" />
          </>
        }
      >
        <div className="p-4"><SendForm action={sendWishInvites} eventId={ev.id} channels={wishChannels} label="Wunsch-Links an alle Nicht-Eingeladenen senden" confirm={sendAll('Wunsch-Links senden?', uninvited, 'Wunsch-Link')} /></div>
      </Section>

      <Section
        title="2 · Auslosung verschicken"
        footer="Ein neuer Versand an eine Person ersetzt ihren bisherigen Link. Fehlgeschlagene Versuche lassen alte Links gültig."
        actions={
          <>
            <Sheet icon={<Eye />} label="Vorschau" title="Vorschau: Auslosung">
              <Preview eventId={ev.id} kind="draw" />
            </Sheet>
            <TemplateSheet ev={ev} kind="draw" />
          </>
        }
      >
        <div className="p-4">
          {d ? (
            <SendForm action={sendNotifications} eventId={ev.id} channels={drawChannels} label="An alle Offenen senden" confirm={sendAll('Auslosung verschicken?', unsent, 'Ziehungs-Link')} />
          ) : (
            <p className="text-[14px] text-label-2">Möglich, sobald ausgelost wurde.</p>
          )}
        </div>
      </Section>

      <Section title="Status">
        {parts.map(({ p, person }) => {
          const n = notes.get(p.id);
          const st = STATUS[n?.status ?? 'pending'];
          const replace = p.revealTokenHash
            ? { title: 'Link ersetzen?', text: `${person.name} hat schon einen Ziehungs-Link. Ein neuer macht den alten ungültig.`, icon: <Check />, label: 'Neuen Link erzeugen' }
            : undefined;
          return (
            <Row key={p.id}>
              {/* Raster statt Umbruch: Name und Icons bleiben in einer Zeile, auf dem Handy rutscht nur der Status darunter */}
              <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2">
                <div className="break-words font-medium">{person.name}</div>
                <div className="flex items-center gap-1 sm:row-span-2 sm:gap-1.5">
                  <CopyLink action={sendWishInvites} eventId={ev.id} participantId={p.id} icon={<Link />} label="Wunsch-Link kopieren" />
                  <Sheet icon={<Gift />} label="Wunsch-Link senden" title={`Wunsch-Link an ${person.name}`}>
                    <SendForm action={sendWishInvites} eventId={ev.id} participantId={p.id} channels={wishChannels} label="Wunsch-Link senden" />
                  </Sheet>
                  {d && (
                    <>
                      <span className="mx-1 hidden h-5 w-px bg-separator sm:block" aria-hidden />
                      <CopyLink
                        action={sendNotifications}
                        eventId={ev.id}
                        participantId={p.id}
                        icon={<Ticket />}
                        label={replace ? 'Neuen Ziehungs-Link kopieren (ersetzt den alten)' : 'Ziehungs-Link kopieren'}
                        confirm={replace}
                      />
                      <Sheet icon={<Send />} label="Ziehung an diese Person senden" title={`Ziehung an ${person.name}`}>
                        <SendForm action={sendNotifications} eventId={ev.id} participantId={p.id} channels={drawChannels} label="Ziehung senden" confirm={replace} />
                      </Sheet>
                    </>
                  )}
                </div>
                <div className="col-span-2 mt-1 flex min-w-0 flex-wrap items-center gap-1.5 text-[12px] text-label-2 sm:col-span-1">
                  {p.wishUpdatedAt ? <Badge tone="green">Wünsche da</Badge> : p.wishInvitedAt ? <Badge tone="blue">Eingeladen</Badge> : <Badge>Nicht eingeladen</Badge>}
                  {d && <Badge tone={st.tone}>{st.label}</Badge>}
                  {p.firstRevealedAt && <Badge tone="green">Ziehung aufgedeckt</Badge>}
                  {p.wishInviteError && <span className="text-red">Einladung: {p.wishInviteError}</span>}
                  {p.wishUpdatedAt && <span>Wünsche vom {fmtDate(p.wishUpdatedAt)}</span>}
                  {n && <span>Ziehung per {CHANNEL_LABEL[n.channel]} · {fmtDate(n.updatedAt)}</span>}
                  {n?.error && <span className="text-red">{n.error}</span>}
                </div>
              </div>
            </Row>
          );
        })}
      </Section>
    </>
  );
}
