/**
 * Guards against accidental Stellar Mainnet/Public signatures while KPay runs in Testnet mode.
 */
export const TESTNET_PASSPHRASE = 'Test SDF Network ; September 2015';
export const PUBLIC_PASSPHRASE = 'Public Global Stellar Network ; September 2015';

export function checkNetworkMismatch(walletPassphrase, expectedPassphrase = TESTNET_PASSPHRASE) {
  if (!walletPassphrase) {
    return { mismatch: false, walletNetwork: 'UNKNOWN', message: null };
  }
  const mismatch = walletPassphrase !== expectedPassphrase;
  const walletNetwork =
    walletPassphrase === PUBLIC_PASSPHRASE
      ? 'PUBLIC (Mainnet)'
      : walletPassphrase === TESTNET_PASSPHRASE
        ? 'TESTNET'
        : walletPassphrase;

  if (!mismatch) {
    return { mismatch: false, walletNetwork, message: null };
  }

  return {
    mismatch: true,
    walletNetwork,
    message: `Freighter is connected to ${walletNetwork}, but KPay is running on Stellar Testnet. Switch Freighter to Testnet before signing.`,
  };
}
