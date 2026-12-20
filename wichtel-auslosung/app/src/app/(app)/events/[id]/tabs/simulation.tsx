'use client';

import { FlaskConical, Users } from 'lucide-react';
import { IconButton, Section } from '@/components/ui';
import { ActionForm } from '@/components/ui/client';
import type { SimulationResult } from '@/lib/draw/simulate';
import { runSimulation } from '../actions';

const pct = (a: number, b: number) => `${((a / Math.max(b, 1)) * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 })} %`;
const num = (x: number, d = 2) => x.toLocaleString('de-DE', { maximumFractionDigits: d });

export function Simulation({ eventId, hasParticipants }: { eventId: number; hasParticipants: boolean }) {
  return (
    <ActionForm
      action={runSimulation}
      keepOpen
      render={(s) => {
        const r = s.data as SimulationResult | undefined;
        if (!r) return null;
        const ok = r.runs - r.failed;
        const rows: [string, string, string][] = [
          ['Läufe mit Vorjahres-Paar', pct(r.withRepeat, ok), pct(r.withRepeatBaseline, ok)],
          ['Ø Vorjahres-Paare pro Lauf', num(r.avgRepeats), num(r.avgRepeatsBaseline)],
          ['Max. Vorjahres-Paare', String(r.maxRepeats), '–'],
          ['Fallback (Backtracking)', pct(r.backtracking, ok), '–'],
          ['Unlösbar', String(r.failed), '–'],
          ['Ø Laufzeit', `${num(r.avgMs, 3)} ms`, '–'],
        ];
        return (
          <div className="-mt-6 mb-8 overflow-hidden rounded-xl bg-card text-[14px]">
            <table className="w-full">
              <caption className="px-4 pt-3 text-left text-[13px] text-label-2">
                {r.runs.toLocaleString('de-DE')} Durchläufe · {r.groupSize} Personen
              </caption>
              <thead>
                <tr className="text-left text-[12px] text-label-2">
                  <th className="px-4 py-2 font-medium">Kennzahl</th>
                  <th className="px-4 py-2 text-right font-medium">Mit Historie</th>
                  <th className="px-4 py-2 text-right font-medium">Ohne Regel</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(([k, a, b]) => (
                  <tr key={k} className="border-t border-separator">
                    <td className="px-4 py-2">{k}</td>
                    <td className="px-4 py-2 text-right font-medium tabular-nums">{a}</td>
                    <td className="px-4 py-2 text-right tabular-nums text-label-2">{b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }}
    >
      <input type="hidden" name="eventId" value={eventId} />
      <Section
        title="Algorithmus testen"
        footer="1.000 simulierte Ziehungen mit zufälligen Gruppen (6–10 Personen, Haushalte, ein Vorjahr) oder mit den Teilnehmenden dieses Events. Echte Daten werden nicht verändert."
        actions={
          <>
            {hasParticipants && <IconButton type="submit" name="mode" value="event" icon={<Users />} label="Mit diesen Teilnehmenden simulieren" />}
            <IconButton type="submit" name="mode" value="random" icon={<FlaskConical />} label="Zufallsgruppen simulieren" />
          </>
        }
      >
        <div className="px-4 py-3 text-[14px] text-label-2">Zeigt, wie oft Vorjahres-Paare trotz Historien-Regel vorkommen – im Vergleich zu einer Ziehung ohne Regel.</div>
      </Section>
    </ActionForm>
  );
}
