'use client';

import { Eye } from 'lucide-react';
import { ActionForm, SubmitButton } from '@/components/ui/client';
import { previewMessages } from '../notify-actions';

export function Preview({ eventId, kind }: { eventId: number; kind: 'draw' | 'wish' }) {
  return (
    <ActionForm
      action={previewMessages}
      keepOpen
      render={(s) => {
        const items = s.data as { name: string; to: string; text: string }[] | undefined;
        if (!items) return null;
        return (
          <div className="mt-3 space-y-3">
            {items.map((m) => (
              <article key={m.name} className="rounded-xl bg-card p-4">
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <span className="font-medium">{m.name}</span>
                  <span className="truncate text-[12px] text-label-2">{m.to}</span>
                </div>
                <p className="whitespace-pre-wrap text-[14px]">{m.text}</p>
              </article>
            ))}
          </div>
        );
      }}
    >
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="kind" value={kind} />
      <div className="flex items-center justify-between gap-3">
        <p className="text-[14px] text-label-2">Trockenlauf: so sehen die Nachrichten aus. Es wird nichts verschickt.</p>
        <SubmitButton icon={<Eye />} label="Vorschau erzeugen" variant="plain" />
      </div>
    </ActionForm>
  );
}
