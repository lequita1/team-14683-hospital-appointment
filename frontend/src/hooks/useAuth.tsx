'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  resolveSessionHydrationError,
  type AuthSessionError,
} from '@/lib/authSession';
import {
  fetchCurrentUser,
  loginUser,
  logoutUser,
  registerPatient,
} from '@/services/auth.service';
import type { AuthUser, LoginRequest, RegisterRequest } from '@/types/api';

const TOKEN_STORAGE_KEY = 'ha_access_token';
const DEMO_FLAG_KEY = 'ha_demo_patient_session';

const DEMO_PATIENT_USER: AuthUser = {
  id: '678791a2c4b8e10012ab0099',
  patientId: '678791a2c4b8e10012ab0001',
  fullName: 'Jordan Rivera (Demo Patient)',
  email: 'jordan.rivera@example.test',
  role: 'patient',
  isActive: true,
};

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isDemoSession: boolean;
  authError: AuthSessionError | null;
  login: (credentials: LoginRequest) => Promise<AuthUser>;
  register: (payload: RegisterRequest) => Promise<AuthUser>;
  logout: () => Promise<void>;
  retrySessionCheck: () => Promise<void>;
  enterDemoSession: () => AuthUser;
  clearSession: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function readStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
      window.sessionStorage.removeItem(DEMO_FLAG_KEY);
    } else {
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors in restricted browser contexts.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isDemoSession, setIsDemoSession] = useState(false);
  const [authError, setAuthError] = useState<AuthSessionError | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const clearSession = useCallback(() => {
    writeStoredToken(null);
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.removeItem(DEMO_FLAG_KEY);
      } catch {
        // Ignore storage access errors.
      }
    }
    setToken(null);
    setUser(null);
    setIsDemoSession(false);
    setAuthError(null);
  }, []);

  const hydrateSession = useCallback(
    async (isActive?: () => boolean) => {
      const stillActive = () => (isActive ? isActive() : true);
      const savedToken = readStoredToken();

      if (!savedToken) {
        if (typeof window !== 'undefined') {
          try {
            if (window.sessionStorage.getItem(DEMO_FLAG_KEY) === '1') {
              if (stillActive()) {
                setUser(DEMO_PATIENT_USER);
                setIsDemoSession(true);
                setAuthError(null);
              }
            }
          } catch {
            // Ignore storage access errors.
          }
        }
        if (stillActive()) setIsLoading(false);
        return;
      }

      if (stillActive()) {
        setIsLoading(true);
        setAuthError(null);
      }

      try {
        const { user: verifiedUser } = await fetchCurrentUser(savedToken);
        if (!stillActive()) return;
        setToken(savedToken);
        setUser(verifiedUser);
        setIsDemoSession(false);
        setAuthError(null);
      } catch (err) {
        if (!stillActive()) return;
        const outcome = resolveSessionHydrationError(err);
        if (outcome.shouldClearSession) {
          clearSession();
        } else {
          // Preserve token on temporary network errors or request timeouts
          setToken(savedToken);
          setUser(null);
          setIsDemoSession(false);
          setAuthError(outcome.authError);
        }
      } finally {
        if (stillActive()) setIsLoading(false);
      }
    },
    [clearSession]
  );

  useEffect(() => {
    let active = true;
    void hydrateSession(() => active);
    return () => {
      active = false;
    };
  }, [hydrateSession]);

  const retrySessionCheck = useCallback(async () => {
    await hydrateSession();
  }, [hydrateSession]);

  const login = useCallback(async (credentials: LoginRequest): Promise<AuthUser> => {
    const result = await loginUser(credentials);
    writeStoredToken(result.token);
    setToken(result.token);
    setUser(result.user);
    setIsDemoSession(false);
    setAuthError(null);
    return result.user;
  }, []);

  const register = useCallback(async (payload: RegisterRequest): Promise<AuthUser> => {
    const result = await registerPatient(payload);
    writeStoredToken(result.token);
    setToken(result.token);
    setUser(result.user);
    setIsDemoSession(false);
    setAuthError(null);
    return result.user;
  }, []);

  const enterDemoSession = useCallback((): AuthUser => {
    writeStoredToken(null);
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(DEMO_FLAG_KEY, '1');
      } catch {
        // Ignore storage access errors.
      }
    }
    setToken(null);
    setUser(DEMO_PATIENT_USER);
    setIsDemoSession(true);
    setAuthError(null);
    return DEMO_PATIENT_USER;
  }, []);

  const logout = useCallback(async () => {
    const currentToken = token;
    clearSession();
    if (currentToken) {
      try {
        await logoutUser(currentToken);
      } catch {
        // Stateless JWT logout already cleared client session; ignore network failure on sign-out.
      }
    }
  }, [token, clearSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isLoading,
      isAuthenticated: Boolean(user),
      isDemoSession,
      authError,
      login,
      register,
      logout,
      retrySessionCheck,
      enterDemoSession,
      clearSession,
    }),
    [
      user,
      token,
      isLoading,
      isDemoSession,
      authError,
      login,
      register,
      logout,
      retrySessionCheck,
      enterDemoSession,
      clearSession,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return ctx;
}
