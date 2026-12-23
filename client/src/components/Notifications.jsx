import { useEffect, useRef, useState } from 'react';
import { Bell, TriangleAlert, CalendarClock, TrendingUp, ChartColumn, Trophy, Lightbulb, CheckCheck } from 'lucide-react';
import { api } from '../lib/api.js';
import { cx, timeAgo } from '../lib/format.js';
import { Empty } from './ui.jsx';

const META = {
  budget_threshold: { icon: Bell, label: 'Budget alert' },
  budget_exceeded: { icon: TriangleAlert, label: 'Over budget', coral: true },
  bill_reminder: { icon: CalendarClock, label: 'Bill reminder' },
  unusual_spending: { icon: TrendingUp, label: 'Unusual spending', coral: true },
  weekly_report: { icon: ChartColumn, label: 'Weekly report' },
  goal_reached: { icon: Trophy, label: 'Goal reached' },
};

export function NotificationItem({ n, onRead }) {
  const meta = META[n.type] ?? META.budget_threshold;
  const Icon = meta.icon;
  return (
    <li className={cx('flex gap-3 px-4 py-3.5', !n.read && 'bg-[var(--surface-alt)]')}>
      <span
        className={cx(
          'grid size-9 shrink-0 place-items-center rounded-lg border',
          meta.coral
            ? 'border-[var(--coral)] text-[var(--coral-text)]'
            : 'border-[var(--line)] text-[var(--ink-2)]',
        )}
      >
        <Icon className="size-[17px]" strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2 text-xs text-[var(--muted)]">
          <span className="font-medium">{meta.label}</span>
          <span className="shrink-0">{timeAgo(n.createdAt)}</span>
        </div>
        <p className="mt-0.5 text-sm font-semibold text-[var(--ink)]">{n.title}</p>
        <p className="mt-0.5 text-sm text-[var(--ink-2)]">{n.message}</p>
        {n.tip && (
          <p className="mt-2 flex gap-1.5 border-l-2 border-[var(--line-strong)] pl-2.5 text-xs text-[var(--muted)]">
            <Lightbulb className="mt-px size-3.5 shrink-0 text-[var(--ink-2)]" />
            <span><span className="font-medium text-[var(--ink)]">Tip:</span> {n.tip}</span>
          </p>
        )}
        {!n.read && onRead && (
          <button
            type="button"
            onClick={() => onRead(n.id)}
            className="mt-1.5 min-h-[36px] text-xs font-medium text-[var(--ink)] underline underline-offset-4"
          >
            Mark as read
          </button>
        )}
      </div>
    </li>
  );
}

/** Bell with unread badge and a dropdown panel. Polls every minute. */
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ unread: 0, notifications: [] });
  const ref = useRef(null);

  const load = () => api('/notifications', { query: { limit: 20 } }).then(setData).catch(() => {});
  useEffect(() => {
    load();
    const timer = setInterval(load, 60000);
    const refresh = () => load();
    window.addEventListener('smartspend:changed', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('smartspend:changed', refresh);
    };
  }, []);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const readOne = async (id) => {
    await api(`/notifications/${id}/read`, { method: 'POST' });
    load();
  };
  const readAll = async () => {
    await api('/notifications/read-all', { method: 'POST' });
    load();
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications${data.unread ? `, ${data.unread} unread` : ''}`}
        aria-expanded={open}
        className="relative grid size-11 place-items-center rounded-lg border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-2)] transition-colors duration-150 hover:border-[var(--line-strong)] hover:text-[var(--ink)]"
      >
        <Bell className="size-[18px]" strokeWidth={1.75} />
        {data.unread > 0 && (
          <span className="money absolute -right-1 -top-1 grid h-[19px] min-w-[19px] place-items-center rounded-full bg-[var(--coral)] px-1 text-[10px] font-bold text-[var(--coral-ink)]">
            {data.unread > 9 ? '9+' : data.unread}
          </span>
        )}
      </button>
      {open && (
        <div className="fixed inset-x-3 top-16 z-40 animate-rise overflow-hidden rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-13 sm:w-[24rem]">
          <header className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
            <h2 className="font-display text-sm font-semibold text-[var(--ink)]">Notifications</h2>
            {data.unread > 0 && (
              <button
                type="button"
                onClick={readAll}
                className="flex min-h-[36px] items-center gap-1 text-xs font-medium text-[var(--ink)] underline underline-offset-4"
              >
                <CheckCheck className="size-3.5" /> Mark all read
              </button>
            )}
          </header>
          {data.notifications.length === 0 ? (
            <Empty icon={Bell} title="All caught up">Budget alerts, bill reminders and weekly reports appear here.</Empty>
          ) : (
            <ul className="max-h-[60dvh] divide-y divide-[var(--line)] overflow-y-auto">
              {data.notifications.map((n) => <NotificationItem key={n.id} n={n} onRead={readOne} />)}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/** Tell the bell (and anything else listening) that money data changed. */
export const notifyChanged = () => window.dispatchEvent(new Event('smartspend:changed'));
