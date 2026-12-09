/**
 * Rabet browser extension wallet adapter for KPay (Stellar Testnet / Mainnet).
 */
export function isRabetAvailable(win = typeof window !== 'undefined' ? window : undefined) {
  return Boolean(win && win.rabet && typeof win.rabet.connect === 'function');
}

export function normalizeRabetError(error) {
  const msg = String(error?.error || error?.message || error || '');
  const lower = msg.toLowerCase();
  if (lower.includes('reject') || lower.includes('cancel') || lower.includes('closed') || lower.includes('user')) {
    return 'Rabet popup was cancelled by the user.';
  }
  return msg || 'Failed to communicate with Rabet wallet.';
}

export async function connectRabetWallet(win = typeof window !== 'undefined' ? window : undefined) {
  if (!isRabetAvailable(win)) {
    return {
      success: false,
      error: 'Rabet wallet extension not detected. Install Rabet from rabet.io or select another wallet.',
    };
  }
  try {
    const res = await win.rabet.connect();
    const publicKey = res?.publicKey || (typeof res === 'string' ? res : null);
    if (!publicKey || !/^G[A-Z2-7]{55}$/.test(publicKey)) {
      return { success: false, error: 'No valid Stellar public key returned from Rabet.' };
    }
    return { success: true, publicKey };
  } catch (error) {
    return { success: false, error: normalizeRabetError(error) };
  }
}

export async function signWithRabetWallet(
  xdr,
  network = 'testnet',
  win = typeof window !== 'undefined' ? window : undefined
) {
  if (!isRabetAvailable(win) || typeof win.rabet.sign !== 'function') {
    throw new Error('Rabet wallet extension is not available for signing.');
  }
  try {
    const res = await win.rabet.sign(xdr, network.toLowerCase());
    const signedXdr = res?.xdr || (typeof res === 'string' ? res : null);
    if (!signedXdr) {
      throw new Error('Rabet did not return a signed XDR transaction.');
    }
    return signedXdr;
  } catch (error) {
    throw new Error(normalizeRabetError(error));
  }
}
