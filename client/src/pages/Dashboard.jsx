import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { useApi } from '../lib/hooks.jsx';
import { cx, formatDate, money } from '../lib/format.js';
import { computeHorizonState } from '../lib/weather.js';
import { LivingHorizon } from '../components/LivingHorizon.jsx';
import { SpendingBubbles } from '../components/SpendingBubbles.jsx';
import {
  BillBellSticker,
  BoltAlertSticker,
  CoinWalletSticker,
  StarSparkSticker,
  TrophySticker,
} from '../components/StickerIcons.jsx';

const BAR_COLORS = ['bg-[#4CE0C6]', 'bg-[#FFD23F]', 'bg-[#C4A5FF]', 'bg-[#FF9EC4]', 'bg-[#8BE0FF]', 'bg-[#8EF0B8]'];

function signedAmount(t) {
  const n = Math.abs(Number(t.amount) || 0);
  if (t.type === 'income') return `+${money(n)}`;
  return `−${money(n)}`;
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="neo-card skeleton-bar h-[168px] w-full" />
      <div className="neo-card skeleton-bar h-[172px] w-full" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="neo-card skeleton-bar h-[108px]" />
        <div className="neo-card skeleton-bar h-[108px]" />
      </div>
    </div>
  );
}

function CardHeader({ title, to, action, pillColor = 'bg-[#FFD23F]' }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b-[2.5px] border-[var(--border-ink)] px-4 py-3 sm:px-5">
      <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-[var(--ink)]">
        <span aria-hidden="true" className={cx('size-3 rounded-full border-2 border-[#14102B]', pillColor)} />
        {title}
      </h2>
      {to && action && (
        <Link
          to={to}
          className="inline-flex min-h-[44px] items-center gap-1 font-display text-xs font-bold text-[var(--ink)] underline decoration-2 underline-offset-4 hover:opacity-80"
        >
          <span>{action}</span>
          <ArrowRight className="size-3.5" />
        </Link>
      )}
    </div>
  );
}

export default function Dashboard() {
  const { data, loading, error, reload } = useApi('/dashboard');
  const analyticsQuery = useMemo(() => (data?.month ? { month: data.month } : undefined), [data?.month]);
  const { data: analyticsData, loading: analyticsLoading, error: analyticsError } = useApi('/analytics', analyticsQuery);
  const [previewExtra, setPreviewExtra] = useState(0);
  const [horizonActive, setHorizonActive] = useState(false);

  const plan = data?.plan ?? null;
  const budget = data?.budget ?? null;

  const maxPreview = useMemo(() => {
    if (!plan) return 60;
    const base = Math.max(Number(plan.dailyLimit) || 0, 25);
    return Math.max(40, Math.min(200, Math.ceil((base * 1.5) / 10) * 10));
  }, [plan]);

  const horizon = useMemo(
    () => computeHorizonState(plan, budget, previewExtra),
    [plan, budget, previewExtra],
  );

  if (loading && !data) return <DashboardSkeleton />;

  if (error && !data) {
    return (
      <section className="neo-card neo-fill-coral animate-rise p-6">
        <p className="font-display text-xs font-extrabold uppercase tracking-wider">Dashboard unavailable</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold">Could not load your numbers</h1>
        <p className="mt-2 max-w-md text-sm font-medium">{error}</p>
        <button type="button" onClick={reload} className="btn-instrument-line mt-5 bg-white text-[#14102B]">
          <RefreshCw className="size-4" />
          Try again
        </button>
      </section>
    );
  }

  const upcomingBills = data?.upcomingBills ?? plan?.upcomingBills ?? [];
  const nextBill = upcomingBills[0] ?? null;
  const recent = data?.recent ?? [];
  const categories = budget?.categories ?? [];
  const goals = data?.goals ?? [];
  const insight = data?.insight ?? null;
  const hasBudget = Boolean(plan && budget);

  return (
    <div className="animate-rise space-y-7">
      {/* FIRST SCREEN: Living Horizon + Color-blocked hero + Month Left + Next Bill Due */}
      <section aria-label="Today at a glance" className="space-y-4">
        <LivingHorizon
          state={horizon.state}
          statusLabel={horizon.label}
          interactive={Boolean(plan)}
          previewExtra={previewExtra}
          maxPreview={maxPreview}
          onPreviewChange={setPreviewExtra}
          onPointerActivity={setHorizonActive}
        />

        {/* Hero primary number card with peeking cartoon sticker */}
        <div
          className={cx(
            'neo-card-lg relative p-5 sm:p-6',
            !hasBudget
              ? 'neo-fill-purple'
              : horizon.isOver
                ? 'neo-fill-coral'
                : 'neo-fill-yellow',
          )}
        >
          {/* Peeking filled-outline sticker popping over top-right corner */}
          <div className="pointer-events-none absolute -right-2 -top-5 rotate-6 sm:-right-3 sm:-top-6">
            {horizon.isOver ? (
              <BoltAlertSticker className="size-14 sm:size-16" />
            ) : (
              <CoinWalletSticker className="size-14 sm:size-16" />
            )}
          </div>

          <div className="flex flex-col gap-4 pr-10 sm:flex-row sm:items-end sm:justify-between sm:pr-14">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-display text-xs font-extrabold uppercase tracking-wider text-[#14102B]">
                  {!hasBudget
                    ? 'Daily allowance'
                    : horizon.isOver
                      ? "Over today's limit"
                      : 'Still spendable today'}
                </p>
                {horizon.isPreview && (
                  <span className="rounded-full border-2 border-[#14102B] bg-white px-2.5 py-0.5 font-display text-[11px] font-extrabold text-[#14102B]">
                    Preview · not saved
                  </span>
                )}
              </div>

              {!hasBudget ? (
                <div className="mt-1.5">
                  <h1 className="font-display text-4xl font-extrabold tracking-tight text-[#14102B] sm:text-5xl">
                    No budget yet
                  </h1>
                  <p className="mt-1.5 max-w-lg text-sm font-medium text-[#14102B]/85">
                    Set a monthly budget to unlock your daily spendable allowance after bills and savings.
                  </p>
                </div>
              ) : (
                <>
                  <h1 className="money mt-0.5 text-[52px] font-extrabold leading-none tracking-tight text-[#14102B] sm:text-[64px] lg:text-[72px]">
                    {horizon.isOver ? money(horizon.overspent) : money(horizon.remainingToday)}
                  </h1>

                  <p className="mt-2 text-sm font-semibold text-[#14102B]/90">
                    {horizon.isZeroAllowance && !horizon.isOver ? (
                      <>
                        Today’s allowance is <span className="money font-extrabold">{money(0)}</span>.
                      </>
                    ) : (
                      <>
                        Spent <span className="money font-extrabold">{money(horizon.spentToday)}</span> of{' '}
                        <span className="money font-extrabold">{money(horizon.dailyLimit)}</span> today
                        {plan.daysLeft > 1 && (
                          <>
                            {' '}· Tomorrow{' '}
                            <span className="money font-extrabold">{money(horizon.tomorrowLimit)}</span>
                          </>
                        )}
                      </>
                    )}
                  </p>

                  {horizon.isOver && (
                    <p className="mt-2.5 inline-block rounded-xl border-2 border-[#14102B] bg-[#FFF8EC] px-3 py-2 text-xs font-semibold text-[#14102B]">
                      Next step: pause extra spending today, or{' '}
                      <Link to="/planner" className="font-extrabold underline decoration-2 underline-offset-2">
                        review your daily plan
                      </Link>
                      .
                    </p>
                  )}

                  {horizon.isZeroAllowance && !horizon.isOver && (
                    <p className="mt-2.5 inline-block rounded-xl border-2 border-[#14102B] bg-[#FFF8EC] px-3 py-2 text-xs font-semibold text-[#14102B]">
                      Next step:{' '}
                      <Link to="/budget" className="font-extrabold underline decoration-2 underline-offset-2">
                        adjust this month’s budget or bills
                      </Link>{' '}
                      to free up daily room.
                    </p>
                  )}
                </>
              )}
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {horizon.isPreview && (
                <button
                  type="button"
                  onClick={() => setPreviewExtra(0)}
                  className="btn-instrument-line bg-white text-[#14102B]"
                >
                  Reset preview
                </button>
              )}
              {!hasBudget ? (
                <Link to="/budget" className="btn-instrument-line bg-[#FFD23F] text-[#14102B]">
                  Set monthly budget
                </Link>
              ) : (
                <Link to="/planner" className="btn-instrument-line bg-white text-[#14102B]">
                  Daily plan
                  <ArrowRight className="size-4" />
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Color-blocked metric pair: Left this month (Teal) + Next bill due (Lavender) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="neo-card neo-fill-teal flex items-baseline justify-between gap-4 p-4 sm:flex-col sm:p-5">
            <div>
              <p className="font-display text-xs font-extrabold uppercase tracking-wider text-[#14102B]">
                Left this month
              </p>
              {hasBudget ? (
                <p className="mt-0.5 text-xs font-semibold text-[#14102B]/80">
                  of <span className="money font-bold">{money(budget.totalLimit)}</span> budgeted
                  {horizon.isPreview ? ' (preview)' : ''}
                </p>
              ) : (
                <p className="mt-0.5 text-xs font-semibold text-[#14102B]/80">
                  Spent <span className="money font-bold">{money(data?.expenses ?? 0)}</span> this month
                </p>
              )}
            </div>
            <p className="money text-3xl font-extrabold tracking-tight text-[#14102B] sm:mt-1 sm:text-4xl">
              {hasBudget ? money(horizon.monthRemaining) : '—'}
            </p>
          </div>

          <div className="neo-card neo-fill-purple relative flex items-baseline justify-between gap-4 p-4 sm:flex-col sm:p-5">
            <div className="pointer-events-none absolute -right-2 -top-4 -rotate-6">
              <BillBellSticker className="size-11 sm:size-12" />
            </div>
            <div className="min-w-0 pr-8">
              <p className="font-display text-xs font-extrabold uppercase tracking-wider text-[#14102B]">
                Next bill due
              </p>
              {nextBill ? (
                <p className="mt-0.5 truncate text-xs font-semibold text-[#14102B]/85">
                  {nextBill.description} · {formatDate(nextBill.date)}
                </p>
              ) : (
                <p className="mt-0.5 text-xs font-semibold text-[#14102B]/80">
                  No bills due this month
                </p>
              )}
            </div>
            <p className="money shrink-0 text-3xl font-extrabold tracking-tight text-[#14102B] sm:mt-1 sm:text-4xl">
              {nextBill ? money(nextBill.amount) : '—'}
            </p>
          </div>
        </div>
      </section>

      {/* SPENDING BUBBLES */}
      <SpendingBubbles
        analyticsCategories={analyticsData?.categories}
        budgetCategories={categories}
        month={data?.month}
        loading={analyticsLoading && !analyticsData}
        error={analyticsError}
        paused={horizonActive || previewExtra > 0}
      />

      {/* RECENT TRANSACTIONS + MONTHLY BUDGETS */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section aria-label="Recent transactions" className="neo-card overflow-hidden lg:col-span-7">
          <CardHeader title="Recent transactions" to="/transactions" action="All transactions" pillColor="bg-[#4CE0C6]" />
          {recent.length === 0 ? (
            <div className="p-5 text-sm font-medium text-[var(--muted)]">
              No transactions recorded yet. Add your first income or expense to begin tracking.
            </div>
          ) : (
            <ul className="divide-y-2 divide-[var(--line-soft)] px-4 sm:px-5">
              {recent.slice(0, 6).map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-4 py-3.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-display text-[15px] font-bold text-[var(--ink)]">
                      {t.description || t.category?.name || t.goal?.name || 'Transaction'}
                    </p>
                    <p className="mt-0.5 truncate text-xs font-medium text-[var(--muted)]">
                      {t.category?.name || t.goal?.name || t.type} · {formatDate(t.date)}
                    </p>
                  </div>
                  <span
                    className={cx(
                      'money shrink-0 rounded-full border-2 border-[#14102B] px-2.5 py-0.5 text-right text-sm font-extrabold text-[#14102B]',
                      t.type === 'income' ? 'bg-[#8EF0B8]' : 'bg-[#FFF0D4]',
                    )}
                  >
                    {signedAmount(t)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Monthly budgets" className="neo-card overflow-hidden lg:col-span-5">
          <CardHeader title="Budgets this month" to="/budget" action="Manage" pillColor="bg-[#FFD23F]" />
          {categories.length === 0 ? (
            <div className="p-5 text-sm font-medium text-[var(--muted)]">
              <p>No category budgets set for this month.</p>
              <Link
                to="/budget"
                className="mt-1 inline-flex min-h-[44px] items-center font-display font-bold text-[var(--ink)] underline decoration-2 underline-offset-4"
              >
                Create a monthly budget
              </Link>
            </div>
          ) : (
            <ul className="divide-y-2 divide-[var(--line-soft)] px-4 sm:px-5">
              {categories.slice(0, 6).map((c, idx) => {
                const spent = Number(c.spent) || 0;
                const limit = Number(c.limit) || 0;
                const over = limit > 0 ? spent > limit : spent > 0;
                const pct = limit > 0 ? Math.min(100, (spent / limit) * 100) : 100;
                return (
                  <li key={c.categoryId} className="py-3.5">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-display text-[15px] font-bold text-[var(--ink)]">
                          {c.name ?? c.category?.name ?? 'Category'}
                        </span>
                        {over && (
                          <span className="shrink-0 rounded-full border-2 border-[#14102B] bg-[#FF8773] px-2 py-0.5 font-display text-[10px] font-extrabold text-[#14102B]">
                            Over budget
                          </span>
                        )}
                      </div>
                      <span className="money shrink-0 text-right text-xs font-semibold text-[var(--muted)]">
                        <span className={cx('text-sm font-extrabold', over ? 'text-[var(--coral-text)]' : 'text-[var(--ink)]')}>
                          {money(spent)}
                        </span>{' '}
                        / {money(limit)}
                      </span>
                    </div>
                    <div className="mt-2 h-3 w-full overflow-hidden rounded-full border-2 border-[#14102B] bg-[var(--bg)]">
                      <div
                        className={cx('h-full border-r-2 border-[#14102B]', over ? 'bg-[#FF8773]' : BAR_COLORS[idx % BAR_COLORS.length])}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* UPCOMING BILLS + SAVINGS GOALS + INSIGHT */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section aria-label="Upcoming bills" className="neo-card overflow-hidden lg:col-span-4">
          <CardHeader title="Upcoming bills" to="/budget" action="Bills" pillColor="bg-[#C4A5FF]" />
          {upcomingBills.length === 0 ? (
            <div className="p-5 text-sm font-medium text-[var(--muted)]">No bills due this month.</div>
          ) : (
            <ul className="divide-y-2 divide-[var(--line-soft)] px-4 sm:px-5">
              {upcomingBills.slice(0, 5).map((b) => (
                <li key={`${b.recurringId}-${b.date}`} className="flex items-baseline justify-between gap-4 py-3.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-display font-bold text-[var(--ink)]">{b.description}</p>
                    <p className="mt-0.5 text-xs font-medium text-[var(--muted)]">Due {formatDate(b.date)}</p>
                  </div>
                  <span className="money shrink-0 text-right font-extrabold text-[var(--ink)]">
                    {money(b.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Savings goals" className="neo-card relative overflow-visible lg:col-span-4">
          <div className="pointer-events-none absolute -right-2 -top-5 rotate-6">
            <TrophySticker className="size-11" />
          </div>
          <CardHeader title="Savings goals" to="/goals" action="Goals" pillColor="bg-[#8EF0B8]" />
          {goals.length === 0 ? (
            <div className="p-5 text-sm font-medium text-[var(--muted)]">
              <p>No savings goals yet.</p>
              <Link
                to="/goals"
                className="mt-1 inline-flex min-h-[44px] items-center font-display font-bold text-[var(--ink)] underline decoration-2 underline-offset-4"
              >
                Start a savings goal
              </Link>
            </div>
          ) : (
            <ul className="divide-y-2 divide-[var(--line-soft)] px-4 sm:px-5">
              {goals.slice(0, 4).map((g) => {
                const current = Number(g.saved ?? g.currentAmount) || 0;
                const target = Number(g.targetAmount) || 0;
                const pct = target > 0 ? Math.min(100, (current / target) * 100) : 0;
                return (
                  <li key={g.id} className="py-3.5">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate font-display font-bold text-[var(--ink)]">{g.name}</span>
                      <span className="money shrink-0 text-right text-xs font-semibold text-[var(--muted)]">
                        <span className="text-sm font-extrabold text-[var(--ink)]">{money(current)}</span> / {money(target)}
                      </span>
                    </div>
                    <div className="mt-2 h-3 w-full overflow-hidden rounded-full border-2 border-[#14102B] bg-[var(--bg)]">
                      <div className="h-full border-r-2 border-[#14102B] bg-[#8EF0B8]" style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-label="Financial insight" className="neo-card neo-fill-pink relative overflow-visible lg:col-span-4">
          <div className="pointer-events-none absolute -right-2 -top-5 -rotate-6">
            <StarSparkSticker className="size-11" />
          </div>
          <div className="flex items-center justify-between gap-3 border-b-[2.5px] border-[#14102B] px-4 py-3 sm:px-5">
            <h2 className="font-display text-base font-extrabold text-[#14102B]">Insight</h2>
            <Link
              to="/advisor"
              className="inline-flex min-h-[44px] items-center gap-1 font-display text-xs font-extrabold text-[#14102B] underline decoration-2 underline-offset-4"
            >
              <span>Advisor</span>
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
          <div className="p-4 sm:p-5">
            {insight ? (
              <p className="rounded-2xl border-2 border-[#14102B] bg-[#FFF8EC] p-3.5 text-sm font-medium leading-relaxed text-[#14102B]">
                {typeof insight === 'string' ? insight : insight.summary || insight.message || 'Check your advisor for monthly tips.'}
              </p>
            ) : (
              <p className="rounded-2xl border-2 border-[#14102B] bg-[#FFF8EC] p-3.5 text-sm font-medium text-[#14102B]">
                Record a few days of spending to generate a monthly pattern note.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
