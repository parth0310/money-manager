import {
  ChartNoAxesColumn,
  Ellipsis,
  Plus,
  ReceiptText,
  Wallet,
} from 'lucide-react';
import { Suspense, useEffect } from 'react';
import {
  Link,
  NavigationType,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  useNavigationType,
} from 'react-router';
import { useIsReadOnly } from '../lib/online';
import { ConnectionNote } from './ConnectionNote';
import { Logo } from './Logo';
import { LoadingState } from './states';

const TABS = [
  { to: '/', label: 'Transactions', icon: ReceiptText },
  { to: '/stats', label: 'Stats', icon: ChartNoAxesColumn },
  { to: '/accounts', label: 'Accounts', icon: Wallet },
  { to: '/more', label: 'More', icon: Ellipsis },
];

/** Bottom tab bar on phones, sidebar from the lg size up. */
export function AppShell() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const isReadOnly = useIsReadOnly();
  const navigate = useNavigate();

  // Somebody tapped a notification while the app was open.
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const { serviceWorker } = navigator;
    const open = ({ data }: MessageEvent<{ open?: string } | null>) => {
      if (data?.open === 'review') void navigate('/more/splitwise');
    };
    serviceWorker.addEventListener('message', open);
    return () => {
      serviceWorker.removeEventListener('message', open);
    };
  }, [navigate]);

  // New screens start at the top. Going back keeps the old position.
  useEffect(() => {
    if (navigationType !== NavigationType.Pop) window.scrollTo(0, 0);
  }, [pathname, navigationType]);

  return (
    <div className="lg:flex">
      <header className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:shrink-0 lg:border-t-0 lg:border-r lg:p-5">
        <div className="hidden lg:block">
          <Logo />
          <div className="mt-8 mb-4 min-h-11">
            {!isReadOnly && (
              <Link
                to="/entry/new"
                className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand font-semibold text-on-brand hover:bg-brand-strong"
              >
                <Plus aria-hidden size={20} />
                Add entry
              </Link>
            )}
          </div>
        </div>
        <nav aria-label="Main">
          <ul className="grid grid-cols-4 lg:grid-cols-1 lg:gap-1">
            {TABS.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={to === '/'}
                  className="flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-medium text-ink-muted hover:text-ink aria-[current=page]:font-semibold aria-[current=page]:text-brand lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-xl lg:px-3 lg:text-base lg:aria-[current=page]:bg-brand-soft"
                >
                  <Icon aria-hidden size={22} strokeWidth={1.75} />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main className="min-w-0 flex-1 px-4 pt-[env(safe-area-inset-top)] pb-[calc(9rem+env(safe-area-inset-bottom))] lg:px-10 lg:py-6">
        <ConnectionNote />
        <Suspense fallback={<LoadingState />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
