import React, { useContext, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppContext } from '../contexts/AppContext';
import IntentCard from '../components/IntentCard';
import {
  History as HistoryIcon,
  PlusCircle,
  ExternalLink,
  Search,
  Download,
  X
} from 'lucide-react';
import { filterHistoryIntents, buildHistoryCsv } from '../utils/historyExport';

const STATUS_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'executed', label: 'Executed' },
  { id: 'cancelled', label: 'Cancelled' }
];

const History = () => {
  const { state } = useContext(AppContext);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const allHistoryIntents = useMemo(
    () => (state.recentIntents || []).filter((intent) => intent.status !== 'pending'),
    [state.recentIntents]
  );

  const filteredIntents = useMemo(
    () =>
      filterHistoryIntents(allHistoryIntents, {
        query: searchQuery,
        status: statusFilter
      }),
    [allHistoryIntents, searchQuery, statusFilter]
  );

  const statusCounts = useMemo(
    () => ({
      all: allHistoryIntents.length,
      executed: allHistoryIntents.filter((i) => i.status === 'executed').length,
      cancelled: allHistoryIntents.filter((i) => i.status === 'cancelled').length
    }),
    [allHistoryIntents]
  );

  const handleExportCsv = () => {
    if (filteredIntents.length === 0) return;
    const csvContent = buildHistoryCsv(filteredIntents);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `kpay-execution-history-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4 sm:space-y-6 max-w-3xl mx-auto pb-12">
      {/* Header */}
      <div className="p-4 sm:p-6 rounded-3xl bg-[#141916] border border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center space-x-2 text-xs text-[#B9F046] font-mono mb-1">
            <HistoryIcon className="w-3.5 h-3.5 flex-shrink-0" />
            <span>STELLAR SETTLEMENT AUDIT LOG</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white">Execution History</h1>
          <p className="text-xs sm:text-sm text-[#8E9893] mt-0.5">
            Immutable log of executed and cancelled payment intents.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredIntents.length === 0}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-[#B9F046] text-[#090C0B] hover:bg-[#C8F75D] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-extrabold transition-all"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <a
            href="https://stellar.expert/explorer/testnet"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl border border-white/[0.08] hover:border-[#B9F046]/40 text-[#8E9893] hover:text-white text-xs font-mono transition-all"
          >
            <span>Stellar.Expert</span>
            <ExternalLink className="w-3 h-3 text-[#B9F046]" />
          </a>
        </div>
      </div>

      {/* Search & Status Filter Controls */}
      <div className="p-4 rounded-3xl bg-[#141916] border border-white/[0.06] space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#8E9893] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by address, asset (XLM/USDC), or tx hash..."
            aria-label="Search execution history"
            className="w-full pl-10 pr-9 py-2.5 bg-[#101412] border border-white/[0.08] rounded-2xl text-white placeholder-[#8E9893] font-mono text-xs sm:text-sm focus:border-[#B9F046] focus:ring-1 focus:ring-[#B9F046] outline-none transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8E9893] hover:text-white p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by status">
            {STATUS_OPTIONS.map((option) => {
              const active = statusFilter === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setStatusFilter(option.id)}
                  aria-pressed={active}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    active
                      ? 'bg-[#B9F046]/20 text-[#B9F046] border border-[#B9F046]/40'
                      : 'bg-[#101412] text-[#8E9893] border border-white/[0.06] hover:text-white'
                  }`}
                >
                  {option.label} ({statusCounts[option.id]})
                </button>
              );
            })}
          </div>

          <span className="text-[11px] font-mono text-[#8E9893]">
            Showing {filteredIntents.length} of {allHistoryIntents.length}
          </span>
        </div>
      </div>

      {/* Intents List */}
      <div className="space-y-3">
        {filteredIntents.map((intent) => (
          <IntentCard key={intent.id} intent={intent} />
        ))}

        {allHistoryIntents.length === 0 && (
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

        {allHistoryIntents.length > 0 && filteredIntents.length === 0 && (
          <div className="p-8 rounded-3xl bg-[#141916] border border-white/[0.06] text-center text-[#8E9893]">
            <Search className="w-9 h-9 text-gray-600 mx-auto mb-2 opacity-60" />
            <p className="text-sm font-semibold text-white">No matching history records</p>
            <p className="text-xs text-[#8E9893] mt-1">
              Try clearing your search query or switching the status filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('all');
              }}
              className="mt-4 inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl border border-white/[0.1] hover:border-[#B9F046]/40 text-xs font-bold text-white transition-all"
            >
              <span>Reset Filters</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default History;
