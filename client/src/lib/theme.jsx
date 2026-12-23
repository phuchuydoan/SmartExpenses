import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const KEY = 'smartspend.theme';
const ThemeContext = createContext({ theme: 'light', toggle: () => {} });

function systemTheme() {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeProvider({ children }) {
  const [override, setOverride] = useState(() => {
    try {
      const saved = localStorage.getItem(KEY);
      return saved === 'light' || saved === 'dark' ? saved : null;
    } catch {
      return null;
    }
  });
  const [system, setSystem] = useState(systemTheme);

  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e) => setSystem(e.matches ? 'dark' : 'light');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const theme = override ?? system;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('theme-switching');
    if (override) {
      root.dataset.theme = override;
    } else {
      delete root.dataset.theme;
    }
    // Force style flush then re-enable normal 140ms hover/press transitions
    void root.offsetHeight;
    root.classList.remove('theme-switching');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#061417' : '#EAF4F8');
  }, [override, theme]);

  const value = useMemo(
    () => ({
      theme,
      toggle() {
        const next = theme === 'dark' ? 'light' : 'dark';
        setOverride(next);
        try {
          localStorage.setItem(KEY, next);
        } catch {
          // ignore storage failures
        }
      },
    }),
    [theme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
