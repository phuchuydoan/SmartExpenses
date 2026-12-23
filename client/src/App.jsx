import { Navigate, Route, Routes } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuth } from './lib/auth.jsx';
import Layout from './components/Layout.jsx';
import { Button, ErrorState, Spinner } from './components/ui.jsx';
import Auth from './pages/Auth.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Transactions from './pages/Transactions.jsx';
import Budget from './pages/Budget.jsx';
import Planner from './pages/Planner.jsx';
import Analytics from './pages/Analytics.jsx';
import Goals from './pages/Goals.jsx';
import Advisor from './pages/Advisor.jsx';
import Settings from './pages/Settings.jsx';

export default function App() {
  const { user, ready, error, retry, logout } = useAuth();
  if (!ready) return <Spinner className="min-h-dvh" />;
  if (error) {
    return (
      <div className="grid min-h-dvh place-items-center p-4">
        <div className="w-full max-w-sm">
          <ErrorState error={error} onRetry={retry} />
          <Button variant="ghost" icon={LogOut} className="mt-3 w-full" onClick={logout}>Sign out</Button>
        </div>
      </div>
    );
  }
  if (!user) {
    return (
      <Routes>
        <Route path="/register" element={<Auth mode="register" />} />
        <Route path="*" element={<Auth mode="login" />} />
      </Routes>
    );
  }
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="transactions" element={<Transactions />} />
        <Route path="budget" element={<Budget />} />
        <Route path="planner" element={<Planner />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="goals" element={<Goals />} />
        <Route path="advisor" element={<Advisor />} />
        <Route path="settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
