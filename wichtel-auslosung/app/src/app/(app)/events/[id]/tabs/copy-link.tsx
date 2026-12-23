'use client';

import { useState, useTransition, type ReactNode } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import { IconButton } from '@/components/ui';
import { copyText, useConfirm, type Confirm } from '@/components/ui/client';
import type { ActionState } from '@/lib/action';
import type { ManualMessage } from '@/lib/notify';

/**
 * Ein Klick: Link (über den manuellen Kanal) holen und kopieren. Der Status zählt das als manuell versendet.
 * Scheitert das Kopieren (z. B. Safari nach einem Server-Aufruf), erscheint der Link zum Markieren.
 */
export function CopyLink({
  action,
  eventId,
  participantId,
  icon,
  label,
  confirm,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  eventId: number;
  participantId: number;
  icon: ReactNode;
  label: string;
  confirm?: Confirm;
}) {
  const [pending, start] = useTransition();
  const [ask, dialog] = useConfirm(confirm);
  const [state, setState] = useState<{ done?: boolean; error?: string; fallback?: string }>({});
  return (
    <>
      <IconButton
        icon={pending ? <Loader2 className="animate-spin" /> : state.done ? <Check /> : icon}
        label={state.done ? 'Link kopiert' : label}
        size="sm"
        disabled={pending}
        onClick={async () => {
          if (!(await ask())) return;
          start(async () => {
            const fd = new FormData();
            fd.set('eventId', String(eventId));
            fd.set('participantId', String(participantId));
            fd.set('channel', 'wa_me');
            const res = await action({}, fd);
            const link = (res.data as ManualMessage[] | undefined)?.[0]?.link;
            if (!link) return setState({ error: res.error ?? 'Kein Link erhalten.' });
            setState((await copyText(link)) ? { done: true } : { fallback: link });
            setTimeout(() => setState((s) => (s.done ? {} : s)), 2000);
          });
        }}
      />
      {dialog}
      {(state.error || state.fallback) && (
        <div role="alert" className="fixed inset-x-0 bottom-6 z-50 mx-auto w-[min(520px,92vw)] rounded-xl bg-card p-3 text-[14px] shadow-xl ring-1 ring-separator">
          {state.error ? (
            <p className="text-red">{state.error}</p>
          ) : (
            <>
              <p className="mb-2 text-label-2">Kopieren wurde vom Browser blockiert – Link markieren und kopieren:</p>
              <input readOnly value={state.fallback} autoFocus onFocus={(e) => e.currentTarget.select()} aria-label="Link" className="w-full rounded-lg bg-fill px-3 py-2 text-[13px]" />
            </>
          )}
          <div className="mt-2 flex justify-end">
            <IconButton icon={<X />} label="Schließen" size="sm" variant="ghost" onClick={() => setState({})} />
          </div>
        </div>
      )}
    </>
  );
}
