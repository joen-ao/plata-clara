'use client';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cx } from './ui';

/** <dialog> nativo: foco atrapado, Esc y fondo inerte sin dependencias. Se monta abierto. */
export function Dialog({ title, onClose, wide, children }: { title: string; onClose: () => void; wide?: boolean; children: ReactNode }) {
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
      <div className={cx('rounded-xl border border-line bg-surface shadow-xl', wide ? 'w-[720px]' : 'w-[420px]', 'max-w-full')}>
        <h2 id={id} className="px-6 pt-5 text-lg font-semibold">
          {title}
        </h2>
        <div className="px-6 pt-1 pb-6">{children}</div>
      </div>
    </dialog>
  );
}
