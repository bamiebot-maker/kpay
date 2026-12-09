/**
 * Helpers to harden xBull wallet signing across extension response formats
 * and normalize user-rejected / mobile-fallback error messages.
 */
export const XBULL_INSTALL_URL = 'https://xbull.app/installation/';

export function extractSignedXdr(response) {
  if (typeof response === 'string' && response.trim().length > 0) {
    return response.trim();
  }
  if (response && typeof response === 'object') {
    const candidate = response.signedXdr || response.xdr || response.signedTxXdr;
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }
  return null;
}

export function normalizeXBullError(error) {
  const raw = String(error?.message || error?.error || error || '');
  const lower = raw.toLowerCase();
  if (lower.includes('reject') || lower.includes('cancel') || lower.includes('denied') || lower.includes('closed')) {
    return 'xBull signature request was rejected or cancelled by the user.';
  }
  if (lower.includes('not installed') || lower.includes('not detected') || lower.includes('undefined')) {
    return 'xBull extension is unavailable on this browser. Install xBull or switch to Albedo for mobile browsers.';
  }
  return raw || 'xBull signing failed. Please try again.';
}
