import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { getCurrentUser, loginAccount, logoutAccount, registerAccount } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then(({ user }) => {
        if (active) setSession(user);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = async (credentials) => {
    setError('');
    const result = await loginAccount(credentials);
    setSession(result.user);
    return result.user;
  };

  const register = async (account) => {
    setError('');
    const result = await registerAccount(account);
    setSession(result.user);
    return result.user;
  };

  const logout = async () => {
    await logoutAccount();
    setSession(null);
  };

  const value = useMemo(() => ({
    session,
    isAuthenticated: Boolean(session),
    loading,
    error,
    login,
    register,
    logout,
  }), [session, loading, error]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth harus digunakan di dalam AuthProvider');
  return context;
}
