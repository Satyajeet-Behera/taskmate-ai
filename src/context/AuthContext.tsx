/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { authService } from '../services/authService';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isConfigured: boolean;
  isGuestMode: boolean;
  enterGuestMode: () => void;
  exitGuestMode: () => void;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string, displayName: string) => Promise<{ error: string | null; needsConfirmation: boolean }>;
  resetPassword: (email: string) => Promise<string | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const GUEST_MODE_KEY = 'taskmate_guest_mode';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isConfigured = authService.isConfigured();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState<boolean>(isConfigured);
  const [isGuestMode, setIsGuestMode] = useState<boolean>(() => {
    if (!isConfigured) return true;
    return localStorage.getItem(GUEST_MODE_KEY) === 'true';
  });

  useEffect(() => {
    if (!isConfigured) {
      return;
    }

    let mounted = true;
    authService.getSession().then(({ session: initialSession }) => {
      if (!mounted) return;
      setSession(initialSession);
      if (initialSession) {
        setIsGuestMode(false);
        localStorage.removeItem(GUEST_MODE_KEY);
      }
      setLoading(false);
    });

    const { unsubscribe } = authService.onAuthStateChange((nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (nextSession) {
        setIsGuestMode(false);
        localStorage.removeItem(GUEST_MODE_KEY);
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [isConfigured]);

  const enterGuestMode = () => {
    localStorage.setItem(GUEST_MODE_KEY, 'true');
    setIsGuestMode(true);
  };

  const exitGuestMode = () => {
    localStorage.removeItem(GUEST_MODE_KEY);
    setIsGuestMode(false);
  };

  const signIn = async (email: string, password: string): Promise<string | null> => {
    const res = await authService.signIn(email, password);
    if (res.error) return res.error;
    setSession(res.session);
    return null;
  };

  const signUp = async (
    email: string,
    password: string,
    displayName: string
  ): Promise<{ error: string | null; needsConfirmation: boolean }> => {
    const res = await authService.signUp(email, password, displayName);
    if (res.error) return { error: res.error, needsConfirmation: false };
    if (res.session) {
      setSession(res.session);
      return { error: null, needsConfirmation: false };
    }
    return { error: null, needsConfirmation: true };
  };

  const resetPassword = async (email: string): Promise<string | null> => {
    const res = await authService.resetPassword(email);
    return res.error;
  };

  const signOut = async () => {
    await authService.signOut();
    setSession(null);
    localStorage.removeItem(GUEST_MODE_KEY);
    setIsGuestMode(!isConfigured);
  };

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        session,
        loading,
        isConfigured,
        isGuestMode,
        enterGuestMode,
        exitGuestMode,
        signIn,
        signUp,
        resetPassword,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};
