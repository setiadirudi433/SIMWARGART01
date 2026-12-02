import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import type { Permissions, Profile } from '../types';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: Profile | null;
  permissions: Permissions;
  loading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  apiFetch: <T = any>(url: string, options?: RequestInit) => Promise<T>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [permissions, setPermissions] = useState<Permissions>({
    canViewEconomic: false,
    canManageUsers: false,
  });
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);

  const fetchMe = useCallback(async (user: User) => {
    const idToken = await user.getIdToken();
    tokenRef.current = idToken;

    const res = await fetch('/api/me', {
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memverifikasi akun pengurus.');
    }
    setProfile(data.profile);
    setPermissions(
      data.permissions || { canViewEconomic: false, canManageUsers: false }
    );
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError(null);
      if (!user) {
        tokenRef.current = null;
        setProfile(null);
        setPermissions({ canViewEconomic: false, canManageUsers: false });
        setLoading(false);
        return;
      }

      try {
        await fetchMe(user);
      } catch (err: any) {
        setAuthError(err.message || 'Gagal memuat profil pengurus.');
        setProfile(null);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [fetchMe]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      await fetchMe(cred.user);
    } catch (err: any) {
      if (err?.code === 'auth/popup-closed-by-user') {
        setAuthError('Jendela login ditutup sebelum selesai.');
      } else {
        setAuthError(err.message || 'Login Google gagal. Silakan coba lagi.');
      }
    } finally {
      setLoading(false);
    }
  }, [fetchMe]);

  const logout = useCallback(async () => {
    tokenRef.current = null;
    await signOut(auth);
    setProfile(null);
    setPermissions({ canViewEconomic: false, canManageUsers: false });
  }, []);

  const refreshProfile = useCallback(async () => {
    if (firebaseUser) {
      await fetchMe(firebaseUser);
    }
  }, [firebaseUser, fetchMe]);

  const apiFetch = useCallback(
    async <T = any>(url: string, options: RequestInit = {}): Promise<T> => {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('Sesi berakhir. Silakan login kembali.');
      }
      const freshToken = await currentUser.getIdToken();
      tokenRef.current = freshToken;

      const headers = new Headers(options.headers || {});
      headers.set('Authorization', `Bearer ${freshToken}`);
      if (options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }

      const response = await fetch(url, {
        ...options,
        headers,
      });

      const contentType = response.headers.get('content-type') || '';
      const payload = contentType.includes('application/json')
        ? await response.json()
        : await response.text();

      if (!response.ok) {
        const message =
          typeof payload === 'object' && payload?.error
            ? payload.error
            : 'Permintaan ke server gagal.';
        throw new Error(message);
      }

      return payload as T;
    },
    []
  );

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        permissions,
        loading,
        authError,
        signInWithGoogle,
        logout,
        refreshProfile,
        apiFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return ctx;
}
