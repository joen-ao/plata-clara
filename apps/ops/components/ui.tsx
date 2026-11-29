import type { ComponentProps, ReactNode } from 'react';
import { COPY } from '@/lib/copy';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

const VARIANTS = {
  primary: 'bg-accent text-white enabled:hover:bg-accent-strong disabled:bg-accent-off disabled:text-[#4a3b63]',
  secondary: 'bg-accent-soft text-accent-strong enabled:hover:bg-accent-off disabled:bg-[#ebe9ee] disabled:text-muted',
  danger: 'bg-danger-soft text-danger enabled:hover:bg-[#f5ccd3] disabled:opacity-50',
  dangerSolid: 'bg-danger text-white enabled:hover:bg-[#750b20] disabled:bg-danger-soft disabled:text-danger/80',
  white: 'bg-surface text-accent-strong enabled:hover:bg-accent-off disabled:bg-white/20 disabled:text-night-soft',
} as const;

export const pill = 'inline-flex h-11 items-center justify-center gap-2 rounded-full px-[22px] text-sm font-semibold whitespace-nowrap transition-colors';

export function Button({ variant = 'secondary', className, type = 'button', ...p }: ComponentProps<'button'> & { variant?: keyof typeof VARIANTS }) {
  return (
    <button
      type={type}
      className={cx(
        pill,
        'disabled:cursor-not-allowed',
        VARIANTS[variant],
        className,
      )}
      {...p}
    />
  );
}

const TONES = {
  neutral: 'bg-line text-ink',
  accent: 'bg-accent-soft text-accent-strong',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
  solid: 'bg-accent text-white',
} as const;
export type Tone = keyof typeof TONES;

export function Badge({ tone = 'neutral', small, children, className }: { tone?: Tone; small?: boolean; children: ReactNode; className?: string }) {
  return <span className={cx('inline-flex shrink-0 items-center gap-1 rounded-full text-[13px] leading-4 font-semibold', small ? 'px-2.5 py-[3px]' : 'px-3.5 py-[7px]', TONES[tone], className)}>{children}</span>;
}

/** Tarjeta blanca sin borde. `night`: el panel oscuro con degradado, uno por pantalla. */
export function Panel({ title, eyebrow, aside, night, children, className }: { title: ReactNode; eyebrow?: ReactNode; aside?: ReactNode; night?: boolean; children: ReactNode; className?: string }) {
  return (
    <section className={cx('flex min-w-0 flex-col gap-3.5 rounded-card p-5 sm:p-[22px]', night ? 'night' : 'bg-surface', className)}>
      <header className="flex flex-col items-start gap-2.5">
        {eyebrow}
        <div className="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h2 className="t-card">{title}</h2>
          {aside}
        </div>
      </header>
      {children}
    </section>
  );
}

/** Aviso en línea. El texto lo da quien llama; el tono nunca es la única señal. */
export function Note({ tone, icon = true, children, className, ...p }: ComponentProps<'p'> & { tone: 'warn' | 'danger'; icon?: boolean }) {
  return (
    <p className={cx('flex items-start gap-2.5 rounded-tile px-4 py-3 font-medium', TONES[tone], className)} {...p}>
      {icon ? <span className="mt-0.5">{Icon.warn}</span> : null}
      <span className="min-w-0 break-words">{children}</span>
    </p>
  );
}

export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-4 gap-y-2.5">
      {items.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted">{k}</dt>
          <dd className="min-w-0 text-right font-semibold break-words">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-muted">{children}</p>;
}

export function DemoBanner() {
  return <p className="bg-night px-4 py-2 text-center text-[13px] leading-[18px] font-medium text-white">{COPY.demoBanner}</p>;
}

export function EmptyCard({ children }: { children: ReactNode }) {
  return <p className="rounded-card bg-surface px-5 py-10 text-center text-base text-body">{children}</p>;
}

export function FilterTabs<T extends string>({ label, items, current, href }: { label: string; items: readonly (readonly [T, string])[]; current: T; href: (v: T) => string }) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-1 rounded-[26px] bg-accent-soft p-1">
      {items.map(([v, text]) => (
        <a
          key={v}
          href={href(v)}
          aria-current={v === current ? 'page' : undefined}
          className={cx(pill, 'text-accent-strong max-sm:px-4', v === current ? 'bg-surface' : 'hover:bg-accent-off')}
        >
          {text}
        </a>
      ))}
    </nav>
  );
}

export const Icon = {
  check: (
    <svg viewBox="0 0 16 16" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M3 8.5 6.5 12 13 4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  warn: (
    <svg viewBox="0 0 16 16" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <path d="M8 2 14.5 13.5h-13L8 2Z" strokeLinejoin="round" />
      <path d="M8 6.5v3.2M8 11.6v.1" strokeLinecap="round" />
    </svg>
  ),
  chevron: (
    <svg viewBox="0 0 16 16" className="size-4 shrink-0 transition-transform group-open:rotate-90" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="m6 3 5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  back: (
    <svg viewBox="0 0 16 16" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M10 3 5 8l5 5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
};
