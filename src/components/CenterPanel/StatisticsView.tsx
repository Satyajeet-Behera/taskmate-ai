import React from 'react';
import { useApp } from '../../context/AppContext';
import { Flame, CheckCircle, BarChart3, Star, Sparkles, TrendingUp, Trophy } from 'lucide-react';

export const StatisticsView: React.FC = () => {
  const { stats, achievements } = useApp();

  const unlockedCount = achievements.filter(a => a.unlockedAt).length;

  // Focus Score calculation
  const focusScore = Math.min(100, Math.round(stats.completionRate * 0.7 + stats.currentStreak * 10));

  // Circular gauge config
  const radius = 54;
  const strokeWidth = 8;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (focusScore / 100) * circumference;

  const statCards = [
    { 
      label: 'Completion Rate', 
      value: `${stats.completionRate}%`, 
      desc: 'Overall completed tasks ratio', 
      icon: TrendingUp,
      color: 'text-brand-500 bg-brand-500/10'
    },
    { 
      label: 'Completed Tasks', 
      value: stats.completedTasks, 
      desc: `Out of ${stats.totalTasks} total goals`, 
      icon: CheckCircle,
      color: 'text-emerald-500 bg-emerald-500/10'
    },
    { 
      label: 'Active Streak', 
      value: `${stats.currentStreak} days`, 
      desc: 'Consecutive productive days', 
      icon: Flame,
      color: 'text-amber-500 bg-amber-500/10'
    },
    { 
      label: 'Longest Streak', 
      value: `${stats.longestStreak} days`, 
      desc: 'Personal best streak record', 
      icon: Star,
      color: 'text-indigo-500 bg-indigo-500/10'
    }
  ];

  const formatUnlockTime = (isoString?: string) => {
    if (!isoString) return '';
    try {
      return new Date(isoString).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return '';
    }
  };

  return (
    <div className="space-y-6 overflow-y-auto h-full pr-1 pb-10">
      {/* Header */}
      <div>
        <h2 className="text-2xl lg:text-3xl font-extrabold font-sans text-neutral-900 dark:text-neutral-50 tracking-tight">
          Performance Analytics
        </h2>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
          Detailed metrics breakdown of your task completion rates, streaks, and milestones.
        </p>
      </div>

      {/* Grid: Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card, i) => {
          const Icon = card.icon;
          return (
            <div key={i} className="glass-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between border border-neutral-200/35 dark:border-white/5 bg-gradient-to-br from-white/70 to-transparent dark:from-dark-850/20">
              <div className="flex items-center justify-between">
                <span className="text-[10px] sm:text-xs font-bold text-neutral-400 uppercase tracking-wide">{card.label}</span>
                <div className={`h-8 w-8 rounded-xl flex items-center justify-center flex-shrink-0 ${card.color}`}>
                  <Icon className="h-4.5 w-4.5" />
                </div>
              </div>
              <div className="mt-4">
                <h3 className="text-xl sm:text-2xl font-extrabold text-neutral-850 dark:text-neutral-50 font-sans tracking-tight leading-none">
                  {card.value}
                </h3>
                <p className="text-[9px] sm:text-[10px] text-neutral-400 dark:text-neutral-500 font-semibold mt-1">
                  {card.desc}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Grid: Productivity Score & Achievements Tracker */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Productivity Score Circular Card */}
        <div className="glass-card rounded-3xl p-6 md:col-span-1 flex flex-col justify-between items-center text-center border border-neutral-200/35 dark:border-white/5 bg-gradient-to-b from-brand-500/5 to-transparent">
          <div className="w-full flex items-center justify-between">
            <h3 className="text-sm font-bold text-neutral-800 dark:text-neutral-200 flex items-center gap-2">
              <BarChart3 className="h-4.5 w-4.5 text-brand-500" /> Focus Score
            </h3>
            <span className="text-[10px] text-neutral-400 font-bold uppercase tracking-wider">Metrics</span>
          </div>

          {/* Score Gauge Circle */}
          <div className="relative flex items-center justify-center my-6">
            <svg className="w-32 h-32 transform -rotate-90">
              <defs>
                <filter id="gauge-glow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="2" result="blur" />
                  <feComposite in="SourceGraphic" in2="blur" operator="over" />
                </filter>
              </defs>
              <circle
                cx="64"
                cy="64"
                r={radius}
                className="stroke-neutral-200 dark:stroke-dark-800 fill-none"
                strokeWidth={strokeWidth}
              />
              <circle
                cx="64"
                cy="64"
                r={radius}
                className="stroke-brand-500 fill-none transition-all duration-1000 ease-out"
                strokeWidth={strokeWidth}
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                filter={focusScore > 0 ? "url(#gauge-glow)" : undefined}
              />
            </svg>
            <div className="absolute flex flex-col items-center justify-center">
              <span className="text-3xl font-extrabold font-sans text-brand-600 dark:text-brand-400">
                {focusScore}
              </span>
              <span className="text-[9px] text-neutral-450 dark:text-neutral-500 font-bold uppercase tracking-wider mt-0.5">
                Rating
              </span>
            </div>
          </div>

          <p className="text-xs text-neutral-400 font-medium leading-relaxed max-w-[200px]">
            Based on your task completion rate and streak longevity. Aim for 85+!
          </p>
        </div>

        {/* Detailed Achievements List */}
        <div className="glass-card rounded-3xl p-6 md:col-span-2 flex flex-col justify-between border border-neutral-200/35 dark:border-white/5">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-neutral-800 dark:text-neutral-200 flex items-center gap-2">
                <Trophy className="h-4.5 w-4.5 text-amber-500" /> Milestone Badges
              </h3>
              <span className="text-[10px] text-amber-600 dark:text-amber-500 bg-amber-500/10 px-3 py-1 rounded-full font-bold uppercase tracking-wide">
                {unlockedCount} / {achievements.length} Unlocked
              </span>
            </div>
            <p className="text-xs text-neutral-400 mt-1 font-medium">Achievements and milestone checklist details</p>
          </div>

          <div className="space-y-3 mt-6">
            {achievements.map((ach) => {
              const isUnlocked = !!ach.unlockedAt;
              return (
                <div 
                  key={ach.id} 
                  className={`flex items-center justify-between p-3.5 rounded-2xl border transition-all duration-300 ${
                    isUnlocked 
                      ? 'bg-amber-500/5 border-amber-500/20 dark:border-amber-500/10 shadow-sm' 
                      : 'bg-neutral-100/15 dark:bg-dark-900/10 border-neutral-200/20 dark:border-white/5 opacity-55'
                  }`}
                >
                  <div className="flex items-center gap-3 overflow-hidden mr-2">
                    <div className={`text-xl h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                      isUnlocked ? 'bg-amber-500/10' : 'bg-neutral-100 dark:bg-dark-800'
                    }`}>
                      {ach.icon}
                    </div>
                    <div className="overflow-hidden">
                      <p className={`text-xs font-bold truncate ${isUnlocked ? 'text-neutral-800 dark:text-neutral-100' : 'text-neutral-450'}`}>
                        {ach.name}
                      </p>
                      <p className="text-[10px] text-neutral-400 dark:text-neutral-500 truncate" title={ach.description}>
                        {ach.description}
                      </p>
                    </div>
                  </div>

                  <div className="text-right flex-shrink-0 ml-2">
                    {isUnlocked ? (
                      <span className="text-[9px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 dark:bg-emerald-500/20 px-2.5 py-1 rounded-full flex items-center gap-1 uppercase tracking-wide">
                        <Sparkles className="h-3 w-3" /> Unlocked {formatUnlockTime(ach.unlockedAt)}
                      </span>
                    ) : (
                      <span className="text-[9px] font-bold text-neutral-400 bg-neutral-100 dark:bg-dark-800 px-2.5 py-1 rounded-full uppercase tracking-wide">
                        Locked
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
