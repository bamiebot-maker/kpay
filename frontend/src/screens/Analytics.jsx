import React, { useContext, useEffect, useState, useCallback } from 'react';
import { AppContext } from '../contexts/AppContext';
import { Cpu, ShieldCheck, Zap, Coins, TrendingUp, ExternalLink, RefreshCw, AlertTriangle, Search } from 'lucide-react';
import stellarService from '../services/stellarService';
import { KPAY_SOROBAN_CONTRACT_ID, getContractExplorerUrl } from '../services/sorobanContractInspector';

const Analytics = () => {
  const { state } = useContext(AppContext);
  const { analytics, networkStats } = state;

  const contractId = state.contractAddress || KPAY_SOROBAN_CONTRACT_ID;
  const [contractTelemetry, setContractTelemetry] = useState({
    loading: true,
    status: 'syncing',
    intentCount: null,
    latestLedger: null,
    explorerUrl: getContractExplorerUrl(contractId),
    error: null
  });
  const [lookupId, setLookupId] = useState('');
  const [lookupResult, setLookupResult] = useState(null);
  const [lookupLoading, setLookupLoading] = useState(false);

  const loadContractTelemetry = useCallback(async () => {
    setContractTelemetry((prev) => ({ ...prev, loading: true }));
    const res = await stellarService.getSorobanContractTelemetry(contractId);
    setContractTelemetry({
      loading: false,
      status: res.status,
      intentCount: res.intentCount,
      latestLedger: res.latestLedger,
      explorerUrl: res.explorerUrl || getContractExplorerUrl(contractId),
      error: res.error
    });
  }, [contractId]);

  useEffect(() => {
    loadContractTelemetry();
  }, [loadContractTelemetry]);

  const handleIntentLookup = async (e) => {
    e.preventDefault();
    if (lookupId.trim() === '') return;
    setLookupLoading(true);
    try {
      const res = await stellarService.getSorobanIntent(lookupId.trim(), contractId);
      setLookupResult(res);
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 max-w-4xl mx-auto pb-12">
      <div className="p-5 sm:p-6 rounded-3xl bg-[#141916] border border-white/[0.06]">
        <h1 className="text-xl sm:text-2xl font-black text-white">Stellar Swarm Analytics</h1>
        <p className="text-xs sm:text-sm text-[#8E9893] mt-1">
          Real-time metrics on automated Stellar transactions, fees saved, and swarm health.
        </p>
      </div>

      {/* Main Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="p-5 rounded-2xl bg-[#141916] border border-white/[0.06] text-center">
          <div className="text-3xl font-black text-[#B9F046] font-mono">{analytics.totalIntents}</div>
          <div className="text-xs text-[#8E9893] mt-1">Total Payment Intents</div>
        </div>
        <div className="p-5 rounded-2xl bg-[#141916] border border-white/[0.06] text-center">
          <div className="text-3xl font-black text-white font-mono">{analytics.executedIntents}</div>
          <div className="text-xs text-[#8E9893] mt-1">Settled on Stellar Ledger</div>
        </div>
        <div className="p-5 rounded-2xl bg-[#141916] border border-white/[0.06] text-center">
          <div className="text-3xl font-black text-[#B9F046] font-mono">{analytics.totalVolume} XLM</div>
          <div className="text-xs text-[#8E9893] mt-1">Total Automated Volume</div>
        </div>
      </div>

      {/* Stellar Ecosystem Advantages */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#141916] border border-white/[0.06] space-y-4">
        <h3 className="text-base sm:text-lg font-bold text-white flex items-center space-x-2">
          <Coins className="w-5 h-5 text-[#B9F046]" />
          <span>Stellar Performance Breakdown</span>
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-4 rounded-2xl bg-[#101412] border border-white/[0.04] text-center">
            <div className="text-xl font-bold text-[#B9F046] font-mono">
              {networkStats?.gasPrice?.current || 100} Stroops
            </div>
            <div className="text-[11px] text-[#8E9893] mt-0.5">Live Base Fee per Op</div>
          </div>
          <div className="p-4 rounded-2xl bg-[#101412] border border-white/[0.04] text-center">
            <div className="text-xl font-bold text-white font-mono">
              {networkStats?.ledgerCloseTime || '5.0s'}
            </div>
            <div className="text-[11px] text-[#8E9893] mt-0.5">Average Finality</div>
          </div>
          <div className="p-4 rounded-2xl bg-[#101412] border border-white/[0.04] text-center">
            <div className="text-xl font-bold text-[#B9F046] font-mono">25</div>
            <div className="text-[11px] text-[#8E9893] mt-0.5">Active Swarm Bots</div>
          </div>
          <div className="p-4 rounded-2xl bg-[#101412] border border-white/[0.04] text-center">
            <div className="text-xl font-bold text-white font-mono">
              {networkStats?.lastBlock ? `#${networkStats.lastBlock.toLocaleString()}` : 'Syncing...'}
            </div>
            <div className="text-[11px] text-[#8E9893] mt-0.5">Latest Horizon Ledger</div>
          </div>
        </div>
      </div>

      {/* Live Soroban Contract State Inspector */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#141916] border border-white/[0.06] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base sm:text-lg font-bold text-white flex items-center space-x-2">
            <ShieldCheck className="w-5 h-5 text-[#B9F046]" />
            <span>Live Soroban Contract State Inspector</span>
          </h3>
          <div className="flex items-center space-x-2">
            <span
              className={`text-[11px] font-mono font-bold px-2.5 py-1 rounded-full border ${
                contractTelemetry.loading
                  ? 'bg-white/5 text-gray-300 border-white/10'
                  : contractTelemetry.status === 'online'
                    ? 'bg-[#B9F046]/15 text-[#B9F046] border-[#B9F046]/30'
                    : 'bg-amber-400/15 text-amber-300 border-amber-400/30'
              }`}
            >
              {contractTelemetry.loading
                ? 'Simulating RPC...'
                : contractTelemetry.status === 'online'
                  ? 'RPC Online'
                  : 'RPC Fallback'}
            </span>
            <button
              type="button"
              onClick={loadContractTelemetry}
              disabled={contractTelemetry.loading}
              className="p-2 rounded-xl bg-[#101412] border border-white/[0.06] hover:border-[#B9F046]/40 text-gray-300 hover:text-white transition-all"
              aria-label="Refresh Soroban contract telemetry"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${contractTelemetry.loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-2xl bg-[#101412] border border-white/[0.04]">
            <div className="text-[11px] text-[#8E9893] uppercase font-bold">On-Chain Soroban Intents</div>
            <div className="text-2xl font-black text-[#B9F046] font-mono mt-1">
              {contractTelemetry.loading
                ? '...'
                : contractTelemetry.intentCount !== null
                  ? contractTelemetry.intentCount.toLocaleString()
                  : 'Unavailable'}
            </div>
            <div className="text-[11px] text-[#8E9893] font-mono mt-0.5">get_intent_count()</div>
          </div>

          <div className="p-4 rounded-2xl bg-[#101412] border border-white/[0.04]">
            <div className="text-[11px] text-[#8E9893] uppercase font-bold">Simulated Ledger</div>
            <div className="text-2xl font-black text-white font-mono mt-1">
              {contractTelemetry.latestLedger ? `#${contractTelemetry.latestLedger.toLocaleString()}` : '—'}
            </div>
            <div className="text-[11px] text-[#8E9893] mt-0.5">Stellar Testnet RPC</div>
          </div>

          <div className="p-4 rounded-2xl bg-[#101412] border border-white/[0.04] flex flex-col justify-between">
            <div className="text-[11px] text-[#8E9893] uppercase font-bold">Contract Explorer</div>
            <div className="text-xs font-mono text-gray-300 truncate mt-1">{contractId}</div>
            <a
              href={contractTelemetry.explorerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center space-x-1.5 text-xs font-bold text-[#B9F046] hover:underline"
            >
              <span>View on Stellar.Expert</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {contractTelemetry.status === 'offline' && !contractTelemetry.loading && (
          <div className="p-3 rounded-xl bg-amber-400/10 border border-amber-400/25 flex items-center space-x-2 text-xs text-amber-200">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 text-amber-300" />
            <span>
              Soroban RPC temporarily unreachable ({contractTelemetry.error || 'network timeout'}). Showing graceful fallback status.
            </span>
          </div>
        )}

        <form onSubmit={handleIntentLookup} className="flex flex-col sm:flex-row gap-2 pt-1">
          <input
            type="number"
            min="0"
            step="1"
            value={lookupId}
            onChange={(e) => setLookupId(e.target.value)}
            placeholder="Inspect on-chain intent ID via get_intent(id)..."
            className="flex-1 px-3.5 py-2.5 bg-[#101412] border border-white/[0.08] rounded-xl text-white font-mono text-xs outline-none focus:border-[#B9F046]"
          />
          <button
            type="submit"
            disabled={lookupLoading || lookupId.trim() === ''}
            className="px-4 py-2.5 rounded-xl bg-[#B9F046] hover:bg-[#C8F75D] disabled:opacity-50 text-[#090C0B] text-xs font-extrabold flex items-center justify-center space-x-1.5"
          >
            <Search className="w-3.5 h-3.5" />
            <span>{lookupLoading ? 'Querying...' : 'Inspect Intent'}</span>
          </button>
        </form>

        {lookupResult && (
          <div className="p-3 rounded-xl bg-[#101412] border border-white/[0.06] text-xs font-mono">
            {lookupResult.ok ? (
              <pre className="text-[#B9F046] overflow-x-auto whitespace-pre-wrap">
                {JSON.stringify(
                  lookupResult.intent,
                  (_k, v) => (typeof v === 'bigint' ? v.toString() : v),
                  2
                )}
              </pre>
            ) : (
              <span className="text-amber-300">
                get_intent({lookupResult.intentId}): {lookupResult.error}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Swarm Intelligence Breakdown */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#141916] border border-white/[0.06]">
        <h3 className="text-base sm:text-lg font-bold text-white mb-3 flex items-center space-x-2">
          <Cpu className="w-5 h-5 text-[#B9F046]" />
          <span>Micro-Bot Specialization Distribution</span>
        </h3>

        <div className="space-y-2.5 text-xs sm:text-sm">
          <div className="flex justify-between items-center bg-[#101412] p-3 rounded-xl border border-white/[0.04]">
            <span className="text-gray-300">Stellar Fee & Surge Pricing Bots</span>
            <span className="text-[#B9F046] font-bold font-mono">6 bots (24%)</span>
          </div>
          <div className="flex justify-between items-center bg-[#101412] p-3 rounded-xl border border-white/[0.04]">
            <span className="text-gray-300">Ledger Congestion & Mempool Capacity</span>
            <span className="text-[#B9F046] font-bold font-mono">5 bots (20%)</span>
          </div>
          <div className="flex justify-between items-center bg-[#101412] p-3 rounded-xl border border-white/[0.04]">
            <span className="text-gray-300">SDEX Path Payment Liquidity</span>
            <span className="text-[#B9F046] font-bold font-mono">5 bots (20%)</span>
          </div>
          <div className="flex justify-between items-center bg-[#101412] p-3 rounded-xl border border-white/[0.04]">
            <span className="text-gray-300">Soroban WASM Instruction Meters</span>
            <span className="text-[#B9F046] font-bold font-mono">5 bots (20%)</span>
          </div>
          <div className="flex justify-between items-center bg-[#101412] p-3 rounded-xl border border-white/[0.04]">
            <span className="text-gray-300">Temporal Execution Probability</span>
            <span className="text-[#B9F046] font-bold font-mono">4 bots (16%)</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Analytics;
