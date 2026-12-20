'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Gift, ScrollText, Users } from 'lucide-react';

const icons = { gift: Gift, log: ScrollText, users: Users };

export function NavLink({ href, icon, children }: { href: string; icon: keyof typeof icons; children: React.ReactNode }) {
  const path = usePathname();
  const active = href === '/' ? path === '/' || path.startsWith('/events') : path.startsWith(href);
  const Icon = icons[icon];
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[14px] transition ${
        active ? 'bg-fill font-medium text-label' : 'text-label-2 hover:bg-fill hover:text-label'
      }`}
    >
      <Icon className={`size-[18px] ${active ? 'text-accent' : ''}`} aria-hidden />
      <span>{children}</span>
    </Link>
  );
}
