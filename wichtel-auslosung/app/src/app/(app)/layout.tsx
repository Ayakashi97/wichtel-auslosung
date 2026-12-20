import { LogOut, ShieldAlert, ShieldOff } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { auditActive } from '@/lib/rbac';
import { IconButton } from '@/components/ui';
import { Countdown } from '@/components/ui/client';
import { logout } from '../login/actions';
import { disableAudit } from './audit/actions';
import { NavLink } from './nav';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, actor } = await requireUser();
  const audit = auditActive(actor);
  return (
    <div className="min-h-dvh md:flex">
      <aside className="sticky top-0 z-20 flex items-center gap-1 border-b border-separator bg-sidebar px-3 py-2 backdrop-blur-xl md:h-dvh md:w-60 md:shrink-0 md:flex-col md:items-stretch md:border-b-0 md:border-r md:px-3 md:py-5">
        <div className="mr-2 flex items-center gap-2 px-2 md:mb-5 md:mr-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" className="size-7 rounded-[7px]" />
          <span className="hidden font-semibold sm:inline">Wichteln</span>
        </div>
        <nav className="flex flex-1 gap-1 md:flex-col" aria-label="Hauptnavigation">
          <NavLink href="/" icon="gift">Events</NavLink>
          <NavLink href="/audit" icon="log">Audit-Log</NavLink>
          <NavLink href="/users" icon="users">Admins</NavLink>
        </nav>
        <div className="flex items-center gap-2 md:border-t md:border-separator md:px-2 md:pt-3">
          <div className="hidden min-w-0 flex-1 md:block">
            <div className="truncate text-[13px] font-medium">{user.name}</div>
            <div className="truncate text-[12px] text-label-2">{user.canAudit ? 'Admin · Audit-Recht' : 'Admin'}</div>
          </div>
          <form action={logout}>
            <IconButton type="submit" icon={<LogOut />} label="Abmelden" variant="ghost" size="sm" />
          </form>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        {audit && (
          <div role="alert" className="sticky top-0 z-10 flex items-center justify-center gap-3 bg-red px-4 py-2 text-[13px] font-semibold text-white">
            <ShieldAlert className="size-4" aria-hidden />
            <span>AUDIT-MODUS AKTIV · Zuordnungen sichtbar · noch <Countdown until={actor.auditUntil!.getTime()} /></span>
            <form action={disableAudit}>
              <button type="submit" aria-label="Audit-Modus beenden" data-tip="Audit-Modus beenden" className="inline-flex size-7 items-center justify-center rounded-full bg-white/20 hover:bg-white/30">
                <ShieldOff className="size-4" />
              </button>
            </form>
          </div>
        )}
        <main className="mx-auto max-w-4xl px-4 py-6 sm:px-8 sm:py-10">{children}</main>
      </div>
    </div>
  );
}
