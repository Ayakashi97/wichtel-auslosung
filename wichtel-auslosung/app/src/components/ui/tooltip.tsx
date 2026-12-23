'use client';

import { useEffect, useRef } from 'react';

const GAP = 6;
const EDGE = 8;

/** Ein Tooltip für alle [data-tip]. Als Popover liegt er über Dialogen und wird von keinem Container abgeschnitten. */
export function Tooltip() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tip = ref.current!;
    let target: HTMLElement | null = null;
    let timer: ReturnType<typeof setTimeout>;

    const hide = () => {
      clearTimeout(timer);
      tip.hidePopover();
    };
    const show = () => {
      hide(); // neu öffnen, damit er auch über einem später geöffneten Dialog liegt
      if (!target?.isConnected) return;
      tip.textContent = target.dataset.tip ?? '';
      tip.showPopover();
      const r = target.getBoundingClientRect();
      const below = r.bottom + GAP;
      const left = r.left + r.width / 2 - tip.offsetWidth / 2;
      tip.style.left = `${Math.max(EDGE, Math.min(left, document.documentElement.clientWidth - tip.offsetWidth - EDGE))}px`;
      tip.style.top = `${below + tip.offsetHeight + EDGE > window.innerHeight ? r.top - GAP - tip.offsetHeight : below}px`;
    };
    // Text wechselt unter dem Zeiger, z. B. „Kopieren“ → „Kopiert“
    const label = new MutationObserver(() => target?.matches(':hover') && show());
    const enter = (e: Event) => {
      const el = (e.target as Element).closest<HTMLElement>('[data-tip]');
      // Fokus per Maus oder Programm (z. B. beim Öffnen eines Dialogs) zeigt keinen Tooltip
      if (el === target || (e.type === 'focusin' && !el?.matches(':focus-visible'))) return;
      hide();
      label.disconnect();
      target = el;
      if (!el) return;
      label.observe(el, { attributeFilter: ['data-tip'] });
      timer = setTimeout(show, 350);
    };
    const leave = () => {
      hide();
      label.disconnect();
      target = null;
    };
    // nur einen offenen Tooltip schließen: Tab scrollt selbst und würde ihn sonst verhindern
    const onScroll = () => tip.matches(':popover-open') && hide();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && hide();

    document.addEventListener('pointerover', enter);
    document.addEventListener('focusin', enter);
    document.addEventListener('focusout', leave);
    document.documentElement.addEventListener('pointerleave', leave);
    document.addEventListener('click', hide);
    document.addEventListener('keydown', onKey);
    document.addEventListener('scroll', onScroll, true);
    return () => {
      leave();
      document.removeEventListener('pointerover', enter);
      document.removeEventListener('focusin', enter);
      document.removeEventListener('focusout', leave);
      document.documentElement.removeEventListener('pointerleave', leave);
      document.removeEventListener('click', hide);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('scroll', onScroll, true);
    };
  }, []);
  // aria-hidden: der Text steht schon im aria-label des Knopfs
  return <div ref={ref} id="tooltip" popover="manual" aria-hidden />;
}
