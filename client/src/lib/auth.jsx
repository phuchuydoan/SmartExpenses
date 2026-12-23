import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken, setUnauthorizedHandler } from './api.js';
import { setCurrency } from './format.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUserState] = useState(null);
  const [ready, setReady] = useState(false);
  // Set when the saved session could not be checked (server down, no connection).
  const [error, setError] = useState(null);

  const setUser = useCallback((next) => {
    setCurrency(next?.currency);
    setUserState(next);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setError(null); // signing out from the "could not reach the server" screen leads to the login page
  }, [setUser]);

  /** Loads the user for the saved token. Also used by "Try again". */
  const restore = useCallback(() => {
    if (!getToken()) return setReady(true);
    setReady(false);
    setError(null);
    api('/auth/me')
      .then((data) => setUser(data.user))
      // Only a rejected session signs the user out. If the server cannot be reached
      // the token is kept, so the session is still there once it is back.
      .catch((err) => (err.status === 401 ? setToken(null) : setError(err)))
      .finally(() => setReady(true));
  }, [setUser]);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    restore();
  }, [logout, restore]);

  const signIn = useCallback(
    async (path, body) => {
      const data = await api(path, { method: 'POST', body });
      setToken(data.token);
      setUser(data.user);
      return data.user;
    },
    [setUser],
  );

  const login = useCallback(
    (email, password) => signIn('/auth/login', { email, password }),
    [signIn],
  );

  const register = useCallback(
    (name, email, password) => {
      let timezone;
      try {
        timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      } catch {
        // fall back to server default
      }
      return signIn('/auth/register', { name, email, password, ...(timezone ? { timezone } : {}) });
    },
    [signIn],
  );

  const value = useMemo(
    () => ({
      user,
      ready,
      error,
      retry: restore,
      setUser,
      logout,
      signIn,
      login,
      register,
    }),
    [user, ready, error, restore, setUser, logout, signIn, login, register],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
