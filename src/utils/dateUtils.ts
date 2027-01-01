import type { TimeFormat } from '../types';

/** Return local date string in YYYY-MM-DD format. */
export const getLocalDateString = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/** Format a human-readable date for the dashboard header. */
export const formatDisplayDate = (date: Date = new Date()): string => {
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
};

/** Format a YYYY-MM-DD string into a concise label like "Jan 5" or "Today". */
export const formatDueDateLabel = (dueDate?: string | null): string => {
  if (!dueDate) return '';
  const today = getLocalDateString();
  const tomorrow = getLocalDateString(new Date(Date.now() + 86400000));
  if (dueDate === today) return 'Today';
  if (dueDate === tomorrow) return 'Tomorrow';

  const parsed = new Date(`${dueDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dueDate;
  return parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

/** Format HH:mm time string respecting user 12h/24h preference. */
export const formatTimePreference = (time24?: string | null, format: TimeFormat = '12h'): string => {
  if (!time24) return '';
  const [hStr, mStr] = time24.split(':');
  const hours = Number(hStr);
  const mins = Number(mStr);
  if (Number.isNaN(hours) || Number.isNaN(mins)) return time24;

  if (format === '24h') {
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  }
  const period = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 || 12;
  return `${h12}:${String(mins).padStart(2, '0')} ${period}`;
};

/** Format an ISO timestamp into short time + date. */
export const formatDateTimeShort = (isoString?: string, timeFormat: TimeFormat = '12h'): string => {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const time = date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: timeFormat === '12h',
  });
  const day = date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  return `${time} · ${day}`;
};

/** Format minutes into readable duration like "45m" or "1h 30m". */
export const formatDuration = (minutes?: number | null): string => {
  if (!minutes || minutes <= 0) return '';
  if (minutes < 60) return `${minutes}m`;
  const hrs = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
};

/** Return time-of-day greeting prefix. */
export const getTimeOfDayGreeting = (date: Date = new Date()): string => {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  return 'Good evening';
};
