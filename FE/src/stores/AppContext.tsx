'use client';

import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import { User, ToastNotification } from '@/types';
import { apiRequest, ApiError, errorMessage } from '@/lib/api-client';
import { parseSession, type Credentials, type Registration } from '@/lib/contracts';
import type { LoginSecurity } from '@/lib/login-security';
import { InquiryProvider } from './InquiryContext';

interface AppContextType {
  // Auth state
  user: User | null;
  isLoggedIn: boolean;
  login: (credentials: Credentials) => Promise<LoginSecurity>;
  register: (details: Registration) => Promise<void>;
  authLoading: boolean;
  logout: () => void;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  authModalMode: 'login' | 'register';
  setAuthModalMode: (mode: 'login' | 'register') => void;

  // Toast state
  toasts: ToastNotification[];
  addToast: (title: string, message: string, type?: 'success' | 'info' | 'cart') => void;
  removeToast: (id: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

// In-memory (RAM) cache inside the browser tab so page transitions do not flicker
// or re-query /auth/me repeatedly; backed across restarts by the HttpOnly session cookie.
const RAM_SESSION_TTL_MS = 2 * 60 * 1000;
let ramSessionCache: { user: User | null; verifiedAt: number } | null = null;

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Auth state
  const [user, setUser] = useState<User | null>(() => ramSessionCache?.user ?? null);
  const [authLoading, setAuthLoading] = useState<boolean>(() => !ramSessionCache);
  const authLock = useRef(false);
  const authGeneration = useRef(0);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');

  // Toast state
  const [toasts, setToasts] = useState<ToastNotification[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    const generation = authGeneration.current;
    const freshRam = ramSessionCache && Date.now() - ramSessionCache.verifiedAt < RAM_SESSION_TTL_MS;
    if (!freshRam) {
      apiRequest('/auth/me', { signal: controller.signal }).then(value => {
        if (!controller.signal.aborted && generation === authGeneration.current) {
          const nextUser = parseSession(value).user;
          ramSessionCache = { user: nextUser, verifiedAt: Date.now() };
          setUser(nextUser);
        }
      }).catch(error => {
        if (!controller.signal.aborted) {
          if (error instanceof ApiError && error.status === 401) {
            ramSessionCache = { user: null, verifiedAt: Date.now() };
          } else {
            addToast('Chưa thể kiểm tra tài khoản', errorMessage(error));
          }
        }
      }).finally(() => { if (!controller.signal.aborted && generation === authGeneration.current) setAuthLoading(false); });
    } else {
      setAuthLoading(false);
    }
    const expired = () => {
      authGeneration.current++;
      ramSessionCache = { user: null, verifiedAt: Date.now() };
      setUser(null);
    };
    const resume = () => {
      if (document.visibilityState === 'visible') {
        if (ramSessionCache && Date.now() - ramSessionCache.verifiedAt < RAM_SESSION_TTL_MS) return;
        const generation = authGeneration.current;
        apiRequest('/auth/me').then(value => {
          if (generation === authGeneration.current) {
            const nextUser = parseSession(value).user;
            ramSessionCache = { user: nextUser, verifiedAt: Date.now() };
            setUser(nextUser);
          }
        }).catch(error => {
          if (generation === authGeneration.current && error instanceof ApiError && error.status === 401) expired();
        });
      }
    };
    window.addEventListener('aura:session-expired', expired);
    document.addEventListener('visibilitychange', resume);
    return () => { controller.abort(); window.removeEventListener('aura:session-expired', expired); document.removeEventListener('visibilitychange', resume); };
  }, []);

  // Toast Helper
  const addToast = (title: string, message: string, type: 'success' | 'info' | 'cart' = 'info') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`;
    setToasts((prev) => [...prev, { id, title, message, type }]);

    setTimeout(() => {
      removeToast(id);
    }, 4000);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Identity is always obtained from the server; the browser never chooses its role.
  const login = async (credentials: Credentials) => {
    if (authLock.current) throw new ApiError(409);
    authLock.current = true; authGeneration.current++; setAuthLoading(true);
    try {
      const result = await apiRequest<LoginSecurity>('/auth/login', { method: 'POST', body: credentials });
      if (result.requiresMfa || result.requiresPasswordChange) return result;
      const session = parseSession(await apiRequest('/auth/me'));
      ramSessionCache = { user: session.user, verifiedAt: Date.now() };
      setUser(session.user); if (!result.recoveryCodes?.length) setIsAuthModalOpen(false);
      addToast('Đăng nhập thành công', 'Chào mừng ' + session.user.name + ' quay trở lại.', 'success');
      return result;
    } finally { authLock.current = false; setAuthLoading(false); }
  };
  const register = async (details: Registration) => {
    await apiRequest('/auth/register', { method: 'POST', body: details });
    setAuthModalMode('login');
    addToast('Đã tạo tài khoản', 'Tài khoản đã sẵn sàng, bạn có thể đăng nhập ngay.', 'success');
  };
  const logout = async () => {
    if (authLock.current) return;
    authLock.current = true; authGeneration.current++;
    try {
      try { await apiRequest('/auth/logout', { method: 'POST' }); }
      catch (error) { if (!(error instanceof ApiError && error.status === 401)) throw error; }
      ramSessionCache = { user: null, verifiedAt: Date.now() };
      setUser(null);
      addToast('Đã đăng xuất', 'Phiên đăng nhập đã kết thúc.', 'info');
    } catch (error) { addToast('Chưa thể đăng xuất', errorMessage(error)); }
    finally { authLock.current = false; }
  };
  return (
    <AppContext.Provider
      value={{
        user,
        isLoggedIn: !!user,
        login,
        register,
        authLoading,
        logout,
        isAuthModalOpen,
        setIsAuthModalOpen,
        authModalMode,
        setAuthModalMode,
        toasts,
        addToast,
        removeToast,
      }}
    >
      <InquiryProvider>{children}</InquiryProvider>
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
