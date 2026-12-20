'use client';

import { ExternalLink, Send } from 'lucide-react';
import { iconButtonClass } from '@/components/ui';
import { ActionForm, CopyButton, SubmitButton } from '@/components/ui/client';
import type { ActionState } from '@/lib/action';

export type ChannelOption = { key: string; label: string; disabled: string | null };

export function SendForm({
  action,
  eventId,
  participantId,
  channels,
  label,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  eventId: number;
  participantId?: number;
  channels: ChannelOption[];
  label: string;
}) {
  const first = channels.find((c) => !c.disabled)?.key;
  return (
    <ActionForm
      action={action}
      keepOpen
      className="space-y-3"
      render={(s) => {
        const links = s.data as { name: string; link: string }[] | undefined;
        return (
          <>
            {s.ok && <p role="status" className="mt-3 rounded-lg bg-green/12 px-3 py-2 text-[14px]">{s.ok}</p>}
            {links && (
              <div className="mt-3 overflow-hidden rounded-xl bg-card">
                <p className="px-4 pt-3 text-[13px] text-label-2">
                  Öffnet WhatsApp mit fertiger Nachricht. Der Link wird nur jetzt angezeigt. Der persönliche Link zeigt beim Öffnen, ob er schon einmal geöffnet wurde.
                </p>
                {links.map((l) => (
                  <div key={l.name} className="flex items-center gap-2 border-t border-separator px-4 py-2 first-of-type:border-0">
                    <span className="flex-1 font-medium">{l.name}</span>
                    <a href={l.link} target="_blank" rel="noreferrer noopener" aria-label={`WhatsApp für ${l.name} öffnen`} data-tip="In WhatsApp öffnen" className={iconButtonClass('plain', 'sm')}>
                      <ExternalLink />
                    </a>
                    <CopyButton text={l.link} label="Link kopieren" />
                  </div>
                ))}
              </div>
            )}
          </>
        );
      }}
    >
      <input type="hidden" name="eventId" value={eventId} />
      {participantId && <input type="hidden" name="participantId" value={participantId} />}
      <fieldset className="flex items-center gap-3">
        <legend className="sr-only">Kanal</legend>
        <div className="inline-flex flex-1 rounded-[9px] bg-fill p-0.5">
          {channels.map((c) => (
            <label key={c.key} title={c.disabled ?? undefined} className="flex-1 has-disabled:opacity-40">
              <input type="radio" name="channel" value={c.key} defaultChecked={c.key === first} disabled={!!c.disabled} className="peer sr-only" />
              <span className="block cursor-pointer whitespace-nowrap rounded-[7px] px-3 py-1 text-center text-[13px] font-medium text-label-2 transition peer-checked:bg-card peer-checked:text-label peer-checked:shadow-sm peer-focus-visible:ring-3 peer-focus-visible:ring-accent/40">
                {c.label}
              </span>
            </label>
          ))}
        </div>
        <SubmitButton icon={<Send />} label={label} />
      </fieldset>
    </ActionForm>
  );
}
