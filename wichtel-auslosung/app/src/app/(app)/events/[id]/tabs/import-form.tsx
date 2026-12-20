'use client';

import { useState } from 'react';
import { Check, Eye } from 'lucide-react';
import { IconButton, TextArea } from '@/components/ui';
import { ActionForm, FileInput } from '@/components/ui/client';
import type { ImportRow } from '@/lib/import';
import { importParticipants } from '../actions';

type Preview = { rows: ImportRow[]; errors: string[]; committed: boolean };

export function ImportForm({ eventId }: { eventId: number }) {
  // kontrolliert: React setzt Formulare nach einer Action zurück, der Text muss für „Übernehmen“ bleiben
  const [text, setText] = useState('');
  return (
    <ActionForm
      action={importParticipants}
      keepOpen
      className="space-y-3"
      render={(s) => {
        const d = s.data as Preview | undefined;
        if (!d) return null;
        return (
          <div className="mt-3 space-y-2 text-[14px]">
            {s.ok && <p className="rounded-lg bg-green/12 px-3 py-2">{s.ok}</p>}
            {d.errors.map((e) => <p key={e} className="rounded-lg bg-red/12 px-3 py-2 text-red">{e}</p>)}
            {!d.committed && d.rows.length > 0 && (
              <div className="overflow-hidden rounded-lg bg-card">
                {d.rows.map((r) => (
                  <div key={r.line} className="flex gap-2 border-b border-separator px-3 py-1.5 last:border-0">
                    <span className="font-medium">{r.name}</span>
                    <span className="truncate text-label-2">{[r.email, r.phone, r.household && `Haushalt ${r.household}`].filter(Boolean).join(' · ')}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      }}
    >
      <input type="hidden" name="eventId" value={eventId} />
      <FileInput onText={setText} />
      <TextArea
        value={text}
        onChange={(e) => setText(e.target.value)}
        label="CSV oder JSON"
        name="data"
        required
        className="min-h-40 font-mono text-[13px]"
        placeholder={'name;email;phone;household;budget;wishlist\nAnna Muster;anna@example.com;0171 1234567;A;;Bücher'}
        hint="Spalten: name, email, phone, household, budget, wishlist, notes. Erst prüfen, dann übernehmen."
      />
      <div className="flex justify-end gap-2">
        <IconButton type="submit" name="mode" value="preview" icon={<Eye />} label="Prüfen" />
        <IconButton type="submit" name="mode" value="commit" icon={<Check />} label="Übernehmen" variant="primary" />
      </div>
    </ActionForm>
  );
}
