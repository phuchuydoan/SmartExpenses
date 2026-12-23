import { Suspense, lazy, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CircleDot, List } from 'lucide-react';
import { cx, money } from '../lib/format.js';
import { buildBubbleItems } from '../lib/bubbles.js';

const SpendingBubblesCanvas = lazy(() => import('./SpendingBubblesCanvas.jsx'));

const BAR_COLORS = ['bg-[#4CE0C6]', 'bg-[#FFD23F]', 'bg-[#C4A5FF]', 'bg-[#FF9EC4]', 'bg-[#8BE0FF]', 'bg-[#8EF0B8]'];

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
      className="flex h-[310px] items-center justify-center border-y-[2.5px] border-[var(--border-ink)] bg-[var(--bg)]"
    >
      <div className="flex items-center gap-4">
        <span className="skeleton-bar size-24 rounded-full border-[2.5px] border-[var(--border-ink)]" />
        <span className="skeleton-bar size-16 rounded-full border-[2.5px] border-[var(--border-ink)]" />
        <span className="skeleton-bar size-20 rounded-full border-[2.5px] border-[var(--border-ink)]" />
      </div>
    </div>
  );
}

function EmptyBubbles() {
  return (
    <div className="flex flex-col items-center justify-center border-t-[2.5px] border-[var(--border-ink)] bg-[var(--bg)] px-4 py-10 text-center">
      <svg width="140" height="72" viewBox="0 0 140 72" fill="none" aria-hidden="true" className="mb-3">
        <circle cx="44" cy="38" r="22" fill="#4CE0C6" stroke="#14102B" strokeWidth="2.8" strokeDasharray="5 4" />
        <circle cx="88" cy="30" r="15" fill="#FFD23F" stroke="#14102B" strokeWidth="2.8" strokeDasharray="5 4" />
        <circle cx="112" cy="48" r="11" fill="#FF9EC4" stroke="#14102B" strokeWidth="2.8" />
      </svg>
      <p className="font-display text-lg font-extrabold text-[var(--ink)]">
        No spending this month yet
      </p>
      <p className="mt-1 max-w-xs text-xs font-medium text-[var(--muted)]">
        Category bubbles pop up here proportionally as soon as you add an expense.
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
  const [view, setView] = useState('bubbles');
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
    <section aria-label="Spending this month" className="neo-card overflow-hidden">
      {/* Header row with Bubbles / View as list switch */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div>
          <p className="section-label">Spending this month</p>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-2.5">
            <span className="money text-2xl font-extrabold text-[var(--ink)]">
              {money(totalSpent)}
            </span>
            {items.length > 0 && (
              <span className="text-xs font-semibold text-[var(--muted)]">
                {items.length} {items.length === 1 ? 'category' : 'categories'}
                {overCount > 0 && (
                  <span className="ml-2 inline-block rounded-full border-2 border-[#14102B] bg-[#FF8773] px-2 py-0.5 font-display text-[11px] font-bold text-[#14102B]">
                    {overCount} over budget
                  </span>
                )}
              </span>
            )}
          </div>
        </div>

        <div
          role="group"
          aria-label="Spending view mode"
          className="inline-flex rounded-[14px] border-[2.5px] border-[var(--border-ink)] bg-[var(--bg)] p-1 shadow-[3px_3px_0_var(--shadow-color)]"
        >
          <button
            type="button"
            onClick={() => setView('bubbles')}
            aria-pressed={view === 'bubbles'}
            className={cx(
              'inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] px-3 font-display text-xs font-bold transition-colors duration-100',
              view === 'bubbles'
                ? 'border-2 border-[#14102B] bg-[#FFD23F] text-[#14102B]'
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
              'inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] px-3 font-display text-xs font-bold transition-colors duration-100',
              view === 'list'
                ? 'border-2 border-[#14102B] bg-[#4CE0C6] text-[#14102B]'
                : 'text-[var(--muted)] hover:text-[var(--ink)]',
            )}
          >
            <List className="size-3.5" />
            <span>View as list</span>
          </button>
        </div>
      </div>

      {/* Body */}
      {loading && items.length === 0 ? (
        <BubbleFieldFallback />
      ) : error && items.length === 0 ? (
        <div className="border-t-[2.5px] border-[var(--border-ink)] p-5 text-sm font-medium text-[var(--muted)]">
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

          {/* Tap inspection bar */}
          <div className="p-4 sm:p-5">
            {selected ? (
              <div className="animate-rise space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-lg font-extrabold text-[var(--ink)]">
                      {selected.name}
                      {selected.isOther && selected.count > 1 && (
                        <span className="ml-1.5 font-sans text-xs font-semibold text-[var(--muted)]">
                          ({selected.count} categories)
                        </span>
                      )}
                    </h3>
                    {selected.overBudget && (
                      <span className="neo-pill bg-[#FF8773] text-[#14102B]">
                        Over budget
                      </span>
                    )}
                  </div>

                  <Link
                    to={transactionsHref(selected, month)}
                    className="btn-instrument-line min-h-[44px] px-3.5 text-xs"
                  >
                    <span>View transactions</span>
                    <ArrowRight className="size-3.5" />
                  </Link>
                </div>

                <div className="grid grid-cols-3 gap-2.5 pt-1">
                  <div className="rounded-[14px] border-2 border-[#14102B] bg-[#4CE0C6] p-3 text-[#14102B] shadow-[3px_3px_0_#14102B]">
                    <p className="font-display text-[11px] font-extrabold uppercase">Spent</p>
                    <p className="money mt-0.5 text-base font-extrabold sm:text-lg">
                      {money(selected.spent)}
                    </p>
                  </div>
                  <div className="rounded-[14px] border-2 border-[#14102B] bg-[#FFD23F] p-3 text-[#14102B] shadow-[3px_3px_0_#14102B]">
                    <p className="font-display text-[11px] font-extrabold uppercase">Budget</p>
                    <p className="money mt-0.5 text-base font-extrabold sm:text-lg">
                      {selected.budget !== null ? money(selected.budget) : '—'}
                    </p>
                  </div>
                  <div
                    className={cx(
                      'rounded-[14px] border-2 border-[#14102B] p-3 text-[#14102B] shadow-[3px_3px_0_#14102B]',
                      selected.overBudget ? 'bg-[#FF8773]' : 'bg-[#C4A5FF]',
                    )}
                  >
                    <p className="font-display text-[11px] font-extrabold uppercase">
                      {selected.overBudget ? 'Over by' : 'Remaining'}
                    </p>
                    <p className="money mt-0.5 text-base font-extrabold sm:text-lg">
                      {selected.remaining !== null ? money(Math.abs(selected.remaining)) : '—'}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs font-semibold text-[var(--muted)]">
                Tap a bubble to see spent, budget, and remaining — or drag bubbles around!
              </p>
            )}
          </div>
        </>
      ) : (
        <ul className="divide-y-2 divide-[var(--line-soft)] border-t-[2.5px] border-[var(--border-ink)] px-4 sm:px-5">
          {items.map((item, idx) => {
            const pct =
              item.budget !== null && item.budget > 0
                ? Math.min(100, (item.spent / item.budget) * 100)
                : Math.min(100, item.share * 100);
            return (
              <li key={item.id} className="py-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-display text-base font-bold text-[var(--ink)]">
                        {item.name}
                      </span>
                      {item.overBudget && (
                        <span className="rounded-full border-2 border-[#14102B] bg-[#FF8773] px-2 py-0.5 font-display text-[11px] font-bold text-[#14102B]">
                          Over budget
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-[var(--muted)]">
                      {item.budget !== null ? (
                        <>
                          Budget <span className="money font-bold">{money(item.budget)}</span> ·{' '}
                          {item.overBudget ? (
                            <span className="font-bold text-[var(--coral-text)]">
                              Over by <span className="money">{money(Math.abs(item.remaining))}</span>
                            </span>
                          ) : (
                            <>
                              Remaining <span className="money font-bold">{money(item.remaining)}</span>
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
                        'money text-right text-base font-extrabold',
                        item.overBudget ? 'text-[var(--coral-text)]' : 'text-[var(--ink)]',
                      )}
                    >
                      {money(item.spent)}
                    </span>
                    <Link
                      to={transactionsHref(item, month)}
                      aria-label={`View ${item.name} transactions`}
                      className="grid size-11 place-items-center rounded-xl border-2 border-[var(--border-ink)] bg-[var(--bg)] text-[var(--ink)] shadow-[2px_2px_0_var(--shadow-color)] transition-transform duration-100 hover:-translate-y-0.5"
                    >
                      <ArrowRight className="size-4" />
                    </Link>
                  </div>
                </div>

                <div className="mt-2.5 h-3 w-full overflow-hidden rounded-full border-2 border-[#14102B] bg-[var(--bg)]">
                  <div
                    className={cx('h-full border-r-2 border-[#14102B]', item.overBudget ? 'bg-[#FF8773]' : BAR_COLORS[idx % BAR_COLORS.length])}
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
