import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  House, ArrowLeftRight, ChartPie, CalendarDays, ChartColumn,
  Sparkles, Target, Settings, Plus, LogOut, Sun, Moon, CloudRain, Music, VolumeX,
} from 'lucide-react';
import { AMBIENTS, stopAmbient, toggleAmbient, useAmbient } from '../lib/ambient.js';
import { useAuth } from '../lib/auth.jsx';
import { useTheme } from '../lib/theme.jsx';
import { cx } from '../lib/format.js';
import { NotificationBell, notifyChanged } from './Notifications.jsx';
import { TransactionForm } from './TransactionForm.jsx';

const NAV = [
  { to: '/', label: 'Dashboard', short: 'Home', icon: House, end: true, mobile: true, tint: 'bg-[#FFD23F]' },
  { to: '/transactions', label: 'Transactions', short: 'Ledger', icon: ArrowLeftRight, mobile: true, tint: 'bg-[#4CE0C6]' },
  { to: '/budget', label: 'Budget', icon: ChartPie, tint: 'bg-[#C4A5FF]' },
  { to: '/planner', label: 'Daily plan', short: 'Plan', icon: CalendarDays, mobile: true, tint: 'bg-[#8BE0FF]' },
  { to: '/analytics', label: 'Analytics', short: 'Reports', icon: ChartColumn, tint: 'bg-[#FF9EC4]' },
  { to: '/goals', label: 'Goals', icon: Target, tint: 'bg-[#8EF0B8]' },
  { to: '/advisor', label: 'Advisor', short: 'Advisor', icon: Sparkles, mobile: true, tint: 'bg-[#FFD23F]' },
  { to: '/settings', label: 'Settings', short: 'Settings', icon: Settings, mobile: true, tint: 'bg-[#C4A5FF]' },
];

export function Logo({ className }) {
  return (
    <span className={cx('inline-flex items-center gap-2.5 text-[var(--ink)]', className)}>
      <span className="grid size-9 shrink-0 place-items-center rounded-xl border-[2.5px] border-[#14102B] bg-[#FFD23F] shadow-[3px_3px_0_#14102B]">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M4 15C7.5 11.5 11 10.5 14.5 12.5C17 14 19 13 21 9.5" stroke="#14102B" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="14.8" cy="12.6" r="2.6" fill="#4CE0C6" stroke="#14102B" strokeWidth="2" />
        </svg>
      </span>
      <span className="font-display text-xl font-extrabold tracking-tight">SmartSpend</span>
    </span>
  );
}

export function ThemeToggle({ className }) {
  const { theme, toggle } = useTheme();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
      className={cx(
        'grid size-11 place-items-center rounded-[14px] border-[2.5px] border-[var(--border-ink)] bg-[var(--surface)] text-[var(--ink)] shadow-[3px_3px_0_var(--shadow-color)] transition-transform duration-100 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 active:shadow-[1px_1px_0_var(--shadow-color)]',
        className,
      )}
    >
      {theme === 'dark' ? <Sun className="size-[19px]" strokeWidth={2.4} /> : <Moon className="size-[19px]" strokeWidth={2.4} />}
    </button>
  );
}

/** Background sound on/off. Clearly shows its state; the sound is chosen in Settings. */
export function AmbientToggle({ className }) {
  const { playing, kind } = useAmbient();
  const Icon = kind === 'lofi' ? Music : CloudRain;
  const name = AMBIENTS.find((a) => a.id === kind).label;
  return (
    <button
      type="button"
      onClick={toggleAmbient}
      aria-pressed={playing}
      aria-label={playing ? `Stop background sound (${name})` : `Play background sound (${name})`}
      title={playing ? `${name} is playing - click to stop` : `Play ${name.toLowerCase()} in the background`}
      className={cx(
        'relative grid size-11 place-items-center rounded-[14px] border-[2.5px] border-[var(--border-ink)] shadow-[3px_3px_0_var(--shadow-color)] transition-transform duration-100 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 active:shadow-[1px_1px_0_var(--shadow-color)]',
        playing ? 'bg-[var(--neo-teal)] text-[#14102B]' : 'bg-[var(--surface)] text-[var(--ink)]',
        className,
      )}
    >
      {playing ? <Icon className="size-[19px]" strokeWidth={2.4} /> : <VolumeX className="size-[19px]" strokeWidth={2.4} />}
      {playing && <span className="absolute -right-1 -top-1 size-3 animate-pulse rounded-full border-2 border-[#14102B] bg-[var(--neo-yellow)]" aria-hidden="true" />}
    </button>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const [adding, setAdding] = useState(false);
  const [version, setVersion] = useState(0);
  const location = useLocation();
  // Signing out leaves the app shell: the background sound goes with it.
  useEffect(() => stopAmbient, []);

  return (
    <div className="min-h-dvh text-[var(--ink)] lg:pl-64">
      {/* Desktop sidebar: chunky playful neo-brutalist rail */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r-[3px] border-[var(--border-ink)] bg-[var(--surface)] px-4 py-5 lg:flex">
        <div className="px-1 pb-6">
          <Logo />
        </div>
        <nav aria-label="Primary" className="flex-1 space-y-1.5">
          {NAV.map(({ to, label, icon: Icon, end, tint }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cx(
                  'flex min-h-[44px] items-center gap-3 rounded-[14px] px-3.5 text-sm transition-all duration-100',
                  isActive
                    ? cx(tint, 'border-[2.5px] border-[#14102B] font-display text-[15px] font-bold text-[#14102B] shadow-[3px_3px_0_#14102B]')
                    : 'border-[2.5px] border-transparent font-medium text-[var(--ink-2)] hover:border-[var(--border-ink)] hover:bg-[var(--surface-alt)]',
                )
              }
            >
              <Icon className="size-[19px] shrink-0" strokeWidth={2.2} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="mt-4 rounded-[18px] border-[2.5px] border-[var(--border-ink)] bg-[var(--surface-alt)] p-3 shadow-[4px_4px_0_var(--shadow-color)]">
          <div className="flex items-center gap-2.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl border-[2.5px] border-[#14102B] bg-[#FF9EC4] font-display text-base font-extrabold text-[#14102B] shadow-[2px_2px_0_#14102B]">
              {user.name.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-sm font-bold text-[var(--ink)]">{user.name}</p>
              <p className="truncate text-xs text-[var(--muted)]">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              title="Sign out"
              className="grid size-11 shrink-0 place-items-center rounded-xl border-2 border-transparent text-[var(--ink-2)] transition-colors hover:border-[var(--border-ink)] hover:bg-[var(--surface)]"
            >
              <LogOut className="size-[18px]" strokeWidth={2.2} />
            </button>
          </div>
        </div>
      </aside>

      {/* Top bar */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b-[3px] border-[var(--border-ink)] bg-[var(--bg)] px-4 lg:px-8">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="hidden items-center gap-2 lg:flex">
          <span className="neo-pill bg-[#C4A5FF] text-[#14102B]">
            {NAV.find((n) => (n.end ? location.pathname === n.to : location.pathname.startsWith(n.to)))?.label ?? 'Overview'}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="btn-instrument-coral h-11 px-3.5"
            aria-label="Add transaction"
          >
            <Plus className="size-4" strokeWidth={2.8} />
            <span className="hidden sm:inline">Add transaction</span>
            <span className="sm:hidden">Add</span>
          </button>
          <AmbientToggle className="hidden sm:grid" />
          <ThemeToggle />
          <NotificationBell />
        </div>
      </header>

      <main
        className="mx-auto max-w-5xl px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-7"
        key={`${location.pathname}:${version}`}
      >
        <Outlet />
      </main>

      {/* Mobile bottom navigation: thick border, chunky active pill */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t-[3px] border-[var(--border-ink)] bg-[var(--surface)] px-1.5 py-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] lg:hidden"
      >
        {NAV.filter((n) => n.mobile).map(({ to, short, icon: Icon, end, tint }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cx(
                'flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-[14px] text-[11px] font-bold transition-all duration-100',
                isActive
                  ? cx(tint, 'border-2 border-[#14102B] text-[#14102B] shadow-[2px_2px_0_#14102B]')
                  : 'text-[var(--muted)]',
              )
            }
          >
            <Icon className="size-[19px]" strokeWidth={2.2} />
            <span className="font-display">{short}</span>
          </NavLink>
        ))}
      </nav>

      <TransactionForm
        open={adding}
        onClose={() => setAdding(false)}
        onSaved={() => {
          notifyChanged();
          setVersion((v) => v + 1);
        }}
      />
    </div>
  );
}
