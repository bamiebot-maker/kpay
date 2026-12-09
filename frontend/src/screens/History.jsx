import React, { useContext } from 'react';
import { Link } from 'react-router-dom';
import { AppContext } from '../contexts/AppContext';
import IntentCard from '../components/IntentCard';
import SkeletonCard from '../components/SkeletonCard';
import { History as HistoryIcon, PlusCircle, ExternalLink } from 'lucide-react';

const History = () => {
  const { state } = useContext(AppContext);
  const historyIntents = state.recentIntents.filter(intent => intent.status !== 'pending');

  return (
    <div className="space-y-4 sm:space-y-6 max-w-3xl mx-auto pb-12">
      {/* Header */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#141916] border border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center space-x-2 text-xs text-[#B9F046] font-mono mb-1">
            <HistoryIcon className="w-3.5 h-3.5" />
            <span>STELLAR SETTLEMENT AUDIT LOG</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white">Execution History</h1>
          <p className="text-xs sm:text-sm text-[#8E9893] mt-0.5">
            Immutable log of executed and cancelled payment intents.
          </p>
        </div>

        <a
          href="https://stellar.expert/explorer/testnet"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl border border-white/[0.08] hover:border-[#B9F046]/40 text-[#8E9893] hover:text-white text-xs font-mono transition-all self-start sm:self-auto"
        >
          <span>Stellar.Expert</span>
          <ExternalLink className="w-3 h-3 text-[#B9F046]" />
        </a>
      </div>

      {/* Intents List */}
      <div className="space-y-3">
        {state.loading?.userIntents && historyIntents.length === 0 ? (
          <SkeletonCard variant="intent" count={3} />
        ) : (
          historyIntents.map((intent) => (
            <IntentCard key={intent.id} intent={intent} />
          ))
        )}

        {!state.loading?.userIntents && historyIntents.length === 0 && (
          <div className="p-8 rounded-3xl bg-[#141916] border border-white/[0.06] text-center text-[#8E9893]">
            <HistoryIcon className="w-10 h-10 text-gray-600 mx-auto mb-2 opacity-60" />
            <p className="text-sm font-semibold text-white">No past transactions found yet</p>
            <p className="text-xs text-[#8E9893] mt-1">
              Executed or cancelled intents will be archived here with immutable proof.
            </p>
            <Link
              to="/create-intent"
              className="mt-4 inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-[#B9F046] text-[#090C0B] text-xs font-extrabold hover:bg-[#C8F75D] transition-all"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Create New Intent</span>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

export default History;
