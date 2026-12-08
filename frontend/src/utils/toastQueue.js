export const MAX_VISIBLE_TOASTS = 4;
export const DEFAULT_TOAST_DURATION_MS = 4500;

/**
 * Create a normalized toast item with deterministic structure.
 */
export function createToastItem({ id, message, variant = 'info', durationMs = DEFAULT_TOAST_DURATION_MS }) {
  return {
    id: id || `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    message: String(message || ''),
    variant: ['success', 'error', 'warning', 'info'].includes(variant) ? variant : 'info',
    durationMs: Number.isFinite(Number(durationMs)) && Number(durationMs) > 0
      ? Number(durationMs)
      : DEFAULT_TOAST_DURATION_MS
  };
}

/**
 * Pure reducer for managing the active toast notification queue.
 */
export function toastQueueReducer(state, action) {
  switch (action.type) {
    case 'ADD': {
      const next = [...state, action.payload];
      return next.length > MAX_VISIBLE_TOASTS
        ? next.slice(next.length - MAX_VISIBLE_TOASTS)
        : next;
    }
    case 'DISMISS':
      return state.filter((item) => item.id !== action.id);
    case 'CLEAR':
      return [];
    default:
      return state;
  }
}
