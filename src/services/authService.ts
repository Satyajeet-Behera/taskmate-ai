import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { Session, User } from '@supabase/supabase-js';

export interface AuthResponse {
  user: User | null;
  session: Session | null;
  error: string | null;
}

export const authService = {
  isConfigured: () => isSupabaseConfigured,

  async getSession(): Promise<{ session: Session | null; error: string | null }> {
    if (!supabase) return { session: null, error: null };
    const { data, error } = await supabase.auth.getSession();
    return { session: data.session, error: error?.message ?? null };
  },

  async signUp(email: string, password: string, displayName: string): Promise<AuthResponse> {
    if (!supabase) {
      return { user: null, session: null, error: 'Supabase is not configured.' };
    }
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { display_name: displayName.trim() || 'Student' },
      },
    });
    return {
      user: data.user,
      session: data.session,
      error: error?.message ?? null,
    };
  },

  async signIn(email: string, password: string): Promise<AuthResponse> {
    if (!supabase) {
      return { user: null, session: null, error: 'Supabase is not configured.' };
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    return {
      user: data.user,
      session: data.session,
      error: error?.message ?? null,
    };
  },

  async resetPassword(email: string): Promise<{ error: string | null }> {
    if (!supabase) return { error: 'Supabase is not configured.' };
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin,
    });
    return { error: error?.message ?? null };
  },

  async signOut(): Promise<{ error: string | null }> {
    if (!supabase) return { error: null };
    const { error } = await supabase.auth.signOut();
    return { error: error?.message ?? null };
  },

  onAuthStateChange(callback: (session: Session | null) => void) {
    if (!supabase) return { unsubscribe: () => {} };
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      callback(session);
    });
    return { unsubscribe: () => data.subscription.unsubscribe() };
  },
};
