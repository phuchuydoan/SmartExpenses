import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { Logo, ThemeToggle } from '../components/Layout.jsx';
import { LivingHorizon } from '../components/LivingHorizon.jsx';

// 6 calm translucent bubbles arranged inside their own bounded strip so they never
// overlap each other or cover any text at any viewport width.
const BUBBLES = [
  { id: 'b1', cx: 68, cy: 52, r: 28, ax: 4, ay: 3, sx: 0.42, sy: 0.55, p: 0.2, tint: 'teal' },
  { id: 'b2', cx: 156, cy: 36, r: 19, ax: 3, ay: 4, sx: 0.51, sy: 0.39, p: 1.4, tint: 'sky' },
  { id: 'b3', cx: 248, cy: 58, r: 32, ax: 4, ay: 3, sx: 0.34, sy: 0.48, p: 2.6, tint: 'teal' },
  { id: 'b4', cx: 344, cy: 38, r: 22, ax: 3, ay: 4, sx: 0.46, sy: 0.41, p: 3.9, tint: 'sky' },
  { id: 'b5', cx: 434, cy: 54, r: 26, ax: 4, ay: 3, sx: 0.38, sy: 0.52, p: 5.1, tint: 'teal' },
  { id: 'b6', cx: 524, cy: 40, r: 17, ax: 3, ay: 3, sx: 0.49, sy: 0.36, p: 0.9, tint: 'sky' },
];

function AmbientBubbles({ paused }) {
  const wrapRef = useRef(null);
  const nodesRef = useRef([]);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const obs = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.05 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !inView || paused) return undefined;

    let raf = 0;
    const start = performance.now();
    const tick = (now) => {
      const t = (now - start) / 1000;
      for (let i = 0; i < BUBBLES.length; i += 1) {
        const b = BUBBLES[i];
        const g = nodesRef.current[i];
        if (!g) continue;
        const dx = Math.sin(t * b.sx + b.p) * b.ax;
        const dy = Math.cos(t * b.sy + b.p * 1.3) * b.ay;
        g.setAttribute('transform', `translate(${dx.toFixed(2)}, ${dy.toFixed(2)})`);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, paused]);

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      className="overflow-hidden border-b border-[var(--line)] bg-[var(--bg)] px-2 py-2"
    >
      <svg viewBox="0 0 580 100" className="block h-[76px] w-full sm:h-[92px]">
        {BUBBLES.map((b, i) => (
          <g key={b.id} ref={(el) => { nodesRef.current[i] = el; }}>
            <circle
              cx={b.cx}
              cy={b.cy}
              r={b.r}
              fill="var(--bubble-fill)"
              stroke={b.tint === 'teal' ? 'var(--bubble-rim)' : 'var(--contour)'}
              strokeOpacity={b.tint === 'teal' ? 0.95 : 0.45}
              strokeWidth="1.1"
            />
            <path
              d={`M ${(b.cx - b.r * 0.56).toFixed(1)} ${(b.cy - b.r * 0.34).toFixed(1)} A ${(b.r * 0.72).toFixed(1)} ${(b.r * 0.72).toFixed(1)} 0 0 1 ${(b.cx + b.r * 0.14).toFixed(1)} ${(b.cy - b.r * 0.68).toFixed(1)}`}
              fill="none"
              stroke="var(--bubble-highlight)"
              strokeWidth="1.15"
              strokeLinecap="round"
            />
          </g>
        ))}
      </svg>
    </div>
  );
}

function SampleDashboardPreview({ horizonActive }) {
  return (
    <aside
      aria-label="Sample dashboard preview"
      className="overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--surface)]"
    >
      {/* Dedicated bubble strip: strictly above text so bubbles never cover content */}
      <AmbientBubbles paused={horizonActive} />

      <div className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
          <span className="inline-flex items-center gap-2 text-xs font-medium text-[var(--ink-2)]">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-[var(--teal)]" />
            On track
          </span>
          <span className="rounded border border-[var(--line-strong)] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            Sample data
          </span>
        </div>

        <div className="mt-4">
          <p className="section-label">Still spendable today</p>
          <p className="money mt-1 text-4xl font-semibold tracking-tight text-[var(--ink)] sm:text-5xl">
            $28.50
          </p>
          <p className="mt-1.5 text-xs text-[var(--muted)]">
            Spent <span className="money font-medium text-[var(--ink-2)]">$11.50</span> of{' '}
            <span className="money font-medium text-[var(--ink-2)]">$40.00</span> today
          </p>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 border-y border-[var(--line)] py-3">
          <div>
            <p className="section-label">Left this month</p>
            <p className="money mt-1 text-xl font-semibold text-[var(--ink)]">$412.00</p>
          </div>
          <div className="border-l border-[var(--line)] pl-4">
            <p className="section-label">Next bill due</p>
            <p className="money mt-1 text-xl font-semibold text-[var(--ink)]">$15.00</p>
            <p className="truncate text-[11px] text-[var(--muted)]">Phone plan · Dec 25</p>
          </div>
        </div>

        <ul className="mt-1 divide-y divide-[var(--line)] text-xs">
          <li className="flex items-baseline justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate font-medium text-[var(--ink)]">Groceries &amp; coffee</p>
              <p className="text-[11px] text-[var(--muted)]">Food &amp; Drinks · Dec 23</p>
            </div>
            <span className="money shrink-0 font-semibold text-[var(--ink)]">−$11.50</span>
          </li>
          <li className="flex items-baseline justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate font-medium text-[var(--ink)]">Design retainer</p>
              <p className="text-[11px] text-[var(--muted)]">Freelance · Dec 18</p>
            </div>
            <span className="money shrink-0 font-semibold text-[var(--teal)]">+$320.00</span>
          </li>
        </ul>
      </div>
    </aside>
  );
}

export default function Auth({ mode = 'login' }) {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const isRegister = mode === 'register';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [horizonActive, setHorizonActive] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (isRegister) await register(name.trim(), email.trim(), password);
      else await login(email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const tryDemo = async () => {
    setError('');
    setBusy(true);
    try {
      await login('demo@smartspend.app', 'demo12345');
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--ink)]">
      {/* Top chrome */}
      <header className="border-b border-[var(--line)] bg-[var(--bg)]">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6 lg:h-16">
          <Logo />
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-12 pt-5 sm:px-6 lg:pt-8">
        {/* Slim Living Horizon */}
        <LivingHorizon
          state="calm"
          statusLabel="On track"
          compact
          onPointerActivity={setHorizonActive}
          className="mb-7 lg:mb-10"
        />

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
          {/* Form column */}
          <section className="animate-rise lg:col-span-5">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--ink)] sm:text-4xl">
              {isRegister ? 'Create your account' : 'Sign in'}
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-2)]">
              SmartSpend turns your monthly budget, upcoming bills, and daily spending into one calm number.
            </p>

            <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
              {isRegister && (
                <div>
                  <label htmlFor="auth-name" className="label">Full name</label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nguyễn Minh Anh"
                    className="input-instrument"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="label">Email</label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="input-instrument"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="label">Password</label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isRegister ? 'At least 6 characters' : 'Your password'}
                  className="input-instrument"
                />
              </div>

              {error && (
                <p
                  role="alert"
                  className="border-l-2 border-[var(--coral)] bg-[var(--coral-soft)] px-3 py-2.5 text-sm font-medium text-[var(--coral-text)]"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="btn-instrument-coral w-full"
              >
                {busy
                  ? isRegister
                    ? 'Creating account…'
                    : 'Signing in…'
                  : isRegister
                    ? 'Create account'
                    : 'Sign in'}
              </button>
            </form>

            {!isRegister && (
              <div className="mt-3">
                <button
                  type="button"
                  onClick={tryDemo}
                  disabled={busy}
                  className="btn-instrument-line w-full"
                >
                  Try the demo account
                </button>
              </div>
            )}

            <p className="mt-6 border-t border-[var(--line)] pt-5 text-sm text-[var(--muted)]">
              {isRegister ? (
                <>
                  Already have an account?{' '}
                  <Link
                    to="/login"
                    className="inline-flex min-h-[44px] items-center font-medium text-[var(--ink)] underline underline-offset-4"
                  >
                    Sign in
                  </Link>
                </>
              ) : (
                <>
                  New to SmartSpend?{' '}
                  <Link
                    to="/register"
                    className="inline-flex min-h-[44px] items-center font-medium text-[var(--ink)] underline underline-offset-4"
                  >
                    Create an account
                  </Link>
                </>
              )}
            </p>
          </section>

          {/* Sample dashboard preview column */}
          <div className="lg:col-span-7">
            <SampleDashboardPreview horizonActive={horizonActive} />
          </div>
        </div>
      </main>
    </div>
  );
}
