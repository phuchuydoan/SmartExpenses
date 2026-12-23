import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { Logo, ThemeToggle } from '../components/Layout.jsx';
import { LivingHorizon } from '../components/LivingHorizon.jsx';
import { PiggySticker, StarSparkSticker } from '../components/StickerIcons.jsx';

// 6 playful thick-outlined candy bubbles in their own dedicated strip (never cover text)
const BUBBLES = [
  { id: 'b1', cx: 68, cy: 52, r: 27, ax: 4, ay: 3, sx: 0.42, sy: 0.55, p: 0.2, fill: '#4CE0C6' },
  { id: 'b2', cx: 156, cy: 38, r: 19, ax: 3, ay: 4, sx: 0.51, sy: 0.39, p: 1.4, fill: '#FFD23F' },
  { id: 'b3', cx: 248, cy: 56, r: 30, ax: 4, ay: 3, sx: 0.34, sy: 0.48, p: 2.6, fill: '#FF9EC4' },
  { id: 'b4', cx: 344, cy: 40, r: 22, ax: 3, ay: 4, sx: 0.46, sy: 0.41, p: 3.9, fill: '#C4A5FF' },
  { id: 'b5', cx: 434, cy: 54, r: 25, ax: 4, ay: 3, sx: 0.38, sy: 0.52, p: 5.1, fill: '#8BE0FF' },
  { id: 'b6', cx: 524, cy: 42, r: 17, ax: 3, ay: 3, sx: 0.49, sy: 0.36, p: 0.9, fill: '#8EF0B8' },
];

function AmbientBubbles({ paused }) {
  const wrapRef = useRef(null);
  const nodesRef = useRef([]);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const obs = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.05 });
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
      className="overflow-hidden border-b-[2.5px] border-[#14102B] bg-[#FFF8EC] px-2 py-2"
    >
      <svg viewBox="0 0 580 104" className="block h-[80px] w-full sm:h-[94px]">
        {BUBBLES.map((b, i) => (
          <g key={b.id} ref={(el) => { nodesRef.current[i] = el; }}>
            <circle cx={b.cx + 3} cy={b.cy + 3} r={b.r} fill="#14102B" />
            <circle cx={b.cx} cy={b.cy} r={b.r} fill={b.fill} stroke="#14102B" strokeWidth="2.6" />
            <path
              d={`M ${(b.cx - b.r * 0.54).toFixed(1)} ${(b.cy - b.r * 0.34).toFixed(1)} A ${(b.r * 0.68).toFixed(1)} ${(b.r * 0.68).toFixed(1)} 0 0 1 ${(b.cx + b.r * 0.1).toFixed(1)} ${(b.cy - b.r * 0.66).toFixed(1)}`}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2.8"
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
      className="neo-card-lg relative overflow-visible"
    >
      <div className="pointer-events-none absolute -right-3 -top-5 rotate-12">
        <StarSparkSticker className="size-12" />
      </div>

      <div className="overflow-hidden rounded-[19px]">
        <AmbientBubbles paused={horizonActive} />

        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 pb-4">
            <span className="neo-pill bg-[#4CE0C6] text-[#14102B]">
              <span aria-hidden="true" className="size-2 rounded-full border border-[#14102B] bg-white" />
              <span className="font-display">On track</span>
            </span>
            <span className="neo-pill bg-[#C4A5FF] text-[#14102B] font-display uppercase tracking-wider">
              Sample data
            </span>
          </div>

          <div className="rounded-[18px] border-[2.5px] border-[#14102B] bg-[#FFD23F] p-4 text-[#14102B] shadow-[4px_4px_0_#14102B]">
            <p className="font-display text-xs font-extrabold uppercase tracking-wider">
              Still spendable today
            </p>
            <p className="money mt-0.5 text-4xl font-extrabold tracking-tight sm:text-5xl">
              $28.50
            </p>
            <p className="mt-1 text-xs font-semibold text-[#14102B]/85">
              Spent <span className="money font-extrabold">$11.50</span> of{' '}
              <span className="money font-extrabold">$40.00</span> today
            </p>
          </div>

          <div className="mt-3.5 grid grid-cols-2 gap-3">
            <div className="rounded-[16px] border-[2.5px] border-[#14102B] bg-[#4CE0C6] p-3.5 text-[#14102B] shadow-[3px_3px_0_#14102B]">
              <p className="font-display text-[11px] font-extrabold uppercase">Left this month</p>
              <p className="money mt-0.5 text-2xl font-extrabold">$412.00</p>
            </div>
            <div className="rounded-[16px] border-[2.5px] border-[#14102B] bg-[#FF9EC4] p-3.5 text-[#14102B] shadow-[3px_3px_0_#14102B]">
              <p className="font-display text-[11px] font-extrabold uppercase">Next bill due</p>
              <p className="money mt-0.5 text-2xl font-extrabold">$15.00</p>
              <p className="truncate text-[11px] font-semibold">Phone plan · Dec 25</p>
            </div>
          </div>

          <ul className="mt-4 divide-y-2 divide-[var(--line-soft)] text-xs">
            <li className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-bold text-[var(--ink)]">Groceries &amp; coffee</p>
                <p className="text-[11px] font-medium text-[var(--muted)]">Food &amp; Drinks · Dec 23</p>
              </div>
              <span className="money shrink-0 rounded-full border-2 border-[#14102B] bg-[#FFF0D4] px-2.5 py-0.5 font-extrabold text-[#14102B]">
                −$11.50
              </span>
            </li>
            <li className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-bold text-[var(--ink)]">Design retainer</p>
                <p className="text-[11px] font-medium text-[var(--muted)]">Freelance · Dec 18</p>
              </div>
              <span className="money shrink-0 rounded-full border-2 border-[#14102B] bg-[#8EF0B8] px-2.5 py-0.5 font-extrabold text-[#14102B]">
                +$320.00
              </span>
            </li>
          </ul>
        </div>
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

  useEffect(() => {
    setError('');
  }, [mode]);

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

  // The demo account's password is public (prisma/seed.js), so the shortcut is
  // shown only in development unless VITE_SHOW_DEMO=true is set at build time.
  const showDemo = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO === 'true';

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
    <div className="min-h-dvh text-[var(--ink)]">
      <header className="border-b-[3px] border-[var(--border-ink)] bg-[var(--bg)]">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-14 pt-6 sm:px-6 lg:pt-8">
        <LivingHorizon
          state="calm"
          statusLabel="On track"
          compact
          onPointerActivity={setHorizonActive}
          className="mb-8"
        />

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start lg:gap-10">
          {/* Playful neo-brutalist form card with peeking piggy sticker */}
          <section className="neo-card-lg animate-rise relative p-6 sm:p-7 lg:col-span-5">
            <div className="pointer-events-none absolute -right-3 -top-6 rotate-6">
              <PiggySticker className="size-14" />
            </div>

            <h1 className="font-display text-3xl font-extrabold tracking-tight text-[var(--ink)] sm:text-4xl">
              {isRegister ? 'Create account' : 'Sign in'}
            </h1>
            <p className="mt-2 text-sm font-medium leading-relaxed text-[var(--ink-2)]">
              SmartSpend turns your monthly budget, upcoming bills, and daily spending into one clear number.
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
                  minLength={8}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isRegister ? 'At least 8 characters' : 'Your password'}
                  className="input-instrument"
                />
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border-2 border-[#14102B] bg-[#FF8773] px-3.5 py-2.5 text-sm font-bold text-[#14102B]"
                >
                  {error}
                </p>
              )}

              <button type="submit" disabled={busy} className="btn-instrument-coral w-full">
                {busy
                  ? isRegister
                    ? 'Creating account…'
                    : 'Signing in…'
                  : isRegister
                    ? 'Create account'
                    : 'Sign in'}
              </button>
            </form>

            {!isRegister && showDemo && (
              <div className="mt-3">
                <button
                  type="button"
                  onClick={tryDemo}
                  disabled={busy}
                  className="btn-instrument-line w-full bg-[#4CE0C6] text-[#14102B] hover:bg-[#3FD3B9]"
                >
                  Try the demo account
                </button>
              </div>
            )}

            <p className="mt-5 border-t-2 border-[var(--line-soft)] pt-4 text-sm font-medium text-[var(--muted)]">
              {isRegister ? (
                <>
                  Already have an account?{' '}
                  <Link
                    to="/login"
                    className="inline-flex min-h-[44px] items-center font-display font-bold text-[var(--ink)] underline decoration-2 underline-offset-4"
                  >
                    Sign in
                  </Link>
                </>
              ) : (
                <>
                  New to SmartSpend?{' '}
                  <Link
                    to="/register"
                    className="inline-flex min-h-[44px] items-center font-display font-bold text-[var(--ink)] underline decoration-2 underline-offset-4"
                  >
                    Create an account
                  </Link>
                </>
              )}
            </p>
          </section>

          <div className="lg:col-span-7">
            <SampleDashboardPreview horizonActive={horizonActive} />
          </div>
        </div>
      </main>
    </div>
  );
}
