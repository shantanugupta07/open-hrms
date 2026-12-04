import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import {
  clearTokens,
  fetchMe,
  getAccessToken,
  getRefreshToken,
  loginRequest,
  logoutRequest,
  setTokens,
} from '../lib/api';
import type { RoleName, User } from '../lib/types';

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: User | null) => void;
  hasAnyRole: (...roles: RoleName[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      setIsLoading(false);
      return;
    }
    fetchMe()
      .then((profile) => setUser(profile))
      .catch(() => {
        clearTokens();
        setUser(null);
      })
      .finally(() => setIsLoading(false));
  }, []);

  async function login(email: string, password: string) {
    const res = await loginRequest(email, password);
    setTokens(res.accessToken, res.refreshToken);
    setUser(res.user);
  }

  async function logout() {
    await logoutRequest(getRefreshToken());
    clearTokens();
    setUser(null);
  }

  function hasAnyRole(...roles: RoleName[]) {
    if (!user) return false;
    return roles.some((r) => user.roles.includes(r));
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user),
        login,
        logout,
        setUser,
        hasAnyRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
