import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { useApi } from '../lib/hooks.jsx';
import { cx, formatDate, money } from '../lib/format.js';
import { computeHorizonState } from '../lib/weather.js';
import { LivingHorizon } from '../components/LivingHorizon.jsx';
import { SpendingBubbles } from '../components/SpendingBubbles.jsx';

function signedAmount(t) {
  const n = Math.abs(Number(t.amount) || 0);
  if (t.type === 'income') return `+${money(n)}`;
  return `−${money(n)}`;
}

function DashboardSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading dashboard">
      <div className="space-y-5">
        <div className="skeleton-bar h-[176px] w-full border-y border-[var(--line)]" />
        <div className="space-y-3">
          <div className="skeleton-bar h-3.5 w-32 rounded" />
          <div className="skeleton-bar h-14 w-52 rounded" />
          <div className="skeleton-bar h-4 w-64 rounded" />
        </div>
        <div className="grid grid-cols-2 gap-4 border-y border-[var(--line)] py-4">
          <div className="space-y-2">
            <div className="skeleton-bar h-3 w-24 rounded" />
            <div className="skeleton-bar h-7 w-28 rounded" />
          </div>
          <div className="space-y-2">
            <div className="skeleton-bar h-3 w-24 rounded" />
            <div className="skeleton-bar h-7 w-32 rounded" />
          </div>
        </div>
      </div>
      <div className="space-y-3">
        <div className="skeleton-bar h-3 w-36 rounded" />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton-bar h-12 w-full rounded" />
        ))}
      </div>
    </div>
  );
}

function SectionHeader({ title, to, action }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] pb-2.5">
      <h2 className="section-label">{title}</h2>
      {to && action && (
        <Link
          to={to}
          className="inline-flex min-h-[44px] items-center gap-1 text-xs font-medium text-[var(--ink-2)] transition-colors duration-150 hover:text-[var(--ink)]"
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
      <section className="animate-rise border-y border-[var(--line)] py-8">
        <p className="section-label">Dashboard unavailable</p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-[var(--ink)]">
          Could not load your numbers
        </h1>
        <p className="mt-2 max-w-md text-sm text-[var(--muted)]">{error}</p>
        <button
          type="button"
          onClick={reload}
          className="btn-instrument-coral mt-5"
        >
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
    <div className="animate-rise space-y-10">
      {/* FIRST SCREEN: Living Horizon + primary daily number + month left + next bill due */}
      <section aria-label="Today at a glance" className="space-y-5">
        <LivingHorizon
          state={horizon.state}
          statusLabel={horizon.label}
          interactive={Boolean(plan)}
          previewExtra={previewExtra}
          maxPreview={maxPreview}
          onPreviewChange={setPreviewExtra}
          onPointerActivity={setHorizonActive}
        />

        {/* Hero primary number */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <p className="section-label">
                {!hasBudget
                  ? 'Daily allowance'
                  : horizon.isOver
                    ? "Over today's limit"
                    : 'Still spendable today'}
              </p>
              {horizon.isPreview && (
                <span className="rounded bg-[var(--coral-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--coral-text)]">
                  Preview · not saved
                </span>
              )}
            </div>

            {!hasBudget ? (
              <div className="mt-2">
                <h1 className="font-display text-4xl font-semibold tracking-tight text-[var(--ink)] sm:text-5xl">
                  No budget yet
                </h1>
                <p className="mt-2 max-w-lg text-sm text-[var(--muted)]">
                  Set a monthly budget to calculate what you can spend each day after bills and savings.
                </p>
              </div>
            ) : (
              <>
                <h1
                  className={cx(
                    'money mt-1 text-[52px] font-semibold leading-[1.02] tracking-tight sm:text-[64px] lg:text-[72px]',
                    horizon.isOver ? 'text-[var(--coral-text)]' : 'text-[var(--ink)]',
                  )}
                >
                  {horizon.isOver ? money(horizon.overspent) : money(horizon.remainingToday)}
                </h1>

                <p className="mt-2 text-sm text-[var(--ink-2)]">
                  {horizon.isZeroAllowance && !horizon.isOver ? (
                    <>
                      Today’s allowance is <span className="money font-semibold">{money(0)}</span>.
                    </>
                  ) : (
                    <>
                      Spent <span className="money font-semibold">{money(horizon.spentToday)}</span> of{' '}
                      <span className="money font-semibold">{money(horizon.dailyLimit)}</span> today
                      {plan.daysLeft > 1 && (
                        <>
                          {' '}· Tomorrow{' '}
                          <span className="money font-medium">{money(horizon.tomorrowLimit)}</span>
                        </>
                      )}
                    </>
                  )}
                </p>

                {/* Single calm next step when over limit or zero allowance */}
                {horizon.isOver && (
                  <p className="mt-2.5 border-l-2 border-[var(--coral)] pl-3 text-sm text-[var(--ink-2)]">
                    Next step: pause discretionary spending today, or{' '}
                    <Link
                      to="/planner"
                      className="font-medium text-[var(--ink)] underline underline-offset-4"
                    >
                      review your daily plan
                    </Link>
                    .
                  </p>
                )}

                {horizon.isZeroAllowance && !horizon.isOver && (
                  <p className="mt-2.5 border-l-2 border-[var(--line-strong)] pl-3 text-sm text-[var(--ink-2)]">
                    Next step:{' '}
                    <Link
                      to="/budget"
                      className="font-medium text-[var(--ink)] underline underline-offset-4"
                    >
                      adjust this month’s budget or bills
                    </Link>{' '}
                    to free up daily room.
                  </p>
                )}
              </>
            )}
          </div>

          {/* Right-aligned single action on desktop / inline on phone */}
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {horizon.isPreview && (
              <button
                type="button"
                onClick={() => setPreviewExtra(0)}
                className="btn-instrument-line"
              >
                Reset preview
              </button>
            )}
            {!hasBudget ? (
              <Link to="/budget" className="btn-instrument-coral">
                Set monthly budget
              </Link>
            ) : (
              <Link to="/planner" className="btn-instrument-line">
                Daily plan
                <ArrowRight className="size-4" />
              </Link>
            )}
          </div>
        </div>

        {/* Hairline summary strip: Left this month & Next bill due (visible on first phone screen) */}
        <div className="grid grid-cols-1 gap-0 border-y border-[var(--line)] sm:grid-cols-2">
          <div className="flex items-baseline justify-between gap-4 py-3.5 sm:flex-col sm:justify-start sm:border-r sm:border-[var(--line)] sm:pr-6">
            <div>
              <p className="section-label">Left this month</p>
              {hasBudget ? (
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  of <span className="money">{money(budget.totalLimit)}</span> budgeted
                  {horizon.isPreview ? ' (preview)' : ''}
                </p>
              ) : (
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  Spent <span className="money">{money(data?.expenses ?? 0)}</span> this month
                </p>
              )}
            </div>
            <p
              className={cx(
                'money text-2xl font-semibold tracking-tight sm:mt-1.5 sm:text-3xl',
                hasBudget && horizon.monthRemaining < 0
                  ? 'text-[var(--coral-text)]'
                  : 'text-[var(--ink)]',
              )}
            >
              {hasBudget ? money(horizon.monthRemaining) : '—'}
            </p>
          </div>

          <div className="flex items-baseline justify-between gap-4 border-t border-[var(--line)] py-3.5 sm:flex-col sm:justify-start sm:border-t-0 sm:pl-6">
            <div className="min-w-0">
              <p className="section-label">Next bill due</p>
              {nextBill ? (
                <p className="mt-0.5 truncate text-xs text-[var(--muted)]">
                  {nextBill.description} · {formatDate(nextBill.date)}
                </p>
              ) : (
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  No bills due this month
                </p>
              )}
            </div>
            <p className="money shrink-0 text-2xl font-semibold tracking-tight text-[var(--ink)] sm:mt-1.5 sm:text-3xl">
              {nextBill ? money(nextBill.amount) : '—'}
            </p>
          </div>
        </div>
      </section>

      {/* SPENDING BUBBLES: directly below the first phone screen */}
      <SpendingBubbles
        analyticsCategories={analyticsData?.categories}
        budgetCategories={categories}
        month={data?.month}
        loading={analyticsLoading && !analyticsData}
        error={analyticsError}
        paused={horizonActive || previewExtra > 0}
      />

      {/* SECOND BAND: Recent transactions + Budgets (clean hairline lists, right-aligned amounts) */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Recent transactions */}
        <section aria-label="Recent transactions" className="lg:col-span-7">
          <SectionHeader title="Recent transactions" to="/transactions" action="All transactions" />
          {recent.length === 0 ? (
            <div className="border-b border-[var(--line)] py-6 text-sm text-[var(--muted)]">
              No transactions recorded yet. Add your first income or expense to begin tracking.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--line)] border-b border-[var(--line)]">
              {recent.slice(0, 6).map((t) => (
                <li
                  key={t.id}
                  className="flex items-baseline justify-between gap-4 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[var(--ink)]">
                      {t.description || t.category?.name || t.goal?.name || 'Transaction'}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[var(--muted)]">
                      {t.category?.name || t.goal?.name || t.type} · {formatDate(t.date)}
                    </p>
                  </div>
                  <span
                    className={cx(
                      'money shrink-0 text-right text-[15px] font-semibold',
                      t.type === 'income' ? 'text-[var(--teal)]' : 'text-[var(--ink)]',
                    )}
                  >
                    {signedAmount(t)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Monthly budgets */}
        <section aria-label="Monthly budgets" className="lg:col-span-5">
          <SectionHeader title="Budgets this month" to="/budget" action="Manage budget" />
          {categories.length === 0 ? (
            <div className="border-b border-[var(--line)] py-5 text-sm text-[var(--muted)]">
              <p>No category budgets set for this month.</p>
              <Link
                to="/budget"
                className="mt-1 inline-flex min-h-[44px] items-center font-medium text-[var(--ink)] underline underline-offset-4"
              >
                Create a monthly budget
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--line)] border-b border-[var(--line)]">
              {categories.slice(0, 6).map((c) => {
                const spent = Number(c.spent) || 0;
                const limit = Number(c.limit) || 0;
                const over = limit > 0 ? spent > limit : spent > 0;
                const pct = limit > 0 ? Math.min(100, (spent / limit) * 100) : 100;
                return (
                  <li key={c.categoryId} className="py-3">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-medium text-[var(--ink)]">
                          {c.name ?? c.category?.name ?? 'Category'}
                        </span>
                        {over && (
                          <span className="shrink-0 text-[11px] font-semibold text-[var(--coral-text)]">
                            Over budget
                          </span>
                        )}
                      </div>
                      <span className="money shrink-0 text-right text-xs text-[var(--muted)]">
                        <span className={cx('text-sm font-semibold', over ? 'text-[var(--coral-text)]' : 'text-[var(--ink)]')}>
                          {money(spent)}
                        </span>{' '}
                        / {money(limit)}
                      </span>
                    </div>
                    <div className="mt-2 h-[2px] w-full bg-[var(--line)]">
                      <div
                        className={cx('h-full', over ? 'bg-[var(--coral)]' : 'bg-[var(--contour-strong)]')}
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

      {/* THIRD BAND: Upcoming bills + Savings goals + AI insight */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Upcoming bills */}
        <section aria-label="Upcoming bills" className="lg:col-span-4">
          <SectionHeader title="Upcoming bills" to="/budget" action="Bills" />
          {upcomingBills.length === 0 ? (
            <div className="border-b border-[var(--line)] py-5 text-sm text-[var(--muted)]">
              No bills due this month.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--line)] border-b border-[var(--line)]">
              {upcomingBills.slice(0, 5).map((b) => (
                <li
                  key={`${b.recurringId}-${b.date}`}
                  className="flex items-baseline justify-between gap-4 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[var(--ink)]">{b.description}</p>
                    <p className="mt-0.5 text-xs text-[var(--muted)]">Due {formatDate(b.date)}</p>
                  </div>
                  <span className="money shrink-0 text-right font-semibold text-[var(--ink)]">
                    {money(b.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Savings goals */}
        <section aria-label="Savings goals" className="lg:col-span-4">
          <SectionHeader title="Savings goals" to="/goals" action="All goals" />
          {goals.length === 0 ? (
            <div className="border-b border-[var(--line)] py-5 text-sm text-[var(--muted)]">
              <p>No savings goals yet.</p>
              <Link
                to="/goals"
                className="mt-1 inline-flex min-h-[44px] items-center font-medium text-[var(--ink)] underline underline-offset-4"
              >
                Start a savings goal
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--line)] border-b border-[var(--line)]">
              {goals.slice(0, 4).map((g) => {
                const current = Number(g.saved ?? g.currentAmount) || 0;
                const target = Number(g.targetAmount) || 0;
                const pct = target > 0 ? Math.min(100, (current / target) * 100) : 0;
                return (
                  <li key={g.id} className="py-3">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate font-medium text-[var(--ink)]">{g.name}</span>
                      <span className="money shrink-0 text-right text-xs text-[var(--muted)]">
                        <span className="text-sm font-semibold text-[var(--ink)]">{money(current)}</span> / {money(target)}
                      </span>
                    </div>
                    <div className="mt-2 h-[2px] w-full bg-[var(--line)]">
                      <div className="h-full bg-[var(--teal)]" style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* AI insight: quiet typographic note */}
        <section aria-label="Financial insight" className="lg:col-span-4">
          <SectionHeader title="Insight" to="/advisor" action="Open advisor" />
          <div className="border-b border-[var(--line)] py-4">
            {insight ? (
              <p className="border-l-2 border-[var(--line-strong)] pl-3.5 text-sm leading-relaxed text-[var(--ink-2)]">
                {insight}
              </p>
            ) : (
              <p className="text-sm text-[var(--muted)]">
                Record a few days of spending to generate a monthly pattern note.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
