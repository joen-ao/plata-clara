import Link from 'next/link';
import { COPY } from '@/lib/copy';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-start justify-center gap-3 px-6">
      <h1 className="text-lg font-semibold">{COPY.errors.notFound}</h1>
      <Link href="/casos" className="text-accent underline underline-offset-4">
        {COPY.errors.home}
      </Link>
    </main>
  );
}
