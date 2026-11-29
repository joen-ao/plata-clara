'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { COPY } from '@/lib/copy';
import { cx } from './ui';

export function Nav({ demo }: { demo: boolean }) {
  const path = usePathname();
  const items = [
    ['/casos', COPY.nav.cases],
    ['/expedientes', COPY.nav.files],
    ...(demo ? [['/demo', COPY.nav.demo] as const] : []),
  ] as const;
  return (
    <nav aria-label={COPY.console} className="flex gap-1 md:flex-1">
      {items.map(([href, label]) => {
        const on = path === href || path.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            prefetch={false}
            aria-current={on ? 'page' : undefined}
            className={cx('flex h-11 items-center rounded-full px-2.5 sm:px-[18px]', on ? 'bg-accent-soft font-semibold text-accent-strong' : 'font-medium text-muted hover:text-ink')}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
