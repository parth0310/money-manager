import type { ReactNode } from 'react';
import { Logo } from '../../components/Logo';

/** The frame of the screens before the app itself opens. */
export function AuthLayout(props: {
  title: string;
  text?: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto max-w-sm px-4 pt-[calc(3rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <Logo />
      <h1 className="pt-8 text-2xl font-bold tracking-tight">{props.title}</h1>
      {props.text && <p className="pt-1 text-ink-muted">{props.text}</p>}
      <div className="pt-6">{props.children}</div>
    </main>
  );
}
