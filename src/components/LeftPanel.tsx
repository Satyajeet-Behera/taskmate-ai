import React from 'react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import type { TabType } from '../types';
import {
  LayoutDashboard,
  CheckSquare,
  FolderKanban,
  Settings,
  Flame,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  LogOut,
  LogIn,
} from 'lucide-react';

interface LeftPanelProps {
  onMobileChatOpen?: () => void;
  mobileChatBadge?: number;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
}

export const LeftPanel: React.FC<LeftPanelProps> = ({
  onMobileChatOpen,
  mobileChatBadge = 0,
  isCollapsed = false,
  onToggleCollapse,
  onNavigate,
}) => {
  const { activeTab, setActiveTab, theme, setTheme, stats, profile } = useApp();
  const { user, isConfigured, exitGuestMode, signOut } = useAuth();

  const navItems: { id: TabType; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'tasks', label: 'My Tasks', icon: CheckSquare },
    { id: 'projects-goals', label: 'Projects & Goals', icon: FolderKanban },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const getInitials = (name: string) => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'S';
    return parts
      .map(n => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };

  const handleNavClick = (tab: TabType) => {
    setActiveTab(tab);
    onNavigate?.();
  };

  return (
    <aside
      className={`h-full glass-panel flex flex-col border-r border-neutral-200/40 dark:border-white/5 transition-all duration-300 relative z-20 ${
        isCollapsed ? 'w-20' : 'w-68 lg:w-72'
      }`}
      aria-label="Primary Sidebar Navigation"
    >
      {/* Brand Header */}
      <div
        className={`p-4 flex items-center border-b border-neutral-200/35 dark:border-white/5 h-16 ${
          isCollapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-brand-600 to-indigo-500 flex items-center justify-center text-white shadow-sm flex-shrink-0">
            <span className="font-extrabold text-lg tracking-tighter">T</span>
          </div>
          {!isCollapsed && (
            <div>
              <h1 className="text-base font-bold tracking-tight text-neutral-900 dark:text-neutral-50 m-0 leading-none">
                TaskMate<span className="text-brand-500 dark:text-brand-400">AI</span>
              </h1>
              <span className="text-[10px] text-neutral-400 font-semibold tracking-wider uppercase">
                Student Workspace
              </span>
            </div>
          )}
        </div>

        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:flex absolute top-12 -right-3.5 h-7 w-7 rounded-full bg-white dark:bg-dark-800 border border-neutral-200 dark:border-neutral-700 items-center justify-center text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-100 shadow-sm transition-colors z-50 cursor-pointer"
            aria-label={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      {/* Primary Navigation */}
      <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto">
        {navItems.map(item => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          if (isCollapsed) {
            return (
              <div key={item.id} className="relative group flex justify-center">
                <button
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`p-3 rounded-xl transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-brand-500/12 text-brand-600 dark:text-brand-400 border border-brand-500/20'
                      : 'text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100/70 dark:hover:bg-dark-850/60 hover:text-neutral-900 dark:hover:text-neutral-50'
                  }`}
                  aria-label={item.label}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <Icon className="h-5 w-5" />
                </button>
                <div className="absolute left-full ml-3 px-2.5 py-1.5 rounded-lg bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 text-xs font-bold shadow-md opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 whitespace-nowrap">
                  {item.label}
                </div>
              </div>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                isActive
                  ? 'bg-brand-500/10 text-brand-600 dark:text-brand-400 border-l-4 border-brand-500'
                  : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100/70 dark:hover:bg-dark-850/60 hover:text-neutral-900 dark:hover:text-neutral-50'
              }`}
            >
              <Icon className="h-4 w-4 flex-shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}

        {onMobileChatOpen && !isCollapsed && (
          <button
            type="button"
            onClick={onMobileChatOpen}
            className="lg:hidden w-full flex items-center justify-between px-4 py-2.5 rounded-xl text-sm font-semibold text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100/70 dark:hover:bg-dark-850/60 cursor-pointer"
          >
            <span>Task Assistant</span>
            {mobileChatBadge > 0 && (
              <span className="bg-brand-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                {mobileChatBadge}
              </span>
            )}
          </button>
        )}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-neutral-200/35 dark:border-white/5 space-y-3">
        {/* Streak Indicator */}
        <div
          className={`rounded-2xl flex items-center bg-amber-500/5 border border-amber-500/20 ${
            isCollapsed ? 'p-2 justify-center' : 'p-3 justify-between'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500 flex-shrink-0">
              <Flame className="h-4 w-4" />
            </div>
            {!isCollapsed && (
              <div>
                <p className="text-[10px] font-semibold text-neutral-400 uppercase tracking-wide">Streak</p>
                <p className="text-xs font-bold text-neutral-800 dark:text-neutral-100">
                  {stats.currentStreak} {stats.currentStreak === 1 ? 'day' : 'days'}
                </p>
              </div>
            )}
          </div>
          {!isCollapsed && (
            <span className="text-[10px] font-semibold text-neutral-400">Best: {stats.longestStreak}d</span>
          )}
        </div>

        {/* User Profile */}
        <button
          type="button"
          onClick={() => handleNavClick('settings')}
          className={`w-full flex items-center gap-3 rounded-2xl hover:bg-neutral-100/60 dark:hover:bg-dark-850/50 text-left transition-colors cursor-pointer ${
            isCollapsed ? 'p-1.5 justify-center' : 'p-2'
          }`}
          title="Open Settings"
        >
          <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-brand-500 to-indigo-500 flex items-center justify-center text-white font-bold text-xs flex-shrink-0">
            {getInitials(profile.name)}
          </div>
          {!isCollapsed && (
            <div className="overflow-hidden flex-1">
              <p className="text-xs font-bold text-neutral-800 dark:text-neutral-100 truncate">
                {profile.name}
              </p>
              <span className="text-[10px] text-neutral-400 font-medium truncate block">
                {user ? user.email : `Target: ${stats.tasksCompletedToday}/${profile.dailyTarget}`}
              </span>
            </div>
          )}
        </button>

        {/* Theme & Auth Actions */}
        <div className={`flex items-center ${isCollapsed ? 'flex-col gap-2' : 'justify-between'} pt-1`}>
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 transition-colors cursor-pointer p-1.5 rounded-lg"
            aria-label="Toggle color theme"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-4 w-4 text-amber-400" />
                {!isCollapsed && <span>Light</span>}
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-brand-500" />
                {!isCollapsed && <span>Dark</span>}
              </>
            )}
          </button>

          {user ? (
            <button
              type="button"
              onClick={signOut}
              className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-500 hover:text-red-500 transition-colors cursor-pointer p-1.5 rounded-lg"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
              {!isCollapsed && <span>Sign Out</span>}
            </button>
          ) : isConfigured ? (
            <button
              type="button"
              onClick={exitGuestMode}
              className="flex items-center gap-1.5 text-[11px] font-bold text-brand-600 dark:text-brand-400 hover:underline cursor-pointer p-1.5 rounded-lg"
              aria-label="Sign in"
            >
              <LogIn className="h-4 w-4" />
              {!isCollapsed && <span>Sign In</span>}
            </button>
          ) : null}
        </div>
      </div>
    </aside>
  );
};
