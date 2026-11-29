import Link from 'next/link';
import { cx, pill } from '@/components/ui';
import { COPY } from '@/lib/copy';

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="grid w-full max-w-[460px] justify-items-start gap-5 rounded-[32px] bg-surface p-8">
        <h1 className="t-page">{COPY.errors.notFound}</h1>
        <Link href="/casos" className={cx(pill, 'bg-accent text-white hover:bg-accent-strong')}>
          {COPY.errors.home}
        </Link>
      </div>
    </main>
  );
}
