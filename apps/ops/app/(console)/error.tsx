'use client';
import { Button } from '@/components/ui';
import { COPY } from '@/lib/copy';

export default function ConsoleError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="grid justify-items-start gap-3">
      <p className="font-medium">{COPY.errors.load}</p>
      <Button onClick={reset}>{COPY.errors.retry}</Button>
    </div>
  );
}
