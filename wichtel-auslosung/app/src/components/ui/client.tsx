'use client';

import { createContext, startTransition, useActionState, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { Check, Copy, Loader2, X } from 'lucide-react';
import { IconButton, type Variant } from './index';
import type { ActionState } from '@/lib/action';

const SheetCtx = createContext<() => void>(() => {});
const PendingCtx = createContext(false);

/** Modales Sheet (native <dialog>) mit Icon-Trigger. */
export function Sheet({
  icon,
  label,
  title,
  variant,
  children,
}: {
  icon: ReactNode;
  label: string;
  title: string;
  variant?: Variant;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const close = () => ref.current?.close();
  return (
    <>
      <IconButton
        icon={icon}
        label={label}
        variant={variant}
        onClick={() => {
          setOpen(true);
          ref.current?.showModal();
        }}
      />
      <dialog
        ref={ref}
        onClose={() => setOpen(false)}
        aria-label={title}
        className="m-auto w-[min(560px,calc(100vw-24px))] rounded-2xl bg-bg p-0 text-label shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 px-5 pb-2 pt-4">
          <h2 className="text-[17px] font-semibold">{title}</h2>
          <IconButton icon={<X />} label="Schließen" variant="ghost" size="sm" onClick={close} />
        </div>
        <div className="max-h-[75vh] overflow-y-auto px-5 pb-5">
          {/* Inhalt erst rendern, wenn offen: Formulare starten dann jedes Mal frisch */}
          <SheetCtx.Provider value={close}>{open && children}</SheetCtx.Provider>
        </div>
      </dialog>
    </>
  );
}

export function SubmitButton({ icon, label, variant = 'primary' }: { icon: ReactNode; label: string; variant?: Variant }) {
  const formStatus = useFormStatus();
  const pending = useContext(PendingCtx) || formStatus.pending;
  return (
    <IconButton
      type="submit"
      icon={pending ? <Loader2 className="animate-spin" /> : icon}
      label={label}
      variant={variant}
      disabled={pending}
      aria-busy={pending}
    />
  );
}

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

/** Formular mit Server Action: zeigt Fehler/Erfolg, schließt das umgebende Sheet bei Erfolg. */
export function ActionForm({
  action,
  children,
  className = '',
  keepOpen = false,
  render,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  keepOpen?: boolean;
  render?: (state: ActionState) => ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const close = useContext(SheetCtx);
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (state.ok && !keepOpen) close();
    if (state.error) errorRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [state, keepOpen, close]);
  return (
    <form
      className={className}
      // Nicht über das action-Prop: React 19 leert danach das Formular – bei Fehlern wären die Eingaben weg
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => formAction(fd));
      }}
    >
      <PendingCtx.Provider value={pending}>{children}</PendingCtx.Provider>
      {state.error && (
        <p ref={errorRef} role="alert" className="mt-3 rounded-lg bg-red/12 px-3 py-2 text-[14px] text-red">
          {state.error}
        </p>
      )}
      {state.ok && keepOpen && !render && (
        <p role="status" className="mt-3 rounded-lg bg-green/12 px-3 py-2 text-[14px]">
          {state.ok}
        </p>
      )}
      {render?.(state)}
    </form>
  );
}

/** Kopieren mit Fallback: navigator.clipboard gibt es nur über HTTPS/localhost, nicht unter http://homeassistant.local:3000. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (window.isSecureContext && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  // im offenen <dialog> anhängen, sonst blockiert der modale Fokus die Auswahl
  (document.querySelector('dialog[open]') ?? document.body).appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {}
  ta.remove();
  return ok;
}

export function CopyButton({ text, label = 'Kopieren', icon = <Copy /> }: { text: string; label?: string; icon?: ReactNode }) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle');
  return (
    <IconButton
      icon={state === 'done' ? <Check /> : state === 'failed' ? <X /> : icon}
      label={state === 'done' ? 'Kopiert' : state === 'failed' ? 'Kopieren nicht möglich – Text unten markieren' : label}
      variant={state === 'failed' ? 'danger' : 'plain'}
      size="sm"
      onClick={async () => {
        setState((await copyText(text)) ? 'done' : 'failed');
        setTimeout(() => setState('idle'), 2500);
      }}
    />
  );
}

export function Countdown({ until }: { until: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => {
      setNow(Date.now());
      if (Date.now() > until) location.reload();
    }, 1000);
    return () => clearInterval(id);
  }, [until]);
  const s = Math.max(0, Math.round((until - now) / 1000));
  return (
    <span className="tabular-nums">
      {Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}
    </span>
  );
}

/** Datei einlesen (CSV/JSON-Import). */
export function FileInput({ onText }: { onText: (text: string) => void }) {
  return (
    <input
      type="file"
      accept=".csv,.json,text/csv,application/json"
      aria-label="Datei wählen"
      className="block w-full text-[13px] text-label-2 file:mr-3 file:rounded-full file:border-0 file:bg-fill file:px-3 file:py-1.5 file:text-accent"
      onChange={async (e) => {
        const file = e.target.files?.[0];
        if (file) onText(await file.text());
      }}
    />
  );
}

/** Einzelner Icon-Button, der eine Server Action auslöst (z. B. in Listenzeilen). Fehler erscheinen als Toast. */
export function InlineAction({
  action,
  fields,
  icon,
  label,
  variant,
  confirm,
}: {
  action: Action;
  fields: Record<string, string | number>;
  icon: ReactNode;
  label: string;
  variant?: Variant;
  confirm?: string;
}) {
  const [state, formAction] = useActionState(action, {});
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!state.error) return;
    setToast(state.error);
    const id = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(id);
  }, [state]);
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <SubmitButton icon={icon} label={label} variant={variant ?? 'plain'} />
      {toast && (
        <div role="alert" className="fixed inset-x-0 bottom-6 z-50 mx-auto w-fit max-w-[90vw] rounded-xl bg-card px-4 py-3 text-[14px] text-red shadow-xl ring-1 ring-separator">
          {toast}
        </div>
      )}
    </form>
  );
}
