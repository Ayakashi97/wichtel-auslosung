import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

export type Variant = 'plain' | 'primary' | 'danger' | 'ghost';

const variants: Record<Variant, string> = {
  plain: 'bg-fill text-accent hover:brightness-95 active:brightness-90',
  primary: 'bg-accent text-white hover:brightness-110 active:brightness-95',
  danger: 'bg-fill text-red hover:brightness-95 active:brightness-90',
  ghost: 'text-label-2 hover:bg-fill hover:text-label',
};

export function iconButtonClass(variant: Variant = 'plain', size: 'sm' | 'md' | 'lg' = 'md') {
  const s = { sm: 'size-8 pointer-coarse:size-11', md: 'size-9 pointer-coarse:size-11', lg: 'size-11' }[size];
  return `inline-flex shrink-0 items-center justify-center rounded-full transition disabled:opacity-40 disabled:pointer-events-none [&_svg]:size-[18px] ${s} ${variants[variant]}`;
}

type IconButtonProps = Omit<ComponentProps<'button'>, 'children'> & {
  icon: ReactNode;
  label: string;
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg';
};

/** Buttons sind immer reine Icons – der Text steht in aria-label und Tooltip. */
export function IconButton({ icon, label, variant, size, className = '', type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      data-tip={label}
      className={`${iconButtonClass(variant, size)} ${className}`}
      {...rest}
    >
      {icon}
    </button>
  );
}

export function IconLink({
  icon,
  label,
  variant,
  href,
}: {
  icon: ReactNode;
  label: string;
  variant?: Variant;
  href: string;
}) {
  return (
    <Link href={href} aria-label={label} data-tip={label} className={iconButtonClass(variant)}>
      {icon}
    </Link>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="truncate text-[28px] font-bold tracking-tight sm:text-[34px]">{title}</h1>
        {subtitle && <div className="mt-1 text-label-2">{subtitle}</div>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Section({
  title,
  footer,
  actions,
  children,
}: {
  title?: string;
  footer?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="mb-8">
      {(title || actions) && (
        <div className="mb-1.5 flex min-h-9 items-center justify-between gap-2 px-4">
          {title && <h2 className="min-w-0 text-[13px] font-medium uppercase tracking-wide text-label-2">{title}</h2>}
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className="rounded-xl bg-card">{children}</div>
      {footer && <div className="mt-1.5 px-4 text-[13px] text-label-2">{footer}</div>}
    </section>
  );
}

export function Row({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`flex min-h-11 items-center gap-3 px-4 py-2.5 [&+&]:shadow-[inset_16px_0.5px_0_var(--card),inset_0_0.5px_0_var(--separator)] ${className}`}
    >
      {children}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="px-4 py-8 text-center text-label-2">{children}</div>;
}

const badgeTone = {
  gray: 'bg-fill text-label-2',
  blue: 'bg-accent/15 text-accent',
  green: 'bg-green/15 text-green',
  orange: 'bg-orange/15 text-orange',
  red: 'bg-red/15 text-red',
};

export function Badge({ tone = 'gray', children }: { tone?: keyof typeof badgeTone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${badgeTone[tone]}`}>
      {children}
    </span>
  );
}

export function Banner({
  tone = 'orange',
  icon,
  children,
}: {
  tone?: 'orange' | 'red' | 'blue' | 'green';
  icon?: ReactNode;
  children: ReactNode;
}) {
  const c = { orange: 'bg-orange/12 text-label', red: 'bg-red/12 text-label', blue: 'bg-accent/10 text-label', green: 'bg-green/12 text-label' }[tone];
  const ic = { orange: 'text-orange', red: 'text-red', blue: 'text-accent', green: 'text-green' }[tone];
  return (
    <div role="status" className={`mb-4 flex items-start gap-3 rounded-xl px-4 py-3 ${c}`}>
      {icon && <span className={`mt-0.5 shrink-0 [&_svg]:size-[18px] ${ic}`}>{icon}</span>}
      <div className="min-w-0 text-[14px]">{children}</div>
    </div>
  );
}

const inputClass =
  'w-full rounded-lg bg-fill px-3 py-2 text-label placeholder:text-label-3 outline-none focus:ring-3 focus:ring-accent/40';

export function Field({
  label,
  hint,
  className = '',
  ...input
}: ComponentProps<'input'> & { label: string; hint?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-[13px] font-medium text-label-2">{label}</span>
      <input className={inputClass} {...input} />
      {hint && <span className="mt-1 block text-[12px] text-label-2">{hint}</span>}
    </label>
  );
}

export function TextArea({ label, hint, className = '', ...rest }: ComponentProps<'textarea'> & { label: string; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[13px] font-medium text-label-2">{label}</span>
      <textarea className={`${inputClass} min-h-24 resize-y ${className}`} {...rest} />
      {hint && <span className="mt-1 block text-[12px] text-label-2">{hint}</span>}
    </label>
  );
}

export function Select({ label, children, ...rest }: ComponentProps<'select'> & { label: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[13px] font-medium text-label-2">{label}</span>
      <select className={`${inputClass} appearance-none`} {...rest}>
        {children}
      </select>
    </label>
  );
}

export function Toggle({ label, hint, ...rest }: Omit<ComponentProps<'input'>, 'type'> & { label: string; hint?: string }) {
  return (
    <label className="flex w-full cursor-pointer items-center justify-between gap-4">
      <span>
        <span className="block">{label}</span>
        {hint && <span className="block text-[13px] text-label-2">{hint}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        className="relative h-[31px] w-[51px] shrink-0 cursor-pointer appearance-none rounded-full bg-fill transition-colors checked:bg-green before:absolute before:left-[2px] before:top-[2px] before:size-[27px] before:rounded-full before:bg-white before:shadow before:transition-transform checked:before:translate-x-5 disabled:opacity-50"
        {...rest}
      />
    </label>
  );
}

export function Segmented({ items, active }: { items: { key: string; label: string; href: string }[]; active: string }) {
  return (
    <nav aria-label="Bereiche" className="mb-6 inline-flex max-w-full overflow-x-auto rounded-[9px] bg-fill p-0.5">
      {items.map((i) => (
        <Link
          key={i.key}
          href={i.href}
          aria-current={i.key === active ? 'page' : undefined}
          className={`whitespace-nowrap rounded-[7px] px-3.5 py-1 text-[13px] font-medium transition ${
            i.key === active ? 'bg-card shadow-sm' : 'text-label-2 hover:text-label'
          }`}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

export { fmtDate, fmtMoney } from '@/lib/format';
