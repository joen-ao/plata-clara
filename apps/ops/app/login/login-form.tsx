'use client';
import { useActionState } from 'react';
import { Button } from '@/components/ui';
import { COPY } from '@/lib/copy';
import { signIn, type LoginState } from './actions';

const input = 'h-10 w-full rounded-md border border-line-strong/70 bg-surface px-3 text-sm';

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, { error: null });
  return (
    <form action={action} className="mt-6 grid gap-4">
      <label className="grid gap-1.5 text-sm font-medium">
        {COPY.login.email}
        <input name="email" type="email" required autoComplete="username" className={input} />
      </label>
      <label className="grid gap-1.5 text-sm font-medium">
        {COPY.login.password}
        <input name="password" type="password" required autoComplete="current-password" className={input} />
      </label>
      <p role="alert" className="min-h-5 text-sm text-danger">
        {state.error ? COPY.login[state.error] : ''}
      </p>
      <Button type="submit" variant="primary" className="h-10" disabled={pending}>
        {pending ? COPY.login.submitting : COPY.login.submit}
      </Button>
    </form>
  );
}
