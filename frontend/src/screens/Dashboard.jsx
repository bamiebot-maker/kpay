import React, { useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppContext } from '../contexts/AppContext';
import SwarmConfidenceIndicator from '../components/SwarmConfidenceIndicator';
import IntentCard from '../components/IntentCard';
import {
  Zap,
  Activity,
  Layers,
  Sparkles,
  ArrowRight,
  ArrowRightLeft,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  Cpu,
  Coins,
  Play
} from 'lucide-react';

const Dashboard = () => {
  const { state, fundWithFriendbot, executeIntent } = useContext(AppContext);
  const { analytics, recentIntents, networkStats, user } = state;
  const [copied, setCopied] = useState(false);
  const [funding, setFunding] = useState(false);
  const [executingId, setExecutingId] = useState(null);

  const copyAddress = () => {
    if (user.address) {
      navigator.clipboard.writeText(user.address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleFaucet = async () => {
    setFunding(true);
    try {
      const res = await fundWithFriendbot();
      if (res.success) {
        alert('🎉 Received 10,000 XLM from Stellar Friendbot!');
      }
    } catch (e) {
    } finally {
      setFunding(false);
    }
  };

  const handleQuickExecute = async (intentId) => {
    setExecutingId(intentId);
    try {
      const res = await executeIntent(intentId);
      if (res.success) {
        alert('✅ Intent executed on Stellar ledger!');
      }
    } catch (e) {
    } finally {
      setExecutingId(null);
    }
  };

  const formatShortAddress = (addr) => {
    if (!addr) return 'G...';
    return `${addr.slice(0, 4)}...${addr.slice(-4)}`;
  };

  return (
    <div>
      {/* ========================================================================= */}
      {/* 📱 MOBILE VIEW (SPECIFICALLY OPTIMIZED FOR PHONES / TOUCH DEVICES)          */}
      {/* ========================================================================= */}
      <div className="block md:hidden space-y-4">
        {/* Mobile Fintech Wallet Card */}
        <div className="relative rounded-3xl p-5 bg-gradient-to-br from-[#024935] via-[#012f23] to-[#001711] border border-emerald-400/30 shadow-2xl overflow-hidden">
          {/* Subtle geometric background glow */}
          <div className="absolute -top-12 -right-12 w-36 h-36 bg-emerald-400/20 rounded-full blur-2xl pointer-events-none"></div>

          <div className="relative z-10 space-y-4">
            {/* Top row: Network chip & copy */}
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-black/40 border border-emerald-400/30 text-[11px] font-mono text-emerald-300">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                <span>Stellar Testnet</span>
              </div>
              <button
                onClick={copyAddress}
                className="flex items-center space-x-1 px-2 py-0.5 rounded-lg bg-black/30 text-gray-300 text-[10px] font-mono active:scale-95 transition-transform"
              >
                <span>{formatShortAddress(user.address)}</span>
                {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-gray-400" />}
              </button>
            </div>

            {/* Middle: Big Balance Display */}
            <div>
              <span className="text-[11px] text-gray-300 uppercase tracking-wider block font-medium">Available Balance</span>
              <div className="text-3xl font-black text-white font-mono tracking-tight mt-0.5">
                {user.balance}
              </div>
              <span className="text-xs text-emerald-400/90 font-medium">
                ≈ ${(parseFloat(user.balance || 0) * 0.125).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
              </span>
            </div>

            {/* Quick Action Circles */}
            <div className="grid grid-cols-4 gap-2 pt-2 border-t border-white/10">
              {/* Action 1: Create */}
              <Link
                to="/create-intent"
                className="flex flex-col items-center group active:scale-95 transition-transform"
              >
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-aqua-emerald to-neon-mint flex items-center justify-center text-dark-abyss shadow-lg shadow-emerald-900/50">
                  <Zap className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-bold text-gray-200 mt-1.5">New Intent</span>
              </Link>

              {/* Action 2: Swap Path */}
              <Link
                to="/create-intent"
                className="flex flex-col items-center group active:scale-95 transition-transform"
              >
                <div className="w-12 h-12 rounded-2xl bg-teal-500/20 border border-teal-500/40 flex items-center justify-center text-teal-300">
                  <ArrowRightLeft className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-bold text-gray-200 mt-1.5">Swap Path</span>
              </Link>

              {/* Action 3: Faucet */}
              <button
                onClick={handleFaucet}
                disabled={funding}
                className="flex flex-col items-center group active:scale-95 transition-transform"
              >
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-300">
                  <Sparkles className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-bold text-gray-200 mt-1.5">{funding ? 'Claiming' : '+10k XLM'}</span>
              </button>

              {/* Action 4: Explorer */}
              <a
                href={`https://stellar.expert/explorer/testnet/account/${user.address}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col items-center group active:scale-95 transition-transform"
              >
                <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/15 flex items-center justify-center text-gray-300">
                  <ExternalLink className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-bold text-gray-200 mt-1.5">Explorer</span>
              </a>
            </div>
          </div>
        </div>

        {/* Mobile Horizontal Live Pill Stream */}
        <div className="flex space-x-2 overflow-x-auto pb-1 scrollbar-none text-xs">
          <div className="flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-dark-abyss/80 border border-emerald-500/30 whitespace-nowrap text-emerald-300 flex-shrink-0">
            <span className="text-neon-mint font-bold font-mono">100 Stroops</span>
            <span className="text-gray-400">Base Fee</span>
          </div>
          <div className="flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-dark-abyss/80 border border-emerald-500/30 whitespace-nowrap text-emerald-300 flex-shrink-0">
            <span className="text-neon-mint font-bold font-mono">5.0s</span>
            <span className="text-gray-400">Finality</span>
          </div>
          <div className="flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-dark-abyss/80 border border-emerald-500/30 whitespace-nowrap text-emerald-300 flex-shrink-0">
            <span className="text-neon-mint font-bold font-mono">25</span>
            <span className="text-gray-400">AI Swarm Bots</span>
          </div>
          <div className="flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-dark-abyss/80 border border-emerald-500/30 whitespace-nowrap text-emerald-300 flex-shrink-0">
            <span className="text-neon-mint font-bold font-mono">Soroban</span>
            <span className="text-gray-400">WASM VM</span>
          </div>
        </div>

        {/* Mobile Swarm Live Status Card */}
        <div className="glass-card p-4 rounded-2xl space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Cpu className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-bold text-white">25-Bot Swarm Radar</span>
            </div>
            <span className="text-xs font-black text-neon-mint font-mono">{analytics.averageConfidence}% Confidence</span>
          </div>

          <div className="w-full bg-dark-abyss rounded-full h-2 overflow-hidden border border-white/10">
            <div
              className="bg-gradient-to-r from-aqua-emerald to-neon-mint h-full rounded-full transition-all duration-700"
              style={{ width: `${analytics.averageConfidence}%` }}
            ></div>
          </div>

          <p className="text-[11px] text-gray-300">
            Optimal execution conditions detected: Stellar ledger queue is clear and stroop fees are at standard base level.
          </p>
        </div>

        {/* Mobile Recent Intents Feed */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-black text-white uppercase tracking-wider">Payment Intents</h2>
            <Link to="/active-intents" className="text-xs text-emerald-400 font-semibold">
              View All ({recentIntents.length})
            </Link>
          </div>

          <div className="space-y-2.5">
            {recentIntents.slice(0, 4).map((intent) => (
              <div
                key={intent.id}
                className="p-3.5 rounded-2xl bg-dark-abyss/70 border border-aqua-emerald/20 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center font-bold text-xs">
                      {intent.token || 'XLM'}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white font-mono">
                        {intent.amount} {intent.token || 'XLM'}
                      </div>
                      <div className="text-[10px] text-gray-400">
                        To: {formatShortAddress(intent.receiver)}
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      intent.status === 'executed'
                        ? 'bg-emerald-500/20 text-emerald-400'
                        : intent.status === 'pending'
                        ? 'bg-amber-500/20 text-amber-400'
                        : 'bg-red-500/20 text-red-400'
                    }`}>
                      {intent.status?.toUpperCase()}
                    </span>
                  </div>
                </div>

                {/* Mobile action bar for pending intent */}
                {intent.status === 'pending' && (
                  <div className="flex justify-end pt-1">
                    <button
                      onClick={() => handleQuickExecute(intent.id)}
                      disabled={executingId === intent.id}
                      className="px-3 py-1 rounded-lg bg-gradient-to-r from-aqua-emerald to-neon-mint text-dark-abyss font-bold text-[11px] flex items-center space-x-1"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>{executingId === intent.id ? 'Settling...' : 'Trigger Settle'}</span>
                    </button>
                  </div>
                )}
              </div>
            ))}

            {recentIntents.length === 0 && (
              <div className="text-center py-6 text-gray-400 glass-card rounded-2xl">
                <p className="text-xs">No active intents yet.</p>
                <Link
                  to="/create-intent"
                  className="mt-2 inline-block px-4 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-300 text-xs font-bold"
                >
                  Create Intent
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 💻 DESKTOP VIEW (EXPANSIVE MULTI-COLUMN COMMAND CENTER)                     */}
      {/* ========================================================================= */}
      <div className="hidden md:block space-y-6">
        {/* Welcome Card */}
        <div className="glass-card p-6 rounded-3xl relative overflow-hidden">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center space-x-2 mb-1">
                <span className="text-xs bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full font-mono font-medium">
                  STELLAR TESTNET
                </span>
                <span className="text-xs text-gray-400 font-mono">Ledger #{networkStats.lastBlock || '5129480'}</span>
              </div>
              <h1 className="text-3xl font-extrabold bg-gradient-to-r from-aqua-emerald via-neon-mint to-teal-300 bg-clip-text text-transparent">
                KPay Intent Command Center
              </h1>
              <p className="text-sm text-gray-300 mt-1 max-w-xl">
                Connected Key: <span className="text-emerald-400 font-mono select-all">{user.address}</span>
              </p>
            </div>

            <div className="flex items-center space-x-3">
              <button
                onClick={handleFaucet}
                disabled={funding}
                className="px-4 py-2.5 rounded-xl bg-teal-500/20 hover:bg-teal-500/30 text-teal-300 border border-teal-500/30 text-sm font-semibold transition-all flex items-center space-x-1.5"
              >
                <Sparkles className="w-4 h-4" />
                <span>{funding ? 'Funding...' : 'Claim 10k XLM'}</span>
              </button>
              <Link
                to="/create-intent"
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-aqua-emerald to-neon-mint text-dark-abyss font-bold text-sm shadow-lg hover:opacity-90 transition-all"
              >
                <Zap className="w-4 h-4" />
                <span>Create Intent</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Network Stats Grid */}
        <div className="grid grid-cols-4 gap-4">
          <div className="glass-card p-4 rounded-2xl text-center">
            <div className="text-2xl font-black text-neon-mint font-mono">
              {networkStats.gasPrice.current || 100} Stroops
            </div>
            <div className="text-xs text-gray-400 mt-0.5">Stellar Base Fee</div>
          </div>
          <div className="glass-card p-4 rounded-2xl text-center">
            <div className="text-2xl font-black text-aqua-emerald font-mono">
              {analytics.totalIntents}
            </div>
            <div className="text-xs text-gray-400 mt-0.5">Total Intents</div>
          </div>
          <div className="glass-card p-4 rounded-2xl text-center">
            <div className="text-2xl font-black text-amber-400 font-mono">
              {analytics.averageConfidence}%
            </div>
            <div className="text-xs text-gray-400 mt-0.5">Swarm Confidence</div>
          </div>
          <div className="glass-card p-4 rounded-2xl text-center">
            <div className="text-2xl font-black text-white font-mono">
              {analytics.totalVolume} <span className="text-xs text-emerald-400 font-normal">XLM</span>
            </div>
            <div className="text-xs text-gray-400 mt-0.5">Automated Volume</div>
          </div>
        </div>

        {/* Dual Column Command Grid */}
        <div className="grid grid-cols-3 gap-6">
          {/* Left Column (2 spans): Recent Intents */}
          <div className="col-span-2 glass-card p-6 rounded-3xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Layers className="w-5 h-5 text-emerald-400" />
                <h2 className="text-xl font-bold text-white">Active Payment Intents</h2>
              </div>
              <Link to="/active-intents" className="text-xs text-emerald-400 hover:underline">
                View All ({recentIntents.length})
              </Link>
            </div>

            <div className="space-y-3">
              {recentIntents.slice(0, 3).map((intent) => (
                <IntentCard key={intent.id} intent={intent} />
              ))}

              {recentIntents.length === 0 && (
                <div className="text-center py-10 text-gray-400">
                  <p className="text-sm">No payment intents found yet.</p>
                  <Link
                    to="/create-intent"
                    className="mt-3 inline-block px-4 py-2 rounded-xl bg-emerald-500/20 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/30 transition-all"
                  >
                    Create your first intent
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Right Column (1 span): Swarm Telemetry & Gauge */}
          <div className="glass-card p-6 rounded-3xl space-y-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-2">
                  <Cpu className="w-5 h-5 text-emerald-400" />
                  <h3 className="font-bold text-white">Swarm Radar</h3>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold font-mono">
                  25 BOTS ACTIVE
                </span>
              </div>

              <div className="py-2 flex justify-center">
                <SwarmConfidenceIndicator confidence={analytics.averageConfidence} size="medium" />
              </div>

              <div className="mt-4 space-y-2 text-xs bg-dark-abyss/40 p-3 rounded-2xl border border-white/5">
                <div className="flex justify-between">
                  <span className="text-gray-400">Stellar Base Fee</span>
                  <span className="text-emerald-400 font-mono font-bold">100 Stroops</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Ledger Finality</span>
                  <span className="text-emerald-400 font-mono font-bold">~5.0s</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Fees Saved</span>
                  <span className="text-emerald-400 font-mono font-bold">{analytics.gasSaved}</span>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <Link
                to="/create-intent"
                className="w-full py-3 rounded-xl bg-gradient-to-r from-aqua-emerald to-neon-mint text-dark-abyss font-bold text-xs flex items-center justify-center space-x-1.5 shadow-md hover:opacity-90 transition-all"
              >
                <span>Launch New Intent</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
