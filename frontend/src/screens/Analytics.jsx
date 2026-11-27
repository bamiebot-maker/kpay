import React, { useContext } from 'react';
import { AppContext } from '../contexts/AppContext';
import { Cpu, ShieldCheck, Zap, Coins, TrendingUp } from 'lucide-react';

const Analytics = () => {
  const { state } = useContext(AppContext);
  const { analytics, networkStats } = state;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="glass-card p-4 sm:p-6 rounded-3xl">
        <h1 className="text-xl sm:text-2xl font-black text-white">Stellar Swarm Analytics</h1>
        <p className="text-xs sm:text-sm text-gray-300 mt-1">
          Real-time metrics on automated Stellar transactions, fees saved, and swarm health.
        </p>
      </div>

      {/* Main Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="glass-card p-4 sm:p-5 rounded-2xl text-center">
          <div className="text-2xl sm:text-3xl font-black text-neon-mint font-mono">{analytics.totalIntents}</div>
          <div className="text-xs text-gray-300 mt-1">Total Payment Intents</div>
        </div>
        <div className="glass-card p-4 sm:p-5 rounded-2xl text-center">
          <div className="text-2xl sm:text-3xl font-black text-emerald-400 font-mono">{analytics.executedIntents}</div>
          <div className="text-xs text-gray-300 mt-1">Settled on Stellar Ledger</div>
        </div>
        <div className="glass-card p-4 sm:p-5 rounded-2xl text-center">
          <div className="text-2xl sm:text-3xl font-black text-white font-mono">{analytics.totalVolume} XLM</div>
          <div className="text-xs text-gray-300 mt-1">Total Automated Volume</div>
        </div>
      </div>

      {/* Stellar Ecosystem Advantages */}
      <div className="glass-card p-4 sm:p-6 rounded-3xl space-y-4">
        <h3 className="text-base sm:text-lg font-bold text-white flex items-center space-x-2">
          <Coins className="w-5 h-5 text-emerald-400" />
          <span>Stellar Performance Breakdown</span>
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-dark-abyss/50 border border-white/5 text-center">
            <div className="text-xl font-bold text-emerald-400 font-mono">100 Stroops</div>
            <div className="text-[11px] text-gray-400 mt-0.5">Base Fee per Op</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-dark-abyss/50 border border-white/5 text-center">
            <div className="text-xl font-bold text-emerald-400 font-mono">5.0s</div>
            <div className="text-[11px] text-gray-400 mt-0.5">Average Finality</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-dark-abyss/50 border border-white/5 text-center">
            <div className="text-xl font-bold text-emerald-400 font-mono">25</div>
            <div className="text-[11px] text-gray-400 mt-0.5">Active Swarm Bots</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-dark-abyss/50 border border-white/5 text-center">
            <div className="text-xl font-bold text-emerald-400 font-mono">99.9%</div>
            <div className="text-[11px] text-gray-400 mt-0.5">Ledger Uptime</div>
          </div>
        </div>
      </div>

      {/* Swarm Intelligence Breakdown */}
      <div className="glass-card p-4 sm:p-6 rounded-3xl">
        <h3 className="text-base sm:text-lg font-bold text-white mb-3 flex items-center space-x-2">
          <Cpu className="w-5 h-5 text-emerald-400" />
          <span>Micro-Bot Specialization Distribution</span>
        </h3>

        <div className="space-y-2.5 text-xs sm:text-sm">
          <div className="flex justify-between items-center bg-dark-abyss/40 p-2.5 rounded-xl border border-white/5">
            <span className="text-gray-300">Stellar Fee & Surge Pricing Bots</span>
            <span className="text-emerald-400 font-bold font-mono">6 bots (24%)</span>
          </div>
          <div className="flex justify-between items-center bg-dark-abyss/40 p-2.5 rounded-xl border border-white/5">
            <span className="text-gray-300">Ledger Congestion & Mempool Capacity</span>
            <span className="text-emerald-400 font-bold font-mono">5 bots (20%)</span>
          </div>
          <div className="flex justify-between items-center bg-dark-abyss/40 p-2.5 rounded-xl border border-white/5">
            <span className="text-gray-300">SDEX Path Payment Liquidity</span>
            <span className="text-emerald-400 font-bold font-mono">5 bots (20%)</span>
          </div>
          <div className="flex justify-between items-center bg-dark-abyss/40 p-2.5 rounded-xl border border-white/5">
            <span className="text-gray-300">Soroban WASM Instruction Meters</span>
            <span className="text-emerald-400 font-bold font-mono">5 bots (20%)</span>
          </div>
          <div className="flex justify-between items-center bg-dark-abyss/40 p-2.5 rounded-xl border border-white/5">
            <span className="text-gray-300">Temporal Execution Probability</span>
            <span className="text-emerald-400 font-bold font-mono">4 bots (16%)</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Analytics;
