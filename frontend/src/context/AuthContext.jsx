import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    let active = true;

    api.get('/api/auth/me')
      .then(({ user: currentUser }) => {
        if (active) setUser(currentUser);
      })
      .catch((error) => {
        if (active && error.status !== 401) {
          setAuthError(error.message);
        }
      })
      .finally(() => {
        if (active) setInitializing(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    setAuthError('');
    const result = await api.post('/api/auth/login', credentials);
    setUser(result.user);
    return result.user;
  }, []);

  const register = useCallback((details) => (
    api.post('/api/auth/register', details)
  ), []);

  const logout = useCallback(async () => {
    await api.post('/api/auth/logout');
    setUser(null);
    setAuthError('');
  }, []);

  const value = useMemo(() => ({
    user,
    initializing,
    authError,
    login,
    register,
    logout,
  }), [user, initializing, authError, login, register, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}
