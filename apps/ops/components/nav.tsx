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
    <nav aria-label={COPY.console} className="flex h-full gap-5">
      {items.map(([href, label]) => {
        const on = path === href || path.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            prefetch={false}
            aria-current={on ? 'page' : undefined}
            className={cx('flex items-center border-b-2 pt-0.5 font-medium', on ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink')}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
