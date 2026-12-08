import React from 'react';
import { WifiOff, AlertTriangle } from 'lucide-react';

export function getConnectivityBannerState({ isOnline, horizonReachable }) {
  if (!isOnline) {
    return {
      visible: true,
      kind: 'offline',
      message:
        'You appear to be offline. Read-only views remain available, but on-chain actions are paused until connectivity returns.',
    };
  }
  if (horizonReachable === false) {
    return {
      visible: true,
      kind: 'horizon-unreachable',
      message:
        'Stellar Horizon Testnet is currently unreachable. Balances and transaction submissions may be delayed.',
    };
  }
  return { visible: false, kind: null, message: '' };
}

export default function OfflineBanner({ isOnline = true, horizonReachable = true }) {
  const status = getConnectivityBannerState({ isOnline, horizonReachable });
  if (!status.visible) return null;

  const isOffline = status.kind === 'offline';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`w-full px-4 py-2 text-xs sm:text-sm flex items-center justify-center gap-2 border-b ${
        isOffline
          ? 'bg-rose-500/15 border-rose-500/30 text-rose-200'
          : 'bg-amber-500/15 border-amber-500/30 text-amber-200'
      }`}
    >
      {isOffline ? (
        <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
      ) : (
        <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
      )}
      <span>{status.message}</span>
    </div>
  );
}
