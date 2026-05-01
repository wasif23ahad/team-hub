/**
 * Merge Tailwind class names (lightweight cn without clsx)
 */
export function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}

/**
 * Format a date to a human-readable string
 */
export function formatDate(date, opts = {}) {
  if (!date) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day:   'numeric',
    year:  'numeric',
    ...opts,
  }).format(new Date(date));
}

/**
 * Relative time (e.g. "2 hours ago")
 */
export function timeAgo(date) {
  const seconds = Math.floor((Date.now() - new Date(date)) / 1000);
  if (seconds < 60)   return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400)return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

/**
 * Generate an avatar URL from initials (fallback when no Cloudinary avatar)
 */
export function avatarUrl(name, url) {
  if (url) return url;
  const initials = name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '?';
  return `https://api.dicebear.com/8.x/initials/svg?seed=${encodeURIComponent(initials)}`;
}

/**
 * Map priority → Tailwind color classes
 */
export const priorityColors = {
  LOW:      'text-gray-500 bg-gray-100 dark:bg-gray-800',
  MEDIUM:   'text-blue-600 bg-blue-50  dark:bg-blue-900/30',
  HIGH:     'text-amber-600 bg-amber-50 dark:bg-amber-900/30',
  CRITICAL: 'text-red-600  bg-red-50   dark:bg-red-900/30',
};

/**
 * Map goal/item status → Tailwind color classes
 */
export const statusColors = {
  NOT_STARTED: 'text-gray-500  bg-gray-100   dark:bg-gray-800',
  IN_PROGRESS: 'text-blue-600  bg-blue-50    dark:bg-blue-900/30',
  DONE:        'text-green-600 bg-green-50   dark:bg-green-900/30',
  BLOCKED:     'text-red-600   bg-red-50     dark:bg-red-900/30',
  TODO:        'text-gray-500  bg-gray-100   dark:bg-gray-800',
  IN_REVIEW:   'text-purple-600 bg-purple-50 dark:bg-purple-900/30',
};

/**
 * Truncate a string
 */
export function truncate(str, n = 80) {
  return str?.length > n ? str.slice(0, n) + '…' : str;
}

/**
 * Debounce a function
 */
export function debounce(fn, delay = 300) {
  let timeout;
  return (...args) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => fn(...args), delay);
  };
}
