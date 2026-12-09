/**
 * Pure state transition helper for switching wallets without reloading the page
 * or resetting the user's active route path.
 */
export function buildWalletSwitchState(prevState, nextWallet) {
  const addressChanged =
    Boolean(prevState?.user?.address) &&
    Boolean(nextWallet?.address) &&
    prevState.user.address !== nextWallet.address;

  return {
    shouldClearIntents: addressChanged,
    nextUser: {
      ...(prevState?.user || {}),
      address: nextWallet.address,
      walletType: nextWallet.walletType || 'Stellar',
      network: nextWallet.network || 'Stellar Testnet',
      balance: nextWallet.balance || '0.0000 XLM',
    },
  };
}
