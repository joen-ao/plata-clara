'use client';
import { Button } from '@/components/ui';
import { COPY } from '@/lib/copy';

export default function ConsoleError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="grid justify-items-start gap-4 rounded-card bg-surface p-7">
      <p className="t-page">{COPY.errors.load}</p>
      <Button variant="primary" onClick={reset}>{COPY.errors.retry}</Button>
    </div>
  );
}
