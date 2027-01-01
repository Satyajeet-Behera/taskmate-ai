import { supabase } from '../lib/supabase';
import type { ThemeMode, UserProfile } from '../types';

const LOCAL_PROFILE_KEY = 'taskmate_profile';

export const DEFAULT_PROFILE: UserProfile = {
  name: 'Student',
  dailyTarget: 5,
  firstDayOfWeek: 'monday',
  timeFormat: '12h',
  defaultTaskView: 'list',
};

const readLocalProfile = (): UserProfile => {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PROFILE;
  }
};

export const profileService = {
  async get(userId?: string, email?: string): Promise<{ profile: UserProfile; theme?: ThemeMode }> {
    if (supabase && userId) {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();
      if (!error && data) {
        return {
          profile: {
            id: data.id,
            name: data.display_name || 'Student',
            email,
            dailyTarget: data.daily_target ?? 5,
            firstDayOfWeek: data.first_day_of_week ?? 'monday',
            timeFormat: data.time_format ?? '12h',
            defaultTaskView: data.default_task_view ?? 'list',
          },
          theme: data.theme === 'light' ? 'light' : 'dark',
        };
      }
    }
    return { profile: readLocalProfile() };
  },

  async save(profile: UserProfile, theme: ThemeMode, userId?: string): Promise<UserProfile> {
    localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
    if (supabase && userId) {
      const { error } = await supabase
        .from('profiles')
        .upsert({
          id: userId,
          display_name: profile.name.trim() || 'Student',
          daily_target: profile.dailyTarget,
          first_day_of_week: profile.firstDayOfWeek,
          time_format: profile.timeFormat,
          default_task_view: profile.defaultTaskView,
          theme,
        });
      if (error) throw new Error(error.message);
    }
    return profile;
  },
};
