import type { ReactNode } from 'react';
import { signOut } from '@/app/login/actions';
import { Nav } from '@/components/nav';
import { COPY } from '@/lib/copy';
import { requireAnalystPage } from '@/lib/server/auth';
import { isDemo } from '@/lib/server/demo';

export default async function ConsoleLayout({ children }: { children: ReactNode }) {
  const analyst = await requireAnalystPage();
  const demo = isDemo();
  return (
    <>
      <a href="#contenido" className="sr-only rounded bg-ink px-3 py-2 text-white focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10">
        {COPY.skip}
      </a>
      {demo ? <p className="bg-ink px-4 py-1 text-center text-xs text-white">{COPY.demoBanner}</p> : null}
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-13 max-w-[1440px] items-center gap-8 px-5">
          <p className="font-semibold whitespace-nowrap">
            {COPY.app} <span className="hidden font-normal text-muted md:inline">{COPY.console}</span>
          </p>
          <Nav demo={demo} />
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-sm text-muted lg:inline">{analyst.email}</span>
            <form action={signOut}>
              <button type="submit" className="text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline">
                {COPY.nav.signOut}
              </button>
            </form>
          </div>
        </div>
      </header>
      <main id="contenido" className="mx-auto max-w-[1440px] px-5 py-6">
        {children}
      </main>
    </>
  );
}
