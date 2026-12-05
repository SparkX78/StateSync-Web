import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { OtpResponse, User } from '../types';
import { authService } from '../services/authService';
import { connectivityService } from '../statesync/offline/connectivityService';
import { browserRecovery } from '../statesync/recovery/browserRecovery';
import { rotateSessionId, setKnownServerVersion } from '../statesync/stateCapture';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (fullName: string, email: string, password: string) => Promise<OtpResponse>;
  verifyOtp: (email: string, otp: string) => Promise<void>;
  resendOtp: (email: string) => Promise<OtpResponse>;
  logout: () => void;
  updateProfile: (fullName: string, phone: string) => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function isJwtExpired(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const payloadJson = atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'));
    const payload = JSON.parse(payloadJson) as { exp?: number };
    if (typeof payload.exp === 'number') {
      return Date.now() >= payload.exp * 1000;
    }
    return false;
  } catch {
    return false;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('token'));
  const [loading, setLoading] = useState<boolean>(true);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    browserRecovery.clearTabNotificationFlag();
    rotateSessionId();
    setKnownServerVersion(0);
  }, []);

  useEffect(() => {
    const handleExpired = () => {
      logout();
    };
    window.addEventListener('statesync:auth-expired', handleExpired);
    return () => window.removeEventListener('statesync:auth-expired', handleExpired);
  }, [logout]);

  useEffect(() => {
    const initAuth = async () => {
      const storedToken = localStorage.getItem('token');
      if (storedToken) {
        if (isJwtExpired(storedToken)) {
          // Expired JWT: require re-login, but preserve IndexedDB workspaces safely
          logout();
          setLoading(false);
          return;
        }

        if (!connectivityService.isOnline()) {
          // Offline reopen: preserve local authenticated session so IndexedDB recovery works
          setLoading(false);
          return;
        }

        try {
          const currentUser = await authService.getCurrentUser();
          setUser(currentUser);
          localStorage.setItem('user', JSON.stringify(currentUser));
        } catch (err: any) {
          // Only log out on explicit 401/403 authentication failure, NEVER on network interruption
          const status = err?.response?.status;
          if (status === 401 || status === 403) {
            logout();
          }
        }
      }
      setLoading(false);
    };

    initAuth();
  }, [logout]);

  const login = async (email: string, password: string) => {
    const data = await authService.login({ email, password });
    setToken(data.token);
    setUser(data.user);
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
  };

  const register = async (fullName: string, email: string, password: string): Promise<OtpResponse> => {
    return await authService.register({ fullName, email, password });
  };

  const verifyOtp = async (email: string, otp: string) => {
    const data = await authService.verifyOtp({ email, otp });
    setToken(data.token);
    setUser(data.user);
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
  };

  const resendOtp = async (email: string): Promise<OtpResponse> => {
    return await authService.resendOtp({ email });
  };

  const updateProfile = async (fullName: string, phone: string) => {
    const updated = await authService.updateProfile({ fullName, phone });
    setUser(updated);
    localStorage.setItem('user', JSON.stringify(updated));
  };

  const refreshUser = async () => {
    if (token && connectivityService.isOnline()) {
      const currentUser = await authService.getCurrentUser();
      setUser(currentUser);
      localStorage.setItem('user', JSON.stringify(currentUser));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token,
        loading,
        login,
        register,
        verifyOtp,
        resendOtp,
        logout,
        updateProfile,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
