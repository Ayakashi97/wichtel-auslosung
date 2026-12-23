'use client';

import { ExternalLink, Link, Send } from 'lucide-react';
import { iconButtonClass } from '@/components/ui';
import { ActionForm, CopyButton, SubmitButton, type Confirm } from '@/components/ui/client';
import type { ActionState } from '@/lib/action';
import type { ManualMessage } from '@/lib/notify';

export type ChannelOption = { key: string; label: string; disabled: string | null };

export function SendForm({
  action,
  eventId,
  participantId,
  channels,
  label,
  confirm,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  eventId: number;
  participantId?: number;
  channels: ChannelOption[];
  label: string;
  confirm?: Confirm;
}) {
  const first = channels.find((c) => !c.disabled)?.key;
  return (
    <ActionForm
      action={action}
      keepOpen
      confirm={confirm}
      className="space-y-3"
      render={(s) => {
        const links = s.data as ManualMessage[] | undefined;
        return (
          <>
            {s.ok && <p role="status" className="mt-3 rounded-lg bg-green/12 px-3 py-2 text-[14px]">{s.ok}</p>}
            {links && (
              <div className="mt-3 overflow-hidden rounded-xl bg-card">
                <p className="px-4 pt-3 text-[13px] text-label-2">
                  Nachricht kopieren und in einen beliebigen Messenger einfügen – oder direkt in WhatsApp öffnen. Die Links werden nur jetzt angezeigt.
                </p>
                {links.map((l) => (
                  <div key={l.name} className="border-t border-separator px-4 py-2 first-of-type:border-0">
                    <div className="flex items-center gap-2">
                      <span className="flex-1 font-medium">{l.name}</span>
                      {l.wa && (
                        <a href={l.wa} target="_blank" rel="noreferrer noopener" aria-label={`WhatsApp für ${l.name} öffnen`} data-tip="In WhatsApp öffnen" className={iconButtonClass('plain', 'sm')}>
                          <ExternalLink />
                        </a>
                      )}
                      <CopyButton text={l.link} label="Nur Link kopieren" icon={<Link />} />
                      <CopyButton text={l.text} label="Nachricht kopieren" />
                    </div>
                    <details className="mt-1 text-[13px]">
                      <summary className="cursor-pointer text-label-2">Text anzeigen</summary>
                      <textarea readOnly value={l.text} aria-label={`Nachricht für ${l.name}`} className="mt-1 h-32 w-full rounded-lg bg-fill p-2 text-[13px]" onFocus={(e) => e.currentTarget.select()} />
                    </details>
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
      <fieldset className="flex min-w-0 items-center gap-3">
        <legend className="sr-only">Kanal</legend>
        <div className="flex min-w-0 flex-1 rounded-[9px] bg-fill p-0.5">
          {channels.map((c) => (
            <label key={c.key} title={c.disabled ?? undefined} className="min-w-0 flex-1 has-disabled:opacity-40">
              <input type="radio" name="channel" value={c.key} defaultChecked={c.key === first} disabled={!!c.disabled} className="peer sr-only" />
              <span className="block cursor-pointer truncate rounded-[7px] px-2 py-1 text-center text-[13px] font-medium text-label-2 transition peer-checked:bg-card peer-checked:text-label peer-checked:shadow-sm peer-focus-visible:ring-3 peer-focus-visible:ring-accent/40">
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
