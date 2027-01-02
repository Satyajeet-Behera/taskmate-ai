import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import type { CopilotPreferences, FirstDayOfWeek, SchedulingStyle, TaskViewMode, TimeFormat, UserProfile } from '../../types';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import {
  User,
  Target,
  Sun,
  Moon,
  Trash2,
  RefreshCw,
  LogOut,
  LogIn,
  CheckCircle2,
  Sliders,
  Shield,
  Download,
} from 'lucide-react';

const ProfilePreferencesForm: React.FC<{
  profile: UserProfile;
  onSave: (updates: Partial<UserProfile>) => Promise<void>;
}> = ({ profile, onSave }) => {
  const [name, setName] = useState(profile.name);
  const [dailyTarget, setDailyTarget] = useState(profile.dailyTarget);
  const [firstDayOfWeek, setFirstDayOfWeek] = useState<FirstDayOfWeek>(profile.firstDayOfWeek);
  const [timeFormat, setTimeFormat] = useState<TimeFormat>(profile.timeFormat);
  const [defaultTaskView, setDefaultTaskView] = useState<TaskViewMode>(profile.defaultTaskView);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        dailyTarget: Math.min(50, Math.max(1, Number(dailyTarget) || 5)),
        firstDayOfWeek,
        timeFormat,
        defaultTaskView,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Profile */}
      <div className="glass-card rounded-3xl p-6 space-y-4">
        <h3 className="text-sm font-bold text-neutral-800 dark:text-neutral-100 flex items-center gap-2">
          <User className="h-4 w-4 text-brand-500" /> Profile
        </h3>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-neutral-500 dark:text-neutral-400">
            Display Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full glass-input text-sm"
            required
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
            <Target className="h-3.5 w-3.5 text-brand-500" /> Daily Task Target
          </label>
          <input
            type="number"
            min={1}
            max={50}
            value={dailyTarget}
            onChange={(e) => setDailyTarget(Number(e.target.value))}
            className="w-full glass-input text-sm"
            required
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Profile & Preferences'}
        </button>
      </div>

      {/* Preferences */}
      <div className="glass-card rounded-3xl p-6 space-y-4">
        <h3 className="text-sm font-bold text-neutral-800 dark:text-neutral-100 flex items-center gap-2">
          <Sliders className="h-4 w-4 text-brand-500" /> Preferences
        </h3>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-neutral-500 dark:text-neutral-400">
            First Day of the Week
          </label>
          <select
            value={firstDayOfWeek}
            onChange={(e) => setFirstDayOfWeek(e.target.value as FirstDayOfWeek)}
            className="w-full glass-input text-sm"
          >
            <option value="monday">Monday</option>
            <option value="sunday">Sunday</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-neutral-500 dark:text-neutral-400">
            Time Format
          </label>
          <select
            value={timeFormat}
            onChange={(e) => setTimeFormat(e.target.value as TimeFormat)}
            className="w-full glass-input text-sm"
          >
            <option value="12h">12-hour (AM/PM)</option>
            <option value="24h">24-hour</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-neutral-500 dark:text-neutral-400">
            Default Task View
          </label>
          <select
            value={defaultTaskView}
            onChange={(e) => setDefaultTaskView(e.target.value as TaskViewMode)}
            className="w-full glass-input text-sm"
          >
            <option value="list">List View</option>
            <option value="kanban">Kanban Board</option>
          </select>
        </div>
      </div>
    </form>
  );
};

const CopilotPreferencesCard: React.FC<{
  prefs: CopilotPreferences;
  onSave: (updates: Partial<CopilotPreferences>) => Promise<void>;
}> = ({ prefs, onSave }) => {
  const [studyMin, setStudyMin] = useState(prefs.preferredStudyDuration);
  const [breakMin, setBreakMin] = useState(prefs.preferredBreakDuration);
  const [style, setStyle] = useState<SchedulingStyle>(prefs.preferredSchedulingStyle);
  const [notes, setNotes] = useState(prefs.studyPreferencesNotes);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        preferredStudyDuration: Math.min(240, Math.max(15, Number(studyMin) || 50)),
        preferredBreakDuration: Math.min(60, Math.max(5, Number(breakMin) || 10)),
        preferredSchedulingStyle: style,
        studyPreferencesNotes: notes.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="glass-card rounded-3xl p-6 space-y-4">
      <h3 className="text-sm font-bold text-neutral-800 dark:text-neutral-100 flex items-center gap-2">
        <Sliders className="h-4 w-4 text-brand-500" /> Study &amp; Copilot Scheduling Preferences
      </h3>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1">
          <label className="text-xs font-bold text-neutral-500 dark:text-neutral-400">
            Session Duration (min)
          </label>
          <input
            type="number"
            min={15}
            max={240}
            value={studyMin}
            onChange={(e) => setStudyMin(Number(e.target.value))}
            className="w-full glass-input text-sm"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-bold text-neutral-500 dark:text-neutral-400">
            Break Duration (min)
          </label>
          <input
            type="number"
            min={5}
            max={60}
            value={breakMin}
            onChange={(e) => setBreakMin(Number(e.target.value))}
            className="w-full glass-input text-sm"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-bold text-neutral-500 dark:text-neutral-400">
            Scheduling Style
          </label>
          <select
            value={style}
            onChange={(e) => setStyle(e.target.value as SchedulingStyle)}
            className="w-full glass-input text-sm"
          >
            <option value="focused">Focused (Long Blocks)</option>
            <option value="balanced">Balanced</option>
            <option value="flexible">Flexible</option>
          </select>
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-xs font-bold text-neutral-500 dark:text-neutral-400">
          Personal Study Notes (Timezone: {prefs.timezone})
        </label>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g. Prefer difficult subjects in the morning and coding in the evening"
          className="w-full glass-input text-sm"
        />
      </div>

      <button
        type="submit"
        disabled={saving}
        className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
      >
        {saving ? 'Saving...' : 'Save Study Preferences'}
      </button>
    </form>
  );
};

export const SettingsView: React.FC = () => {
  const {
    profile,
    updateProfile,
    copilotPreferences,
    updateCopilotPreferences,
    theme,
    setTheme,
    clearChat,
    resetAllData,
    deferredPrompt,
    isInstalled,
  } = useApp();
  const { user, isConfigured, exitGuestMode, signOut } = useAuth();

  const [confirmClearChat, setConfirmClearChat] = useState(false);
  const [confirmResetData, setConfirmResetData] = useState(false);

  const handleInstallApp = () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt().catch(() => {});
  };

  return (
    <div className="space-y-6 overflow-y-auto h-full pr-1 pb-10">
      <div>
        <h2 className="text-2xl lg:text-3xl font-extrabold text-neutral-900 dark:text-neutral-50 tracking-tight">
          Settings
        </h2>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
          Manage your profile, appearance, productivity preferences, and account.
        </p>
      </div>

      <ProfilePreferencesForm
        key={`${profile.name}-${profile.dailyTarget}-${profile.firstDayOfWeek}-${profile.timeFormat}-${profile.defaultTaskView}`}
        profile={profile}
        onSave={updateProfile}
      />

      <CopilotPreferencesCard
        key={`${copilotPreferences.preferredStudyDuration}-${copilotPreferences.preferredBreakDuration}-${copilotPreferences.preferredSchedulingStyle}-${copilotPreferences.studyPreferencesNotes}`}
        prefs={copilotPreferences}
        onSave={updateCopilotPreferences}
      />

      {/* Appearance & Account */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Appearance */}
        <div className="glass-card rounded-3xl p-6 space-y-4">
          <h3 className="text-sm font-bold text-neutral-800 dark:text-neutral-100">Appearance</h3>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`p-3 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                theme === 'light'
                  ? 'border-brand-500 bg-brand-500/10 text-brand-600'
                  : 'border-neutral-200/60 dark:border-white/10 text-neutral-500'
              }`}
            >
              <Sun className="h-4 w-4 text-amber-500" /> Light Theme
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`p-3 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                theme === 'dark'
                  ? 'border-brand-500 bg-brand-500/15 text-brand-400'
                  : 'border-neutral-200/60 dark:border-white/10 text-neutral-500'
              }`}
            >
              <Moon className="h-4 w-4 text-indigo-400" /> Dark Theme
            </button>
          </div>

          {deferredPrompt ? (
            <button
              type="button"
              onClick={handleInstallApp}
              className="w-full py-2.5 rounded-xl bg-neutral-100 dark:bg-dark-850 hover:bg-neutral-200 dark:hover:bg-dark-800 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="h-4 w-4 text-brand-500" /> Install TaskMateAI App
            </button>
          ) : isInstalled ? (
            <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
              <CheckCircle2 className="h-4 w-4" /> Installed as standalone PWA
            </div>
          ) : null}
        </div>

        {/* Account & Data */}
        <div className="glass-card rounded-3xl p-6 space-y-4">
          <h3 className="text-sm font-bold text-neutral-800 dark:text-neutral-100 flex items-center gap-2">
            <Shield className="h-4 w-4 text-brand-500" /> Account &amp; Data
          </h3>

          <div className="p-3.5 rounded-2xl bg-neutral-100/60 dark:bg-dark-900/40 border border-neutral-200/40 dark:border-white/5 text-xs space-y-1">
            {user ? (
              <>
                <p className="font-bold text-neutral-800 dark:text-neutral-100">
                  Signed in as {user.email}
                </p>
                <p className="text-neutral-500">Cloud sync active via Supabase with Row Level Security.</p>
              </>
            ) : (
              <>
                <p className="font-bold text-neutral-800 dark:text-neutral-100">Local Offline Workspace</p>
                <p className="text-neutral-500">
                  {isConfigured
                    ? 'Sign in to sync your tasks, projects, and goals across devices.'
                    : 'Running in local storage mode. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env to enable cloud sync.'}
                </p>
              </>
            )}
          </div>

          <div className="flex flex-wrap gap-2.5">
            {user ? (
              <button
                type="button"
                onClick={signOut}
                className="px-4 py-2 rounded-xl bg-neutral-100 dark:bg-dark-850 hover:bg-neutral-200 dark:hover:bg-dark-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign Out
              </button>
            ) : isConfigured ? (
              <button
                type="button"
                onClick={exitGuestMode}
                className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5" /> Sign In / Register
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => setConfirmClearChat(true)}
              className="px-4 py-2 rounded-xl bg-neutral-100 dark:bg-dark-850 hover:bg-red-500/10 text-red-500 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear Chat
            </button>

            <button
              type="button"
              onClick={() => setConfirmResetData(true)}
              className="px-4 py-2 rounded-xl bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Reset Local Data
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmClearChat}
        onClose={() => setConfirmClearChat(false)}
        onConfirm={clearChat}
        title="Clear Assistant Chat"
        message="This will clear your current assistant conversation history and restore the initial greeting."
        confirmLabel="Clear Chat"
        variant="warning"
      />

      <ConfirmDialog
        isOpen={confirmResetData}
        onClose={() => setConfirmResetData(false)}
        onConfirm={resetAllData}
        title="Reset All Local Data"
        message="This will permanently erase all locally stored tasks, projects, goals, and preferences. This cannot be undone."
        confirmLabel="Reset Everything"
      />
    </div>
  );
};
