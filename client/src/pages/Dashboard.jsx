import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useApi } from '../lib/hooks.jsx';
import { formatDate, formatLongDate, money } from '../lib/format.js';
import { weatherFromPlan } from '../lib/weather.js';
import { WeatherBand } from '../components/WeatherBand.jsx';

function Money({ value, sign }) {
  const n = Number(value ?? 0);
  const prefix = sign === 'income' ? '+' : sign === 'expense' || sign === 'savings' ? '−' : '';
  return <span className="money">{prefix}{money(Math.abs(n))}</span>;
}

function DashboardSkeleton() {
  return (
    <div className="dash" aria-busy="true" aria-live="polite">
      <div className="weather-band skel" />
      <div className="dash-today">
        <div className="skel" style={{ width: '10rem' }} />
        <div className="skel" style={{ width: '12rem', height: '3rem', marginTop: '0.6rem' }} />
        <div className="skel" style={{ width: '14rem', marginTop: '0.6rem' }} />
      </div>
      <p className="dash-kicker">Loading today’s numbers…</p>
    </div>
  );
}

function DashboardError({ error, onRetry }) {
  return (
    <div className="dash">
      <h1 className="font-display text-2xl">The dashboard could not load</h1>
      <p className="dash-sub">{error?.message || 'Something went wrong while reading your numbers.'}</p>
      <button type="button" className="btn btn-coral" onClick={onRetry}>Try again</button>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi('/dashboard');
  if (loading && !data) return <DashboardSkeleton />;
  if (error && !data) return <DashboardError error={error} onRetry={reload} />;

  const { budget, plan, insight } = data;
  const upcomingBills = data.upcomingBills ?? plan?.upcomingBills ?? [];
  const nextBill = upcomingBills[0];
  const weather = weatherFromPlan(plan);
  const over = Boolean(plan && (plan.dailyLimit <= 0 ? plan.spentToday > 0 : plan.spentToday > plan.dailyLimit));
  const firstName = user.name.split(' ')[0];

  return (
    <div className="dash">
      <WeatherBand weather={weather} />

      <div className="dash-today">
        <p className="dash-kicker">{formatLongDate(data.today)} · {firstName}</p>
        {plan ? (
          <>
            <p className="dash-kicker" style={{ marginTop: '0.7rem' }}>{over ? "Over today's limit" : 'Still spendable today'}</p>
            <p className="dash-hero"><Money value={over ? plan.overspent : plan.leftover} /></p>
            <p className="dash-sub">
              Spent <Money value={plan.spentToday} /> of <Money value={plan.dailyLimit} /> today
            </p>
            {over && (
              <p className="dash-note">
                Tomorrow’s allowance is about <Money value={plan.tomorrowLimit} />.{' '}
                <Link to="/planner">See today’s plan</Link>
              </p>
            )}
          </>
        ) : (
          <>
            <p className="dash-kicker" style={{ marginTop: '0.7rem' }}>Still spendable today</p>
            <p className="dash-hero">Not set</p>
            <p className="dash-sub">Set a monthly budget to see today’s allowance.</p>
            <p style={{ marginTop: '0.8rem' }}>
              <Link to="/budget" className="btn btn-coral">Create a budget</Link>
            </p>
          </>
        )}
      </div>

      <dl className="dash-pair">
        <div>
          <dt>Left this month</dt>
          <dd>{budget ? <Money value={budget.remaining} /> : 'No budget yet'}</dd>
        </div>
        <div>
          <dt>Next bill due</dt>
          <dd>
            {nextBill ? (
              <>
                {nextBill.description}
                <div className="money-meta">{formatDate(nextBill.date)}</div>
                <div className="money"><Money value={nextBill.amount} /></div>
              </>
            ) : (
              'No bills due this month'
            )}
          </dd>
        </div>
        <div>
          <dt>Account balance</dt>
          <dd><Money value={data.balance} /></dd>
        </div>
      </dl>

      <div className="dash-main">
        <section className="dash-section">
          <h2>Recent transactions <Link to="/transactions">See all</Link></h2>
          {data.recent.length ? (
            <ul>
              {data.recent.map((t) => {
                const kind = t.type === 'income' ? 'income' : t.type === 'savings' ? 'savings' : 'expense';
                const title = t.description || t.category?.name || (t.type === 'savings' ? 'Savings' : 'Transaction');
                return (
                  <li key={t.id} className="money-row">
                    <div>
                      <p>{title}</p>
                      <p className="money-meta">{[t.category?.name ?? (t.type === 'savings' ? 'Savings' : 'Uncategorised'), formatDate(t.date)].filter(Boolean).join(' · ')}</p>
                    </div>
                    <p className="money-amt"><Money value={t.amount} sign={kind} /></p>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="dash-sub">No transactions yet. Add an expense or income to start the list.</p>
          )}
        </section>

        <div>
          <section className="dash-section">
            <h2>Upcoming bills</h2>
            {upcomingBills.length ? (
              <ul>
                {upcomingBills.slice(0, 4).map((b) => (
                  <li key={`${b.recurringId}-${b.date}`} className="money-row">
                    <div>
                      <p>{b.description}</p>
                      <p className="money-meta">{formatDate(b.date)}</p>
                    </div>
                    <p className="money-amt"><Money value={b.amount} /></p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="dash-sub">No bills due this month.</p>
            )}
          </section>

          <section className="dash-section" style={{ marginTop: '1.25rem' }}>
            <h2>Monthly budget <Link to="/budget">Manage</Link></h2>
            {budget ? (
              <>
                <p className="dash-sub">
                  <Money value={budget.totalSpent} /> spent of <Money value={budget.totalLimit} />
                  {budget.remaining >= 0 ? ` · ${money(budget.remaining)} remaining` : ` · ${money(-budget.remaining)} over budget`}
                </p>
                <ul>
                  {budget.categories.map((c) => (
                    <li key={c.id} className="money-row">
                      <div>
                        <p>{c.name}</p>
                        <p className="money-meta">{c.percentUsed}% used</p>
                      </div>
                      <p className="money-amt"><Money value={c.spent} /> / <Money value={c.limit} /></p>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="dash-sub">No monthly budget yet. Create one to split income across categories.</p>
            )}
          </section>
        </div>
      </div>

      <section className="dash-section">
        <h2>Savings goals <Link to="/goals">See all</Link></h2>
        {data.goals.length ? (
          <ul>
            {data.goals.slice(0, 3).map((g) => (
              <li key={g.id} className="money-row">
                <div>
                  <p>{g.name}</p>
                  <p className="money-meta">{g.percent}% saved</p>
                </div>
                <p className="money-amt">{g.percent}%</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="dash-sub">No savings goals yet.</p>
        )}
      </section>

      <section className="dash-section">
        <h2>AI insight <Link to="/advisor">Open advisor</Link></h2>
        {insight ? (
          <p className="dash-sub">{insight.summary}</p>
        ) : (
          <p className="dash-sub">No analysis yet. Open the advisor when you want a reading of this month.</p>
        )}
      </section>
    </div>
  );
}
