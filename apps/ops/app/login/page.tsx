import type { Metadata } from 'next';
import { COPY } from '@/lib/copy';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: COPY.login.title };

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh place-items-center px-5">
      <div className="w-full max-w-sm rounded-xl border border-line bg-surface p-7">
        <p className="text-sm font-semibold text-accent">{COPY.app}</p>
        <h1 className="mt-1 text-xl font-semibold tracking-tight">{COPY.login.title}</h1>
        <p className="mt-1 text-muted">{COPY.login.hint}</p>
        <LoginForm />
      </div>
    </main>
  );
}
