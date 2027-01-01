import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}) => {
  return (
    <div className="flex flex-col items-center justify-center text-center p-8 rounded-3xl border-2 border-dashed border-neutral-300/50 dark:border-white/10 min-h-[220px]">
      <div className="h-12 w-12 rounded-2xl bg-neutral-100 dark:bg-dark-850 flex items-center justify-center text-neutral-400 dark:text-neutral-500 mb-3">
        <Icon className="h-6 w-6" />
      </div>
      <h4 className="text-sm font-bold text-neutral-800 dark:text-neutral-100">{title}</h4>
      <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 max-w-xs leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold transition-colors cursor-pointer shadow-sm"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};
