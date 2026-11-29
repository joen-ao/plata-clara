'use client';
import { useActionState } from 'react';
import { Button } from '@/components/ui';
import { COPY } from '@/lib/copy';
import { signIn, type LoginState } from './actions';

const input = 'field h-[54px] w-full text-base font-normal';

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, { error: null });
  return (
    <form action={action} className="grid gap-[18px]">
      <label className="grid gap-2 font-semibold">
        {COPY.login.email}
        <input name="email" type="email" required autoComplete="username" className={input} />
      </label>
      <label className="grid gap-2 font-semibold">
        {COPY.login.password}
        <input name="password" type="password" required autoComplete="current-password" className={input} />
      </label>
      <p role="alert" className={state.error ? 'rounded-tile bg-danger-soft px-4 py-3 font-medium text-danger' : 'sr-only'}>
        {state.error ? COPY.login[state.error] : ''}
      </p>
      <Button type="submit" variant="primary" className="h-14 text-base!" disabled={pending}>
        {pending ? COPY.login.submitting : COPY.login.submit}
      </Button>
    </form>
  );
}
