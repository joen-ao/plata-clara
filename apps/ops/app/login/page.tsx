import type { Metadata } from 'next';
import { connection } from 'next/server';
import { DemoBanner } from '@/components/ui';
import { COPY } from '@/lib/copy';
import { isDemo } from '@/lib/server/demo';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: COPY.login.title };

export default async function LoginPage() {
  await connection(); // DEMO_MODE se lee al servir, no al compilar
  return (
    <div className="flex min-h-dvh flex-col">
      {isDemo() ? <DemoBanner /> : null}
      <main className="mx-auto grid w-full max-w-[1440px] flex-1 gap-6 p-4 sm:p-6 max-lg:content-start lg:grid-cols-[minmax(0,714fr)_minmax(0,654fr)]">
        <div className="night relative flex min-h-[220px] flex-col justify-end gap-2.5 overflow-hidden rounded-card p-6 sm:min-h-[300px] sm:p-11">
          <svg aria-hidden viewBox="0 0 520 380" fill="none" stroke="var(--color-mint)" className="absolute top-1 -right-[30px] w-[230px] max-w-full sm:w-[360px] lg:top-5 lg:w-[520px]">
            <ellipse cx="270" cy="180" rx="230" ry="116" transform="rotate(-16 270 180)" opacity=".35" />
            <ellipse cx="270" cy="180" rx="192" ry="94" transform="rotate(-16 270 180)" opacity=".6" />
            <circle cx="320" cy="198" r="82" fill="#05001F" strokeWidth="4" />
            <circle cx="308" cy="186" r="82" fill="#5D18D1" strokeWidth="4" />
            <circle cx="178" cy="140" r="58" fill="#05001F" strokeWidth="4" />
            <circle cx="170" cy="132" r="58" fill="#1C0559" strokeWidth="4" />
          </svg>
          <p className="relative text-lg font-semibold">{COPY.app}</p>
          <p className="relative text-[32px] leading-[34px] font-bold tracking-[-0.05em] sm:text-[56px] sm:leading-[58px]">{COPY.console}</p>
        </div>
        <div className="flex items-center justify-center py-4 lg:py-6">
          <div className="flex w-full max-w-[400px] flex-col gap-[18px]">
            <h1 className="t-page">{COPY.login.title}</h1>
            <p className="text-[15px] leading-[21px] text-body">{COPY.login.hint}</p>
            <LoginForm />
          </div>
        </div>
      </main>
    </div>
  );
}
