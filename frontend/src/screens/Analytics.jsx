import React, { useContext, useEffect, useState } from 'react';
import { AppContext } from '../contexts/AppContext';
import { Cpu, ShieldCheck, Zap, Coins, TrendingUp } from 'lucide-react';

// Labels for the micro-bot specializations the swarm engine reports (#26).
const SWARM_LABELS = {
  stellar_fee_stats: 'Stellar Fee & Surge Pricing Bots',
  ledger_congestion: 'Ledger Congestion & Mempool Capacity',
  sdex_liquidity_flow: 'SDEX Path Payment Liquidity',
  soroban_compute_meter: 'Soroban WASM Instruction Meters',
  temporal_patterns: 'Temporal Execution Probability',
};

// Documented 6/5/5/5/4 roster. Used while the backend has not answered and on
// static Firebase Hosting, where /api/swarm/status is not served at all.
const FALLBACK_DISTRIBUTION = [
  { specialization: 'stellar_fee_stats', count: 6, share: 24 },
  { specialization: 'ledger_congestion', count: 5, share: 20 },
  { specialization: 'sdex_liquidity_flow', count: 5, share: 20 },
  { specialization: 'soroban_compute_meter', count: 5, share: 20 },
  { specialization: 'temporal_patterns', count: 4, share: 16 },
];

const Analytics = () => {
  const { state } = useContext(AppContext);
  const { analytics, networkStats } = state;
  const [swarmStatus, setSwarmStatus] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/swarm/status', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        const status = payload && payload.status;
        if (!cancelled && status && Array.isArray(status.distribution) && status.distribution.length > 0) {
          setSwarmStatus(status);
        }
      })
      .catch(() => {
        // No backend (static hosting): the documented roster below stays on screen.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const distribution = (swarmStatus && swarmStatus.distribution) || FALLBACK_DISTRIBUTION;
  const activeBots = (swarmStatus && swarmStatus.activeBots) || 25;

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
            <div className="text-xl font-bold text-[#B9F046] font-mono">{activeBots}</div>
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

      {/* Swarm Intelligence Breakdown */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#141916] border border-white/[0.06]">
        <h3 className="text-base sm:text-lg font-bold text-white mb-3 flex items-center space-x-2">
          <Cpu className="w-5 h-5 text-[#B9F046]" />
          <span>Micro-Bot Specialization Distribution</span>
          <span className="text-[10px] font-mono font-normal text-[#8E9893] border border-white/[0.08] rounded-full px-2 py-0.5">
            {swarmStatus ? 'live' : 'documented roster'}
          </span>
        </h3>

        <div className="space-y-2.5 text-xs sm:text-sm">
          {distribution.map((row) => (
            <div
              key={row.specialization}
              className="flex justify-between items-center bg-[#101412] p-3 rounded-xl border border-white/[0.04]"
            >
              <span className="text-gray-300">
                {SWARM_LABELS[row.specialization] || row.specialization}
              </span>
              <span className="text-[#B9F046] font-bold font-mono">
                {row.count} bots ({row.share}%)
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Analytics;
