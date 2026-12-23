import { useEffect, useRef, useState } from 'react';
import { Bell, TriangleAlert, CalendarClock, TrendingUp, ChartColumn, Trophy, Lightbulb, CheckCheck } from 'lucide-react';
import { api } from '../lib/api.js';
import { cx, timeAgo } from '../lib/format.js';
import { Empty } from './ui.jsx';

const META = {
  budget_threshold: { icon: Bell, label: 'Budget alert', bg: 'bg-[#FFD23F]' },
  budget_exceeded: { icon: TriangleAlert, label: 'Over budget', bg: 'bg-[#FF8773]' },
  bill_reminder: { icon: CalendarClock, label: 'Bill reminder', bg: 'bg-[#C4A5FF]' },
  unusual_spending: { icon: TrendingUp, label: 'Unusual spending', bg: 'bg-[#FF9EC4]' },
  weekly_report: { icon: ChartColumn, label: 'Weekly report', bg: 'bg-[#4CE0C6]' },
  goal_reached: { icon: Trophy, label: 'Goal reached', bg: 'bg-[#8EF0B8]' },
};

export function NotificationItem({ n, onRead }) {
  const meta = META[n.type] ?? META.budget_threshold;
  const Icon = meta.icon;
  return (
    <li className={cx('flex gap-3 px-4 py-3.5', !n.read && 'bg-[var(--surface-alt)]')}>
      <span className={cx('grid size-10 shrink-0 place-items-center rounded-xl border-2 border-[#14102B] text-[#14102B] shadow-[2px_2px_0_#14102B]', meta.bg)}>
        <Icon className="size-[18px]" strokeWidth={2.3} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2 text-xs text-[var(--muted)]">
          <span className="font-bold">{meta.label}</span>
          <span className="shrink-0">{timeAgo(n.createdAt)}</span>
        </div>
        <p className="mt-0.5 font-display text-sm font-bold text-[var(--ink)]">{n.title}</p>
        <p className="mt-0.5 text-sm text-[var(--ink-2)]">{n.message}</p>
        {n.tip && (
          <p className="mt-2 flex gap-1.5 rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg)] px-2.5 py-1.5 text-xs text-[var(--ink-2)]">
            <Lightbulb className="mt-px size-3.5 shrink-0 text-[var(--ink)]" />
            <span><span className="font-bold text-[var(--ink)]">Tip:</span> {n.tip}</span>
          </p>
        )}
        {!n.read && onRead && (
          <button
            type="button"
            onClick={() => onRead(n.id)}
            className="mt-1.5 min-h-[36px] font-display text-xs font-bold text-[var(--ink)] underline underline-offset-4"
          >
            Mark as read
          </button>
        )}
      </div>
    </li>
  );
}

/** Bell with unread badge and a neo-brutalist dropdown panel. Polls every minute. */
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
        className="relative grid size-11 place-items-center rounded-[14px] border-[2.5px] border-[var(--border-ink)] bg-[var(--surface)] text-[var(--ink)] shadow-[3px_3px_0_var(--shadow-color)] transition-transform duration-100 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 active:shadow-[1px_1px_0_var(--shadow-color)]"
      >
        <Bell className="size-[19px]" strokeWidth={2.3} />
        {data.unread > 0 && (
          <span className="money absolute -right-1.5 -top-1.5 grid h-[22px] min-w-[22px] place-items-center rounded-full border-2 border-[#14102B] bg-[#FFD23F] px-1 text-[11px] font-extrabold text-[#14102B]">
            {data.unread > 9 ? '9+' : data.unread}
          </span>
        )}
      </button>
      {open && (
        <div className="fixed inset-x-3 top-18 z-40 animate-rise overflow-hidden rounded-[20px] border-[3px] border-[var(--border-ink)] bg-[var(--surface)] shadow-[6px_6px_0_var(--shadow-color)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-14 sm:w-[24rem]">
          <header className="flex items-center justify-between border-b-[2.5px] border-[var(--border-ink)] bg-[#FFD23F] px-4 py-3 text-[#14102B]">
            <h2 className="font-display text-base font-extrabold">Notifications</h2>
            {data.unread > 0 && (
              <button
                type="button"
                onClick={readAll}
                className="flex min-h-[36px] items-center gap-1 font-display text-xs font-bold underline underline-offset-4"
              >
                <CheckCheck className="size-3.5" /> Mark all read
              </button>
            )}
          </header>
          {data.notifications.length === 0 ? (
            <Empty icon={Bell} title="All caught up!">Budget alerts, bill reminders and weekly reports appear here.</Empty>
          ) : (
            <ul className="max-h-[60dvh] divide-y-2 divide-[var(--line-soft)] overflow-y-auto">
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
