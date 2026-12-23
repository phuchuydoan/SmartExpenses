import { Suspense, lazy, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CircleDot, List } from 'lucide-react';
import { cx, money } from '../lib/format.js';
import { buildBubbleItems } from '../lib/bubbles.js';

// Load d3-force physics only when bubble view is actually rendered with spending data
const SpendingBubblesCanvas = lazy(() => import('./SpendingBubblesCanvas.jsx'));

function transactionsHref(item, month) {
  const params = new URLSearchParams();
  if (month) params.set('month', month);
  if (item?.categoryId != null) params.set('categoryId', String(item.categoryId));
  const qs = params.toString();
  return qs ? `/transactions?${qs}` : '/transactions';
}

function BubbleFieldFallback() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading spending bubbles"
      className="flex h-[310px] items-center justify-center border-b border-[var(--line)] bg-[var(--surface)]"
    >
      <div className="flex items-center gap-4">
        <span className="skeleton-bar size-24 rounded-full" />
        <span className="skeleton-bar size-16 rounded-full" />
        <span className="skeleton-bar size-20 rounded-full" />
      </div>
    </div>
  );
}

function EmptyBubbles() {
  return (
    <div className="flex flex-col items-center justify-center border-b border-[var(--line)] bg-[var(--surface)] px-4 py-10 text-center">
      <svg
        width="132"
        height="68"
        viewBox="0 0 132 68"
        fill="none"
        aria-hidden="true"
        className="mb-3"
      >
        <circle cx="42" cy="36" r="22" stroke="var(--line-strong)" strokeWidth="1.1" strokeDasharray="3 3" />
        <circle cx="84" cy="30" r="15" stroke="var(--line-strong)" strokeWidth="1.1" strokeDasharray="3 3" />
        <circle cx="106" cy="46" r="10" stroke="var(--line)" strokeWidth="1.1" />
      </svg>
      <p className="font-display text-base font-semibold text-[var(--ink)]">
        No spending this month yet
      </p>
      <p className="mt-1 max-w-xs text-xs text-[var(--muted)]">
        Category bubbles appear here proportionally as soon as you record an expense.
      </p>
    </div>
  );
}

export function SpendingBubbles({
  analyticsCategories,
  budgetCategories,
  month,
  loading = false,
  error = '',
  paused = false,
}) {
  const [view, setView] = useState('bubbles'); // 'bubbles' | 'list'
  const [selectedId, setSelectedId] = useState(null);

  const { items, totalSpent } = useMemo(
    () => buildBubbleItems(analyticsCategories, budgetCategories),
    [analyticsCategories, budgetCategories],
  );

  const selected = useMemo(
    () => items.find((i) => i.id === selectedId) ?? null,
    [items, selectedId],
  );

  const overCount = useMemo(() => items.filter((i) => i.overBudget).length, [items]);

  return (
    <section aria-label="Spending this month" className="space-y-0">
      {/* Header row with View as list switch */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-3">
        <div>
          <p className="section-label">Spending this month</p>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-2.5">
            <span className="money text-xl font-semibold text-[var(--ink)]">
              {money(totalSpent)}
            </span>
            {items.length > 0 && (
              <span className="text-xs text-[var(--muted)]">
                {items.length} {items.length === 1 ? 'category' : 'categories'}
                {overCount > 0 && (
                  <>
                    {' '}·{' '}
                    <span className="font-semibold text-[var(--coral-text)]">
                      {overCount} over budget
                    </span>
                  </>
                )}
              </span>
            )}
          </div>
        </div>

        {/* 44px touch-target Bubbles / View as list switch */}
        <div
          role="group"
          aria-label="Spending view mode"
          className="inline-flex rounded-lg border border-[var(--line)] bg-[var(--surface)] p-0.5"
        >
          <button
            type="button"
            onClick={() => setView('bubbles')}
            aria-pressed={view === 'bubbles'}
            className={cx(
              'inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors duration-150',
              view === 'bubbles'
                ? 'bg-[var(--surface-alt)] font-semibold text-[var(--ink)]'
                : 'text-[var(--muted)] hover:text-[var(--ink)]',
            )}
          >
            <CircleDot className="size-3.5" />
            <span>Bubbles</span>
          </button>
          <button
            type="button"
            onClick={() => setView('list')}
            aria-pressed={view === 'list'}
            className={cx(
              'inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors duration-150',
              view === 'list'
                ? 'bg-[var(--surface-alt)] font-semibold text-[var(--ink)]'
                : 'text-[var(--muted)] hover:text-[var(--ink)]',
            )}
          >
            <List className="size-3.5" />
            <span>View as list</span>
          </button>
        </div>
      </div>

      {/* Body: loading, error, empty, bubbles, or list */}
      {loading && items.length === 0 ? (
        <BubbleFieldFallback />
      ) : error && items.length === 0 ? (
        <div className="border-b border-[var(--line)] py-6 text-sm text-[var(--muted)]">
          Could not load monthly category spending. {error}
        </div>
      ) : items.length === 0 ? (
        <EmptyBubbles />
      ) : view === 'bubbles' ? (
        <>
          <Suspense fallback={<BubbleFieldFallback />}>
            <SpendingBubblesCanvas
              items={items}
              selectedId={selectedId}
              onSelect={(id) => setSelectedId((prev) => (prev === id ? null : id))}
              paused={paused}
            />
          </Suspense>

          {/* Tap inspection readout */}
          <div className="border-b border-[var(--line)] bg-[var(--bg)] py-3.5">
            {selected ? (
              <div className="animate-rise space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-base font-semibold text-[var(--ink)]">
                      {selected.name}
                      {selected.isOther && selected.count > 1 && (
                        <span className="ml-1.5 font-sans text-xs font-normal text-[var(--muted)]">
                          ({selected.count} categories)
                        </span>
                      )}
                    </h3>
                    {selected.overBudget && (
                      <span className="rounded bg-[var(--coral)] px-2 py-0.5 text-[11px] font-semibold text-[var(--coral-ink)]">
                        Over budget
                      </span>
                    )}
                  </div>

                  <Link
                    to={transactionsHref(selected, month)}
                    className="btn-instrument-line min-h-[44px] px-3 text-xs"
                  >
                    <span>View transactions</span>
                    <ArrowRight className="size-3.5" />
                  </Link>
                </div>

                <div className="grid grid-cols-3 gap-3 border-t border-[var(--line)] pt-3">
                  <div>
                    <p className="section-label">Spent</p>
                    <p className="money mt-0.5 text-base font-semibold text-[var(--ink)] sm:text-lg">
                      {money(selected.spent)}
                    </p>
                  </div>
                  <div className="border-l border-[var(--line)] pl-3">
                    <p className="section-label">Budget</p>
                    <p className="money mt-0.5 text-base font-semibold text-[var(--ink)] sm:text-lg">
                      {selected.budget !== null ? money(selected.budget) : '—'}
                    </p>
                  </div>
                  <div className="border-l border-[var(--line)] pl-3">
                    <p className="section-label">
                      {selected.overBudget ? 'Over by' : 'Remaining'}
                    </p>
                    <p
                      className={cx(
                        'money mt-0.5 text-base font-semibold sm:text-lg',
                        selected.overBudget ? 'text-[var(--coral-text)]' : 'text-[var(--ink)]',
                      )}
                    >
                      {selected.remaining !== null
                        ? money(Math.abs(selected.remaining))
                        : '—'}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[var(--muted)]">
                Tap a bubble for spent, budget, and remaining amounts, or drag bubbles to explore.
              </p>
            )}
          </div>
        </>
      ) : (
        /* Clean hairline "View as list" table */
        <ul className="divide-y divide-[var(--line)] border-b border-[var(--line)]">
          {items.map((item) => {
            const pct =
              item.budget !== null && item.budget > 0
                ? Math.min(100, (item.spent / item.budget) * 100)
                : Math.min(100, item.share * 100);
            return (
              <li key={item.id} className="py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium text-[var(--ink)]">
                        {item.name}
                      </span>
                      {item.overBudget && (
                        <span className="text-[11px] font-semibold text-[var(--coral-text)]">
                          Over budget
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--muted)]">
                      {item.budget !== null ? (
                        <>
                          Budget <span className="money">{money(item.budget)}</span> ·{' '}
                          {item.overBudget ? (
                            <span className="font-medium text-[var(--coral-text)]">
                              Over by <span className="money">{money(Math.abs(item.remaining))}</span>
                            </span>
                          ) : (
                            <>
                              Remaining <span className="money">{money(item.remaining)}</span>
                            </>
                          )}
                        </>
                      ) : (
                        <>No monthly budget set</>
                      )}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={cx(
                        'money text-right text-sm font-semibold',
                        item.overBudget ? 'text-[var(--coral-text)]' : 'text-[var(--ink)]',
                      )}
                    >
                      {money(item.spent)}
                    </span>
                    <Link
                      to={transactionsHref(item, month)}
                      aria-label={`View ${item.name} transactions`}
                      className="grid size-11 place-items-center rounded-lg text-[var(--muted)] transition-colors duration-150 hover:bg-[var(--surface-alt)] hover:text-[var(--ink)]"
                    >
                      <ArrowRight className="size-4" />
                    </Link>
                  </div>
                </div>

                <div className="mt-2 h-[2px] w-full bg-[var(--line)]">
                  <div
                    className={cx(
                      'h-full',
                      item.overBudget ? 'bg-[var(--coral)]' : 'bg-[var(--contour-strong)]',
                    )}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
