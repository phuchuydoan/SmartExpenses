import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  House, ArrowLeftRight, ChartPie, CalendarDays, ChartColumn,
  Sparkles, Target, Settings, Plus, LogOut, Sun, Moon,
} from 'lucide-react';
import { useAuth } from '../lib/auth.jsx';
import { useTheme } from '../lib/theme.jsx';
import { cx } from '../lib/format.js';
import { NotificationBell, notifyChanged } from './Notifications.jsx';
import { TransactionForm } from './TransactionForm.jsx';

const NAV = [
  { to: '/', label: 'Dashboard', short: 'Home', icon: House, end: true, mobile: true },
  { to: '/transactions', label: 'Transactions', short: 'Ledger', icon: ArrowLeftRight, mobile: true },
  { to: '/budget', label: 'Budget', icon: ChartPie },
  { to: '/planner', label: 'Daily plan', short: 'Plan', icon: CalendarDays, mobile: true },
  { to: '/analytics', label: 'Analytics', short: 'Reports', icon: ChartColumn },
  { to: '/goals', label: 'Goals', icon: Target },
  { to: '/advisor', label: 'Advisor', short: 'Advisor', icon: Sparkles, mobile: true },
  { to: '/settings', label: 'Settings', short: 'Settings', icon: Settings, mobile: true },
];

export function Logo({ className }) {
  return (
    <span className={cx('inline-flex items-center gap-2.5 text-[var(--ink)]', className)}>
      <svg
        width="26"
        height="26"
        viewBox="0 0 26 26"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="0.75" y="0.75" width="24.5" height="24.5" rx="5.25" stroke="var(--line-strong)" strokeWidth="1.2" />
        <path d="M4 16.5C8 12.5 11.5 11 15 13C17.8 14.6 19.8 13.8 22 10.5" stroke="var(--contour-strong)" strokeWidth="1.35" strokeLinecap="round" />
        <path d="M4 20C8.5 17 12.5 16 16 17.5C18.5 18.5 20.3 18 22 16" stroke="var(--contour)" strokeWidth="1.1" strokeLinecap="round" opacity="0.75" />
        <circle cx="15.2" cy="13.1" r="1.8" fill="var(--marigold)" />
      </svg>
      <span className="font-display text-[17px] font-semibold tracking-tight">SmartSpend</span>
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
        'grid size-11 place-items-center rounded-lg border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-2)] transition-colors duration-150 hover:border-[var(--line-strong)] hover:text-[var(--ink)]',
        className,
      )}
    >
      {theme === 'dark' ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
    </button>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const [adding, setAdding] = useState(false);
  const [version, setVersion] = useState(0);
  const location = useLocation();

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--ink)] lg:pl-60">
      {/* Desktop sidebar: quiet, hairline-ruled instrument rail */}
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-[var(--line)] bg-[var(--surface)] px-3 py-5 lg:flex">
        <div className="px-2.5 pb-6">
          <Logo />
        </div>
        <nav aria-label="Primary" className="flex-1 space-y-0.5">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cx(
                  'relative flex min-h-[44px] items-center gap-3 rounded-lg px-3 text-sm transition-colors duration-150',
                  isActive
                    ? 'bg-[var(--surface-alt)] font-semibold text-[var(--ink)]'
                    : 'font-medium text-[var(--muted)] hover:bg-[var(--bg)] hover:text-[var(--ink)]',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-2.5 left-0 w-[2px] rounded-full bg-[var(--coral)]"
                    />
                  )}
                  <Icon className="size-[18px] shrink-0" strokeWidth={1.75} />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="mt-4 border-t border-[var(--line)] pt-4">
          <div className="flex items-center gap-2.5 px-1.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-[var(--line-strong)] bg-[var(--bg)] font-display text-sm font-semibold text-[var(--ink)]">
              {user.name.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-[var(--ink)]">{user.name}</p>
              <p className="truncate text-xs text-[var(--muted)]">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              title="Sign out"
              className="grid size-11 shrink-0 place-items-center rounded-lg text-[var(--muted)] transition-colors duration-150 hover:bg-[var(--bg)] hover:text-[var(--ink)]"
            >
              <LogOut className="size-[18px]" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </aside>

      {/* Top bar: opaque, hairline-bottom, zero blur */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--bg)] px-4 lg:h-16 lg:px-8">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="hidden items-center gap-2 text-xs text-[var(--muted)] lg:flex">
          <span className="font-medium tracking-wide uppercase">Personal ledger</span>
          <span aria-hidden="true" className="text-[var(--line-strong)]">/</span>
          <span>{NAV.find((n) => (n.end ? location.pathname === n.to : location.pathname.startsWith(n.to)))?.label ?? 'Overview'}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="btn-instrument-coral h-11 px-3.5 text-sm"
            aria-label="Add transaction"
          >
            <Plus className="size-4" strokeWidth={2.25} />
            <span className="hidden sm:inline">Add transaction</span>
            <span className="sm:hidden">Add</span>
          </button>
          <ThemeToggle />
          <NotificationBell />
        </div>
      </header>

      <main
        className="mx-auto max-w-5xl px-4 pb-24 pt-4 sm:px-6 lg:px-8 lg:pb-12 lg:pt-6"
        key={`${location.pathname}:${version}`}
      >
        <Outlet />
      </main>

      {/* Mobile bottom navigation: opaque, hairline-top, >= 44px touch targets */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[var(--line)] bg-[var(--surface)] pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {NAV.filter((n) => n.mobile).map(({ to, short, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cx(
                'relative flex min-h-[54px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors duration-150',
                isActive ? 'text-[var(--ink)]' : 'text-[var(--muted)]',
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-4 h-[2px] bg-[var(--coral)]"
                  />
                )}
                <Icon className="size-[19px]" strokeWidth={isActive ? 2 : 1.65} />
                <span>{short}</span>
              </>
            )}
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
