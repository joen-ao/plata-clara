import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/inter/wght.css';
import { COPY } from '@/lib/copy';
import './globals.css';

export const metadata: Metadata = {
  title: { default: `${COPY.app} · ${COPY.console}`, template: `%s · ${COPY.app}` },
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-CO">
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  );
}
