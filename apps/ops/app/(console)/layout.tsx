import type { ReactNode } from 'react';
import { signOut } from '@/app/login/actions';
import { Nav } from '@/components/nav';
import { Button, DemoBanner } from '@/components/ui';
import { COPY } from '@/lib/copy';
import { requireAnalystPage } from '@/lib/server/auth';
import { isDemo } from '@/lib/server/demo';

export default async function ConsoleLayout({ children }: { children: ReactNode }) {
  const analyst = await requireAnalystPage();
  const demo = isDemo();
  return (
    <>
      <a href="#contenido" className="sr-only rounded-full bg-accent font-semibold text-white focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:px-5 focus:py-3 focus-visible:outline-mint">
        {COPY.skip}
      </a>
      {demo ? <DemoBanner /> : null}
      <header className="mx-4 mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 sm:gap-x-5 rounded-[30px] bg-surface py-2 pr-2.5 pl-3.5 sm:mx-6 sm:pl-6">
        <p className="text-base font-bold tracking-[-0.03em] whitespace-nowrap text-accent max-md:w-full max-md:pt-1.5 max-sm:pl-2.5">
          {COPY.app} <span className="sr-only">{COPY.console}</span>
        </p>
        <Nav demo={demo} />
        <div className="ml-auto flex items-center gap-5">
          <span className="hidden text-[13px] text-muted lg:inline">{analyst.email}</span>
          <form action={signOut}>
            <Button type="submit" className="max-sm:px-3.5">{COPY.nav.signOut}</Button>
          </form>
        </div>
      </header>
      <main id="contenido" className="mx-auto max-w-[1392px] px-4 pt-7 pb-8 sm:px-6">
        {children}
      </main>
    </>
  );
}
