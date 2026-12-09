import React from 'react';

/**
 * Reusable dark-theme shimmer skeleton for KPay screens while Horizon balances,
 * market data, and Firestore snapshots are fetching.
 *
 * Variants:
 * - "intent": matches IntentCard / ActiveIntents / History card dimensions
 * - "stat": matches Analytics KPI summary cards
 * - "row": compact row matching Dashboard preview lists
 */
const SkeletonCard = ({ variant = 'intent', count = 1, className = '' }) => {
  const items = Array.from({ length: count });

  if (variant === 'stat') {
    return (
      <>
        {items.map((_, idx) => (
          <div
            key={idx}
            role="status"
            aria-busy="true"
            aria-label="Loading metric"
            className={`p-5 rounded-2xl bg-[#141916] border border-white/[0.06] flex flex-col items-center justify-center min-h-[104px] ${className}`}
          >
            <div className="h-8 w-24 rounded-lg skeleton-shimmer mb-2" />
            <div className="h-3 w-32 rounded-md skeleton-shimmer" />
          </div>
        ))}
      </>
    );
  }

  if (variant === 'row') {
    return (
      <>
        {items.map((_, idx) => (
          <div
            key={idx}
            role="status"
            aria-busy="true"
            aria-label="Loading item"
            className={`p-3 rounded-2xl bg-[#101412] border border-white/[0.04] flex items-center justify-between min-h-[58px] ${className}`}
          >
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 rounded-lg skeleton-shimmer flex-shrink-0" />
              <div className="space-y-1.5">
                <div className="h-3.5 w-36 rounded-md skeleton-shimmer" />
                <div className="h-2.5 w-24 rounded-md skeleton-shimmer" />
              </div>
            </div>
            <div className="h-5 w-16 rounded-full skeleton-shimmer" />
          </div>
        ))}
      </>
    );
  }

  return (
    <>
      {items.map((_, idx) => (
        <div
          key={idx}
          role="status"
          aria-busy="true"
          aria-label="Loading payment intent"
          className={`p-5 rounded-2xl bg-[#141916] border border-white/[0.06] space-y-3 min-h-[148px] ${className}`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center space-x-2">
              <div className="h-5 w-16 rounded-full skeleton-shimmer" />
              <div className="h-4 w-28 rounded-md skeleton-shimmer" />
            </div>
            <div className="h-5 w-28 rounded-full skeleton-shimmer" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-xl bg-[#101412] border border-white/[0.04]">
            <div className="space-y-1.5">
              <div className="h-2.5 w-20 rounded skeleton-shimmer" />
              <div className="h-5 w-28 rounded skeleton-shimmer" />
            </div>
            <div className="space-y-1.5">
              <div className="h-2.5 w-20 rounded skeleton-shimmer" />
              <div className="h-5 w-32 rounded skeleton-shimmer" />
            </div>
          </div>
        </div>
      ))}
    </>
  );
};

export default SkeletonCard;
