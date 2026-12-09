/**
 * Classifies Albedo authentication errors (popup blocked, timeout, user closed window)
 * so WalletModal can display actionable retry guidance and reset loading states cleanly.
 */
export const ALBEDO_TIMEOUT_MS = 45000;

export function classifyAlbedoError(error) {
  const raw = String(error?.message || error?.code || error || '').toLowerCase();
  if (raw.includes('popup') || raw.includes('blocked') || raw.includes('window.open')) {
    return {
      code: 'POPUP_BLOCKED',
      isPopupBlocked: true,
      message: 'Your browser blocked the Albedo popup window. Allow popups for this site and click Retry.',
    };
  }
  if (raw.includes('timeout') || raw.includes('timed out')) {
    return {
      code: 'ALBEDO_TIMEOUT',
      isPopupBlocked: true,
      message: 'Albedo authorization timed out. If the popup was blocked or closed, allow popups and retry.',
    };
  }
  if (raw.includes('cancel') || raw.includes('closed') || raw.includes('reject')) {
    return {
      code: 'USER_CANCELLED',
      isPopupBlocked: false,
      message: 'Albedo sign-in window was closed before completion. You can try again anytime.',
    };
  }
  return {
    code: 'ALBEDO_ERROR',
    isPopupBlocked: false,
    message: error?.message || 'Albedo authentication cancelled or failed.',
  };
}

export function withAlbedoTimeout(promise, timeoutMs = ALBEDO_TIMEOUT_MS) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('Albedo authorization timed out'));
    }, timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}
