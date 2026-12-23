import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { WeatherBand } from '../components/WeatherBand.jsx';

const SAMPLE = {
  leftover: '$18.40',
  spent: '$12.10 of $30.50',
  month: '$412.00',
  bill: 'Phone plan · Dec 25 · $15.00',
};

function SampleDashboard() {
  return (
    <aside className="login-preview" aria-label="Sample dashboard preview">
      <div style={{ padding: '0.85rem 1rem 0' }}>
        <p className="sample-flag">Sample data</p>
      </div>
      <div style={{ padding: '0 1rem 1rem' }}>
        <p className="dash-kicker">Still spendable today</p>
        <p className="dash-hero">{SAMPLE.leftover}</p>
        <p className="dash-sub">Spent {SAMPLE.spent} today</p>
        <dl className="dash-pair" style={{ marginTop: '0.9rem' }}>
          <div>
            <dt>Left this month</dt>
            <dd className="money">{SAMPLE.month}</dd>
          </div>
          <div>
            <dt>Next bill due</dt>
            <dd>{SAMPLE.bill}</dd>
          </div>
        </dl>
      </div>
    </aside>
  );
}

export default function Auth({ mode }) {
  const isRegister = mode === 'register';
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function run(path, body) {
    setLoading(true);
    setError('');
    try {
      await signIn(path, body);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const submit = (e) => {
    e.preventDefault();
    if (isRegister) {
      run('/auth/register', { ...form, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' });
    } else {
      run('/auth/login', { email: form.email, password: form.password });
    }
  };

  return (
    <div className="login-shell">
      <div className="login-brand">
        <WeatherBand weather={{ state: 'clear', label: 'On track' }} />
        <div style={{ padding: '1.25rem 1.1rem 0.4rem' }}>
          <p className="font-display" style={{ fontSize: '1.4rem', fontWeight: 650 }}>SmartSpend</p>
          <h1 className="font-display" style={{ marginTop: '0.8rem', fontSize: '1.7rem', lineHeight: 1.2 }}>
            See what you can still spend today.
          </h1>
          <p className="dash-sub">SmartSpend turns your monthly budget, bills and spending into a daily allowance.</p>
        </div>
      </div>

      <div className="login-form" style={{ display: 'flex', alignItems: 'center', padding: '1.25rem 1.1rem 2rem' }}>
        <div style={{ width: '100%', maxWidth: '24rem', margin: '0 auto' }}>
          <h2 className="font-display" style={{ fontSize: '1.5rem' }}>{isRegister ? 'Create your account' : 'Sign in'}</h2>
          <p className="dash-sub">{isRegister ? 'Start with your name, email and a password.' : 'Use your email and password.'}</p>

          <form onSubmit={submit} style={{ marginTop: '1.2rem', display: 'grid', gap: '0.9rem' }}>
            {isRegister && (
              <label className="field"><span>Name</span><input value={form.name} onChange={set('name')} autoComplete="name" required maxLength={100} /></label>
            )}
            <label className="field"><span>Email</span><input type="email" value={form.email} onChange={set('email')} autoComplete="email" required /></label>
            <label className="field">
              <span>Password</span>
              <input type="password" value={form.password} onChange={set('password')} autoComplete={isRegister ? 'new-password' : 'current-password'} required minLength={isRegister ? 8 : 1} maxLength={72} />
              {isRegister && <small>At least 8 characters</small>}
            </label>
            {error && <p role="alert" style={{ background: 'var(--danger-bg)', color: 'var(--danger)', padding: '0.7rem 0.8rem' }}>{error}</p>}
            <button type="submit" className="btn btn-coral" disabled={loading}>{loading ? (isRegister ? 'Creating account…' : 'Signing in…') : isRegister ? 'Create account' : 'Sign in'}</button>
          </form>

          {!isRegister && (
            <button type="button" className="btn btn-quiet" style={{ width: '100%', marginTop: '0.7rem' }} disabled={loading} onClick={() => run('/auth/login', { email: 'demo@smartspend.app', password: 'demo12345' })}>
              Try the demo account
            </button>
          )}
          <p className="dash-sub" style={{ marginTop: '1rem', textAlign: 'center' }}>
            {isRegister ? 'Already have an account? ' : 'New to SmartSpend? '}
            <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Sign in' : 'Create an account'}</Link>
          </p>
        </div>
      </div>

      <div className="login-sample" style={{ padding: '0 1.1rem 2rem' }}>
        <SampleDashboard />
      </div>
    </div>
  );
}
