import React, { useContext, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppContext } from '../contexts/AppContext';
import { Clock, Play, X, PlusCircle, Sparkles, SlidersHorizontal } from 'lucide-react';

export const INTENT_FILTERS = [
  {
    id: 'all',
    label: 'All',
    matches: () => true
  },
  {
    id: 'fee',
    label: 'Fee-Gated',
    matches: (intent) => intent?.conditionType === 'fee'
  },
  {
    id: 'time',
    label: 'Time-Locked',
    matches: (intent) => intent?.conditionType === 'time'
  },
  {
    id: 'sdex',
    label: 'SDEX Swap',
    matches: (intent) => Boolean(intent?.isPathPayment)
  },
  {
    id: 'escrow',
    label: 'Claimable Escrow',
    matches: (intent) => Boolean(intent?.isClaimableBalance)
  }
];

export const filterPendingIntents = (intents = [], filterId = 'all') => {
  const activeCategory = INTENT_FILTERS.find((filter) => filter.id === filterId) || INTENT_FILTERS[0];
  return intents.filter((intent) => activeCategory.matches(intent));
};

export const getIntentCategoryCounts = (intents = []) => {
  return INTENT_FILTERS.reduce((counts, filter) => {
    counts[filter.id] = intents.filter((intent) => filter.matches(intent)).length;
    return counts;
  }, {});
};

const ActiveIntents = () => {
  const { state, executeIntent, cancelIntent } = useContext(AppContext);
  const [processingId, setProcessingId] = useState(null);
  const [selectedFilter, setSelectedFilter] = useState('all');

  const activeIntents = useMemo(
    () => (state.recentIntents || []).filter((intent) => intent.status === 'pending'),
    [state.recentIntents]
  );

  const categoryCounts = useMemo(
    () => getIntentCategoryCounts(activeIntents),
    [activeIntents]
  );

  const filteredIntents = useMemo(
    () => filterPendingIntents(activeIntents, selectedFilter),
    [activeIntents, selectedFilter]
  );

  const activeFilterConfig =
    INTENT_FILTERS.find((filter) => filter.id === selectedFilter) || INTENT_FILTERS[0];

  const handleExecute = async (intentId) => {
    if (window.confirm('Trigger immediate execution of this intent on Stellar?')) {
      setProcessingId(intentId);
      try {
        const result = await executeIntent(intentId);
        if (result.success) {
          alert(`✅ Intent confirmed on Stellar Testnet!\nTx: ${result.transactionHash}`);
        } else {
          alert(result.error || 'Execution failed');
        }
      } catch (error) {
        console.error('Error executing intent:', error);
        alert('Execution failed. Please try again.');
      } finally {
        setProcessingId(null);
      }
    }
  };

  const handleCancel = async (intentId) => {
    if (window.confirm('Cancel this pending intent?')) {
      setProcessingId(intentId);
      try {
        const result = await cancelIntent(intentId);
        if (result.success) {
          alert('Intent cancelled.');
        } else {
          alert(result.error || 'Failed to cancel');
        }
      } catch (e) {
        alert('Failed to cancel');
      } finally {
        setProcessingId(null);
      }
    }
  };

  const formatStellarAddress = (addr) => {
    if (!addr) return 'G...';
    return `${addr.slice(0, 6)}...${addr.slice(-6)}`;
  };

  return (
    <div className="space-y-4 sm:space-y-6 max-w-3xl mx-auto pb-12">
      {/* Header */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#141916] border border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center space-x-2 text-xs text-amber-400 font-mono mb-1">
            <Clock className="w-3.5 h-3.5" />
            <span>PENDING SETTLEMENT QUEUE</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white">Active Payment Intents</h1>
          <p className="text-xs sm:text-sm text-[#8E9893] mt-0.5">
            Monitored by the 25-bot swarm for autonomous Stellar execution.
          </p>
        </div>

        <Link
          to="/create-intent"
          className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-[#B9F046] hover:bg-[#C8F75D] text-[#090C0B] text-xs font-extrabold shadow-md shadow-[#B9F046]/20 transition-all self-start sm:self-auto"
        >
          <PlusCircle className="w-3.5 h-3.5" />
          <span>New Intent</span>
        </Link>
      </div>

      {/* Category Filter Pills */}
      <div
        role="tablist"
        aria-label="Filter pending intents by trigger type"
        className="flex items-center gap-2 overflow-x-auto scrollbar-none scroll-smooth pb-1 -mx-1 px-1"
      >
        {INTENT_FILTERS.map((filter) => {
          const isSelected = selectedFilter === filter.id;
          const count = categoryCounts[filter.id] ?? 0;
          return (
            <button
              key={filter.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelectedFilter(filter.id)}
              className={`flex-shrink-0 whitespace-nowrap inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs transition-all border ${
                isSelected
                  ? 'bg-[#B9F046] text-[#090C0B] border-[#B9F046] font-extrabold shadow-md shadow-[#B9F046]/20'
                  : 'bg-[#141916] text-[#8E9893] border-white/[0.06] hover:text-white hover:border-[#B9F046]/30 font-semibold'
              }`}
            >
              <span>{filter.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold leading-none ${
                  isSelected
                    ? 'bg-[#090C0B]/15 text-[#090C0B]'
                    : 'bg-[#1C231F] text-[#8E9893]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Intents List */}
      <div className="space-y-3">
        {filteredIntents.map((intent) => {
          const isBusy = processingId === intent.id;
          return (
            <div
              key={intent.id}
              className="p-5 rounded-2xl bg-[#141916] border border-white/[0.06] hover:border-[#B9F046]/30 transition-all"
            >
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-3">
                <div className="flex items-center space-x-2">
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-400/15 text-amber-400 border border-amber-400/30">
                    PENDING
                  </span>
                  <span className="text-xs text-[#8E9893] font-mono">
                    ID: {intent.id.slice(0, 14)}
                  </span>
                </div>

                {intent.swarmAnalysis && (
                  <div className="flex items-center space-x-1.5 text-xs text-[#B9F046] bg-[#B9F046]/10 px-2.5 py-1 rounded-full font-mono">
                    <Sparkles className="w-3 h-3 text-[#B9F046]" />
                    <span>{intent.swarmAnalysis.confidence}% Swarm Confidence</span>
                  </div>
                )}
              </div>

              {/* Amount & Destination */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-[#101412] p-3 rounded-xl border border-white/[0.04] mb-3">
                <div>
                  <span className="text-[#8E9893] block text-[10px] uppercase font-bold">Amount to Pay</span>
                  <span className="text-lg font-black text-white font-mono">
                    {intent.amount} <span className="text-[#B9F046] font-normal">{intent.token || 'XLM'}</span>
                  </span>
                </div>
                <div>
                  <span className="text-[#8E9893] block text-[10px] uppercase font-bold">Recipient</span>
                  <span className="font-mono text-gray-200 select-all block text-xs">
                    {formatStellarAddress(intent.receiver)}
                  </span>
                </div>
              </div>

              <div className="text-xs text-[#8E9893] mb-4">
                <span>Trigger: </span>
                <span className="text-white font-medium">
                  {intent.conditionType === 'time'
                    ? `Execute on or after ${new Date(intent.conditionValue).toLocaleString()}`
                    : intent.conditionType === 'fee'
                    ? `Execute when Stellar base fee <= ${intent.conditionValue} Stroops`
                    : 'Manual execution upon trigger'}
                </span>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-white/[0.04]">
                <button
                  onClick={() => handleCancel(intent.id)}
                  disabled={isBusy}
                  className="px-3.5 py-1.5 rounded-xl border border-red-500/30 text-red-400 hover:bg-red-500/10 text-xs font-semibold transition-all flex items-center space-x-1"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>
                <button
                  onClick={() => handleExecute(intent.id)}
                  disabled={isBusy}
                  className="px-4 py-1.5 rounded-xl bg-[#B9F046] hover:bg-[#C8F75D] text-[#090C0B] text-xs font-black transition-all flex items-center space-x-1 shadow-md shadow-[#B9F046]/20"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{isBusy ? 'Executing...' : 'Execute Now'}</span>
                </button>
              </div>
            </div>
          );
        })}

        {activeIntents.length === 0 && (
          <div className="p-8 rounded-3xl bg-[#141916] border border-white/[0.06] text-center text-[#8E9893]">
            <Clock className="w-10 h-10 text-gray-600 mx-auto mb-2 opacity-60" />
            <p className="text-sm font-semibold text-white">No pending payment intents</p>
            <p className="text-xs text-[#8E9893] mt-1">
              Create an autonomous intent with fee conditions or time-locks.
            </p>
            <Link
              to="/create-intent"
              className="mt-4 inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-[#B9F046] text-[#090C0B] text-xs font-bold hover:bg-[#C8F75D] transition-all"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Create Intent</span>
            </Link>
          </div>
        )}

        {activeIntents.length > 0 && filteredIntents.length === 0 && (
          <div className="p-8 rounded-3xl bg-[#141916] border border-white/[0.06] text-center text-[#8E9893]">
            <SlidersHorizontal className="w-10 h-10 text-[#B9F046]/60 mx-auto mb-2" />
            <p className="text-sm font-semibold text-white">
              No {activeFilterConfig.label} intents pending
            </p>
            <p className="text-xs text-[#8E9893] mt-1">
              You have {activeIntents.length} pending {activeIntents.length === 1 ? 'intent' : 'intents'} in other categories.
            </p>
            <button
              type="button"
              onClick={() => setSelectedFilter('all')}
              className="mt-4 inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-[#B9F046]/15 hover:bg-[#B9F046]/25 text-[#B9F046] border border-[#B9F046]/30 text-xs font-bold transition-all"
            >
              <span>Show All Intents</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ActiveIntents;
