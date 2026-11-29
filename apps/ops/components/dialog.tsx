'use client';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cx } from './ui';

/** <dialog> nativo: foco atrapado, Esc y fondo inerte sin dependencias. Se monta abierto. Con `aside`, dos columnas. */
export function Dialog({ title, onClose, aside, children }: { title: string; onClose: () => void; aside?: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className={cx('grid max-w-full gap-7 rounded-[32px] bg-surface p-5 sm:p-8', aside ? 'w-[820px] sm:grid-cols-[minmax(0,1fr)_minmax(0,281px)]' : 'w-[460px]')}>
        <div className="flex min-w-0 flex-col gap-4">
          <h2 id={id} className={aside ? 't-page' : 'text-2xl leading-[30px] font-bold tracking-[-0.04em]'}>
            {title}
          </h2>
          {children}
        </div>
        {aside}
      </div>
    </dialog>
  );
}
