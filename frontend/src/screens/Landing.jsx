import React, { useState, useEffect } from 'react';
import {
  Zap,
  Shield,
  Clock,
  TrendingUp,
  Sparkles,
  ArrowRight,
  ExternalLink,
  Rocket,
  Coins,
  ArrowRightLeft,
  Cpu,
  ShieldCheck,
  Check,
  Layers,
  Terminal,
  RefreshCw,
  BarChart3,
  CheckCircle2
} from 'lucide-react';
import stellarService from '../services/stellarService';

const Landing = ({ onConnect }) => {
  const [isConnecting, setIsConnecting] = useState(false);
  const [hasFreighter, setHasFreighter] = useState(false);
  const [connectError, setConnectError] = useState('');
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [customAddress, setCustomAddress] = useState('');
  const [simPreset, setSimPreset] = useState('fee'); // 'fee' | 'sdex' | 'escrow'

  useEffect(() => {
    const checkFreighter = async () => {
      const available = await stellarService.isFreighterAvailable();
      setHasFreighter(available);
    };
    checkFreighter();
  }, []);

  const handleConnectFreighter = async () => {
    setIsConnecting(true);
    setConnectError('');
    try {
      if (onConnect) {
        const res = await onConnect('freighter');
        if (res && !res.success) {
          setConnectError(res.error || 'Freighter wallet not detected. Install Freighter or link your Stellar address below.');
        }
      }
    } catch (e) {
      setConnectError(e.message || 'Failed to connect Freighter.');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleConnectLinkedAddress = async (e) => {
    e.preventDefault();
    setIsConnecting(true);
    setConnectError('');
    try {
      if (onConnect) {
        const res = await onConnect('linked', customAddress);
        if (res && !res.success) {
          setConnectError(res.error || 'Invalid Stellar G... public key.');
        }
      }
    } catch (err) {
      setConnectError(err.message || 'Failed to link account.');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleConnectInstantSandbox = async () => {
    setIsConnecting(true);
    setConnectError('');
    try {
      if (onConnect) {
        const res = await onConnect('instant');
        if (res && !res.success) {
          setConnectError(res.error || 'Failed to launch Testnet Sandbox.');
        }
      }
    } catch (e) {
      setConnectError(e.message || 'Failed to launch sandbox.');
    } finally {
      setIsConnecting(false);
    }
  };

  const simScenarios = {
    fee: {
      title: 'Fee-Gated Micropayment',
      badge: 'STELLAR HORIZON FEE STATS',
      intent: 'Send 150 XLM when base fee <= 100 stroops',
      recipient: 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34KPA2Y6',
      condition: 'Target: <= 100 Stroops (~0.00001 XLM)',
      swarmMetric: '94% Swarm Confidence',
      status: 'Optimal fee window detected. Ledger closing: 5.0s',
      networkCost: '100 Stroops ($0.00001)',
      contractOp: 'soroban_kpay::create_intent(amount: 150, trigger: 100)'
    },
    sdex: {
      title: 'Cross-Asset SDEX Auto-Swap',
      badge: 'NATIVE STELLAR ORDERBOOK',
      intent: 'Pay with 500 XLM ➔ Recipient receives USDC',
      recipient: 'GDQP2KPAY3X6G7M3L62J2VUGT6QEQYV33C356XQJCSU3L2H77L7QY7RECV',
      condition: 'Auto-Route: XLM / USDC strict-receive path',
      swarmMetric: '91% Liquidity Depth',
      status: 'SDEX orderbook matched. 0% AMM slippage loss',
      networkCost: '100 Stroops ($0.00001)',
      contractOp: 'stellar::path_payment_strict_receive(send: XLM, dest: USDC)'
    },
    escrow: {
      title: 'Time-Locked Escrow',
      badge: 'CLAIMABLE BALANCE PREDICATES',
      intent: 'Escrow 1,000 XLM with 30-day self-reclaim safety',
      recipient: 'GCEZWKCA5VLDNRLN3RPRJMRZOX3Z6G5CHCGSNFHEYVXM3XOJMDS674JZ',
      condition: 'Claim predicate: Unclaimed after 30d ➔ Return to sender',
      swarmMetric: '98% Protocol Security',
      status: 'Cryptographic time-lock enforced on consensus ledger',
      networkCost: '100 Stroops ($0.00001)',
      contractOp: 'stellar::create_claimable_balance(predicate: before_relative_time)'
    }
  };

  const activeSim = simScenarios[simPreset];

  const comparisonRows = [
    {
      feature: 'Settlement Finality',
      kpay: '5 Seconds (SCP Consensus)',
      ethereum: '12 – 15 Minutes',
      web2: '2 – 3 Business Days'
    },
    {
      feature: 'Average Settlement Fee',
      kpay: '100 Stroops (~$0.00001)',
      ethereum: '$15.00 – $45.00 (Gas surges)',
      web2: '2.9% + $0.30 per tx'
    },
    {
      feature: 'Cross-Asset Swaps',
      kpay: 'Native SDEX Orderbooks (Zero MEV)',
      ethereum: 'Multi-hop AMMs with slippage',
      web2: '3% – 5% FX conversion spread'
    },
    {
      feature: 'Contract Security',
      kpay: 'Soroban Rust WASM (Memory Safe)',
      ethereum: 'Solidity (Reentrancy vulnerabilities)',
      web2: 'Centralized server custody'
    },
    {
      feature: 'Payment Reclaim Safety',
      kpay: 'Native Claimable Balances',
      ethereum: 'Custom complex escrow smart contracts',
      web2: 'Chargeback disputes / Hold fees'
    }
  ];

  const pillars = [
    {
      icon: <Cpu className="w-6 h-6 text-[#B9F046]" />,
      title: "25-Bot Swarm Engine",
      description: "Autonomous micro-bots continuously evaluate Stellar base fee surge pricing, mempool capacity, and temporal probabilities to execute intents at the optimal moment."
    },
    {
      icon: <ArrowRightLeft className="w-6 h-6 text-[#B9F046]" />,
      title: "Native SDEX Path Payments",
      description: "Pay with one Stellar asset (XLM) while the recipient receives another (USDC or EURC) through Stellar's built-in decentralized orderbook."
    },
    {
      icon: <ShieldCheck className="w-6 h-6 text-[#B9F046]" />,
      title: "Soroban Smart Contracts",
      description: "Non-custodial, high-performance Rust/WASM smart contracts enforce intent verification and cryptographic authority with Address::require_auth()."
    },
    {
      icon: <Clock className="w-6 h-6 text-[#B9F046]" />,
      title: "Self-Reclaim Escrows",
      description: "Utilizes native Stellar Claimable Balances with predicates, guaranteeing funds return automatically to the sender if unclaimed."
    }
  ];

  return (
    <div className="min-h-screen bg-[#090C0B] text-white overflow-x-hidden relative selection:bg-[#B9F046] selection:text-[#090C0B]">
      {/* Background Ambient Glows */}
      <div className="ambient-glow"></div>
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-[#B9F046]/5 rounded-full blur-[120px] animate-pulse"></div>
        <div className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] bg-[#B9F046]/5 rounded-full blur-[120px] animate-pulse" style={{ animationDelay: '2s' }}></div>
      </div>

      <div className="relative z-10 flex flex-col justify-between min-h-screen">
        {/* Navigation Bar */}
        <header className="container mx-auto px-4 sm:px-6 py-4 sm:py-5 border-b border-white/[0.04]">
          <div className="flex items-center justify-between">
            {/* Brand */}
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 bg-[#B9F046] rounded-xl flex items-center justify-center shadow-lg shadow-[#B9F046]/20">
                <span className="text-[#090C0B] font-black text-lg sm:text-xl">K</span>
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h1 className="text-lg sm:text-xl font-black text-white tracking-tight">
                    KPay
                  </h1>
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-[#B9F046]/15 text-[#B9F046] border border-[#B9F046]/30 font-mono">
                    Stellar & Soroban
                  </span>
                </div>
                <p className="text-[11px] text-[#8E9893] hidden sm:block">Autonomous Intent-Based Payment Network</p>
              </div>
            </div>

            {/* Nav Actions */}
            <div className="flex items-center space-x-2.5 sm:space-x-3">
              <a 
                href="https://stellar.expert/explorer/testnet" 
                target="_blank" 
                rel="noopener noreferrer"
                className="hidden md:inline-flex items-center space-x-1.5 px-3 py-2 text-xs text-[#8E9893] hover:text-white border border-white/[0.08] hover:border-[#B9F046]/40 rounded-xl transition-all font-mono"
              >
                <span>Stellar.Expert</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#B9F046]" />
              </a>

              <button
                onClick={handleConnectInstantSandbox}
                disabled={isConnecting}
                className="h-10 px-4 text-xs font-extrabold rounded-xl bg-[#B9F046] hover:bg-[#C8F75D] text-[#090C0B] transition-all flex items-center space-x-1.5 shadow-md shadow-[#B9F046]/20"
              >
                <Sparkles className="w-3.5 h-3.5 fill-current" />
                <span>Instant Demo</span>
              </button>
            </div>
          </div>
        </header>

        {/* Hero Section */}
        <section className="container mx-auto px-4 sm:px-6 pt-10 sm:pt-16 pb-12 sm:pb-20 text-center max-w-4xl">
          {/* Stellar Community Fund Badge */}
          <div className="inline-flex items-center space-x-2 mb-5 px-3.5 py-1.5 bg-[#141916] rounded-full border border-white/[0.08] hover:border-[#B9F046]/40 transition-all text-xs text-[#8E9893]">
            <span className="w-2 h-2 rounded-full bg-[#B9F046] animate-pulse"></span>
            <span className="text-white font-semibold">Stellar Community Fund Candidate</span>
            <span className="text-[#8E9893]">&bull;</span>
            <span className="text-[#B9F046] font-mono font-bold">Soroban Protocol 21</span>
          </div>

          <h1 className="text-3xl sm:text-5xl md:text-6xl font-black tracking-tight mb-4 sm:mb-5 leading-[1.15] text-white">
            <span>Automate Payments On Stellar</span> <br />
            <span className="text-[#B9F046]">
              With Swarm Intelligence
            </span>
          </h1>

          <p className="text-sm sm:text-lg text-[#8E9893] mb-8 sm:mb-9 max-w-2xl mx-auto leading-relaxed">
            Eliminate manual transfer timing and surge pricing. State your condition—such as 
            <span className="text-white font-medium"> "Execute when base fee is low"</span> or 
            <span className="text-white font-medium"> "Convert XLM to USDC on SDEX"</span>—and 
            let 25 collaborative micro-bots execute autonomously at 100 stroops per op.
          </p>

          {/* Action Buttons: FIXED PROPORTIONS & CLEAN ALIGNMENT */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-3.5 mb-8 max-w-lg mx-auto">
            {/* Primary: Instant Demo Sandbox */}
            <button
              onClick={handleConnectInstantSandbox}
              disabled={isConnecting}
              className="w-full sm:w-auto h-12 px-6 rounded-xl font-bold text-sm text-[#090C0B] bg-[#B9F046] hover:bg-[#C8F75D] shadow-lg shadow-[#B9F046]/20 transition-all flex items-center justify-center space-x-2.5 whitespace-nowrap active:scale-[0.98]"
            >
              <Sparkles className="w-4 h-4 fill-current" />
              <span>Launch 1-Click Sandbox</span>
              <span className="px-2 py-0.5 rounded-md bg-black/15 text-[11px] font-mono font-extrabold tracking-tight">
                10k XLM
              </span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </button>

            {/* Secondary: Freighter Wallet */}
            <button
              onClick={handleConnectFreighter}
              disabled={isConnecting}
              className="w-full sm:w-auto h-12 px-5 rounded-xl font-semibold text-sm text-white bg-[#141916] hover:bg-[#1A211D] border border-white/[0.08] hover:border-[#B9F046]/40 transition-all flex items-center justify-center space-x-2 whitespace-nowrap active:scale-[0.98]"
            >
              <Coins className="w-4 h-4 text-[#B9F046]" />
              <span>{hasFreighter ? 'Connect Freighter' : 'Connect Freighter'}</span>
            </button>
          </div>

          {/* Link Own Stellar Account Option + Connection Error Feedback */}
          <div className="mb-8 space-y-3">
            {connectError && (
              <div className="max-w-lg mx-auto px-4 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                {connectError}
              </div>
            )}

            {!showLinkInput ? (
              <button
                type="button"
                onClick={() => setShowLinkInput(true)}
                className="text-xs text-[#8E9893] hover:text-[#B9F046] underline underline-offset-4 transition-colors font-mono"
              >
                Or link your existing Stellar address (G...)
              </button>
            ) : (
              <form
                onSubmit={handleConnectLinkedAddress}
                className="max-w-lg mx-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2 rounded-2xl bg-[#141916] border border-white/[0.08]"
              >
                <input
                  type="text"
                  value={customAddress}
                  onChange={(e) => setCustomAddress(e.target.value)}
                  placeholder="Enter your Stellar public key (G...)"
                  className="flex-1 px-3 py-2 bg-[#101412] rounded-xl text-xs font-mono text-white outline-none border border-white/[0.05] focus:border-[#B9F046]"
                  required
                />
                <button
                  type="submit"
                  disabled={isConnecting}
                  className="px-4 py-2 rounded-xl bg-[#B9F046] text-[#090C0B] font-extrabold text-xs whitespace-nowrap"
                >
                  Link Account
                </button>
              </form>
            )}
          </div>

          <p className="text-xs text-[#8E9893] mb-8 flex items-center justify-center space-x-2">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#B9F046]"></span>
            <span>100% Non-Custodial</span>
            <span>&bull;</span>
            <span>Zero EVM Gas Surges</span>
            <span>&bull;</span>
            <span>Stellar Consensus Finality</span>
          </p>

          {/* Real-time Network Metrics Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 max-w-3xl mx-auto">
            <div className="p-3.5 sm:p-4 rounded-2xl bg-[#141916] border border-white/[0.06] text-center">
              <div className="text-2xl sm:text-3xl font-black text-[#B9F046] font-mono">100 Stroops</div>
              <div className="text-[#8E9893] text-xs mt-0.5 font-medium">Base Fee (~$0.00001)</div>
            </div>
            <div className="p-3.5 sm:p-4 rounded-2xl bg-[#141916] border border-white/[0.06] text-center">
              <div className="text-2xl sm:text-3xl font-black text-white font-mono">~5.0s</div>
              <div className="text-[#8E9893] text-xs mt-0.5 font-medium">Ledger Finality</div>
            </div>
            <div className="p-3.5 sm:p-4 rounded-2xl bg-[#141916] border border-white/[0.06] text-center">
              <div className="text-2xl sm:text-3xl font-black text-[#B9F046] font-mono">25 Bots</div>
              <div className="text-[#8E9893] text-xs mt-0.5 font-medium">Active Swarm Engine</div>
            </div>
            <div className="p-3.5 sm:p-4 rounded-2xl bg-[#141916] border border-white/[0.06] text-center">
              <div className="text-2xl sm:text-3xl font-black text-white font-mono">100%</div>
              <div className="text-[#8E9893] text-xs mt-0.5 font-medium">Soroban Verified</div>
            </div>
          </div>
        </section>

        {/* ========================================================================= */}
        {/* INTERACTIVE SWARM & INTENT SIMULATOR (STELLAR COMMUNITY FUND SHOWCASE)    */}
        {/* ========================================================================= */}
        <section className="container mx-auto px-4 sm:px-6 py-8 sm:py-12 max-w-4xl">
          <div className="p-5 sm:p-8 rounded-3xl bg-[#141916] border border-white/[0.08] relative overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
              <div>
                <span className="text-[10px] font-mono font-bold text-[#B9F046] uppercase tracking-wider block mb-1">
                  LIVE INTERACTIVE DEMO
                </span>
                <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                  Autonomous Swarm Intent Simulator
                </h3>
                <p className="text-xs sm:text-sm text-[#8E9893]">
                  Test how KPay's 25-bot swarm and Soroban contracts execute payment conditions in real-time.
                </p>
              </div>

              {/* Scenario Switcher Tabs */}
              <div className="flex rounded-xl bg-[#101412] p-1 border border-white/[0.06] self-start sm:self-auto">
                <button
                  onClick={() => setSimPreset('fee')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    simPreset === 'fee' ? 'bg-[#B9F046] text-[#090C0B] shadow' : 'text-[#8E9893] hover:text-white'
                  }`}
                >
                  Fee-Gate
                </button>
                <button
                  onClick={() => setSimPreset('sdex')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    simPreset === 'sdex' ? 'bg-[#B9F046] text-[#090C0B] shadow' : 'text-[#8E9893] hover:text-white'
                  }`}
                >
                  SDEX Swap
                </button>
                <button
                  onClick={() => setSimPreset('escrow')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    simPreset === 'escrow' ? 'bg-[#B9F046] text-[#090C0B] shadow' : 'text-[#8E9893] hover:text-white'
                  }`}
                >
                  Escrow Lock
                </button>
              </div>
            </div>

            {/* Simulator Live Display Box */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 bg-[#101412] p-4 sm:p-6 rounded-2xl border border-white/[0.04]">
              {/* Left Details */}
              <div className="md:col-span-7 space-y-3">
                <div className="flex items-center space-x-2">
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-[#B9F046]/15 text-[#B9F046]">
                    {activeSim.badge}
                  </span>
                  <span className="text-xs font-bold text-white">{activeSim.title}</span>
                </div>

                <div className="p-3 rounded-xl bg-[#161C18] border border-white/[0.04]">
                  <span className="text-[10px] text-[#8E9893] uppercase font-bold block mb-0.5">Payment Intent</span>
                  <span className="text-sm font-bold text-white font-mono block">{activeSim.intent}</span>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between py-1 border-b border-white/[0.04]">
                    <span className="text-[#8E9893]">Recipient Address:</span>
                    <span className="font-mono text-gray-300">{activeSim.recipient.slice(0, 8)}...{activeSim.recipient.slice(-6)}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-white/[0.04]">
                    <span className="text-[#8E9893]">Trigger Rule:</span>
                    <span className="text-[#B9F046] font-medium">{activeSim.condition}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-[#8E9893]">Stellar Network Fee:</span>
                    <span className="font-mono text-white font-bold">{activeSim.networkCost}</span>
                  </div>
                </div>
              </div>

              {/* Right Terminal Output */}
              <div className="md:col-span-5 bg-[#0A0D0C] p-4 rounded-xl border border-white/[0.06] flex flex-col justify-between font-mono text-xs">
                <div>
                  <div className="flex items-center space-x-1.5 text-[#8E9893] mb-2.5 pb-2 border-b border-white/[0.06]">
                    <Terminal className="w-3.5 h-3.5 text-[#B9F046]" />
                    <span className="text-[11px] font-bold text-white">Swarm Consensus Stream</span>
                  </div>
                  <div className="space-y-2 text-[11px]">
                    <div className="text-emerald-400 flex items-center space-x-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#B9F046]"></span>
                      <span>{activeSim.swarmMetric}</span>
                    </div>
                    <div className="text-[#8E9893]">
                      &gt; {activeSim.status}
                    </div>
                    <div className="text-teal-300 break-all text-[10px] pt-1 border-t border-white/[0.04]">
                      &gt; {activeSim.contractOp}
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleConnectInstantSandbox}
                  className="mt-4 w-full py-2.5 rounded-lg bg-[#B9F046] hover:bg-[#C8F75D] text-[#090C0B] font-extrabold text-xs transition-all flex items-center justify-center space-x-1.5 shadow-sm"
                >
                  <Sparkles className="w-3.5 h-3.5 fill-current" />
                  <span>Execute This in Sandbox</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ========================================================================= */}
        {/* STELLAR VS LEGACY INFRASTRUCTURE COMPARISON GRID                          */}
        {/* ========================================================================= */}
        <section className="container mx-auto px-4 sm:px-6 py-8 sm:py-16 max-w-4xl">
          <div className="text-center mb-8 sm:mb-12">
            <span className="text-[10px] font-mono font-bold text-[#B9F046] uppercase tracking-wider block mb-1">
              BENCHMARKS
            </span>
            <h2 className="text-2xl sm:text-4xl font-black mb-3 text-white">
              Why Stellar Outperforms Legacy Rails
            </h2>
            <p className="text-[#8E9893] text-xs sm:text-sm max-w-xl mx-auto">
              How KPay on the Stellar Consensus Protocol eliminates the friction, surge fees, and delays of EVM and Web2.
            </p>
          </div>

          <div className="p-4 sm:p-6 rounded-3xl bg-[#141916] border border-white/[0.06] overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-[#8E9893]">
                  <th className="py-3 px-3 font-bold">Feature</th>
                  <th className="py-3 px-3 font-bold text-[#B9F046] bg-[#B9F046]/10 rounded-t-xl">
                    KPay on Stellar
                  </th>
                  <th className="py-3 px-3 font-bold">Ethereum / EVM</th>
                  <th className="py-3 px-3 font-bold">Traditional Web2</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {comparisonRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-white/[0.01] transition-colors">
                    <td className="py-3.5 px-3 font-bold text-white">{row.feature}</td>
                    <td className="py-3.5 px-3 font-bold text-[#B9F046] bg-[#B9F046]/5 font-mono">
                      {row.kpay}
                    </td>
                    <td className="py-3.5 px-3 text-[#8E9893]">{row.ethereum}</td>
                    <td className="py-3.5 px-3 text-[#8E9893]">{row.web2}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ========================================================================= */}
        {/* ARCHITECTURAL PILLARS                                                     */}
        {/* ========================================================================= */}
        <section className="container mx-auto px-4 sm:px-6 py-8 sm:py-16 max-w-4xl">
          <div className="text-center mb-8 sm:mb-12">
            <span className="text-[10px] font-mono font-bold text-[#B9F046] uppercase tracking-wider block mb-1">
              ENGINEERING FOUNDATION
            </span>
            <h2 className="text-2xl sm:text-4xl font-black mb-3 text-white">
              Native Stellar Architecture
            </h2>
            <p className="text-[#8E9893] text-xs sm:text-sm max-w-xl mx-auto">
              Built from the ground up to leverage the unique primitives of the Stellar and Soroban ecosystem.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {pillars.map((pillar, index) => (
              <div
                key={index}
                className="p-5 sm:p-6 rounded-3xl bg-[#141916] border border-white/[0.06] hover:border-[#B9F046]/40 transition-all duration-300 space-y-3"
              >
                <div className="w-11 h-11 rounded-2xl bg-[#1C231F] border border-white/[0.08] flex items-center justify-center">
                  {pillar.icon}
                </div>
                <h3 className="text-base sm:text-lg font-bold text-white">{pillar.title}</h3>
                <p className="text-[#8E9893] text-xs sm:text-sm leading-relaxed">{pillar.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ========================================================================= */}
        {/* HOW IT WORKS (4 STEPS)                                                    */}
        {/* ========================================================================= */}
        <section className="container mx-auto px-4 sm:px-6 py-8 sm:py-14 max-w-4xl">
          <div className="p-6 sm:p-10 rounded-3xl border border-white/[0.06] bg-[#141916]">
            <div className="text-center mb-8 sm:mb-12">
              <span className="text-[10px] font-mono font-bold text-[#B9F046] uppercase tracking-wider block mb-1">
                EXECUTION FLOW
              </span>
              <h2 className="text-2xl sm:text-4xl font-black mb-2 text-white">How KPay Works</h2>
              <p className="text-[#8E9893] text-xs sm:text-sm max-w-xl mx-auto">
                Four frictionless steps from intent definition to on-chain Stellar settlement.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
              {steps.map((step, index) => (
                <div key={index} className="text-center flex flex-col items-center">
                  <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#B9F046] text-[#090C0B] font-black text-base sm:text-lg flex items-center justify-center mb-3.5 shadow-md shadow-[#B9F046]/20">
                    {step.number}
                  </div>
                  <h3 className="text-sm sm:text-base font-bold mb-1.5 text-white">{step.title}</h3>
                  <p className="text-[#8E9893] text-xs leading-relaxed">{step.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="border-t border-white/[0.06] py-6 sm:py-8 mt-8 pb-24 md:pb-8">
          <div className="container mx-auto px-4 sm:px-6 text-center sm:flex sm:justify-between sm:items-center text-xs text-[#8E9893]">
            <div className="mb-3 sm:mb-0">
              <span className="font-bold text-white">KPay</span> &bull; Stellar & Soroban Intent Network &bull; Stellar Community Fund
            </div>
            <div className="flex flex-wrap justify-center gap-4 sm:gap-5 font-mono text-[11px]">
              <a href="https://stellar.expert/explorer/testnet/contract/CDNA7D5BA2POANAVGA4B6EMZYIGFCHCUFOZOOX2BNPWP5SAOY6JBHFDC" target="_blank" rel="noopener noreferrer" className="text-[#B9F046] hover:underline transition-colors">Contract: CDNA7D...HFDC</a>
              <a href="https://stellar.org" target="_blank" rel="noopener noreferrer" className="hover:text-[#B9F046] transition-colors">Stellar.org</a>
              <a href="https://soroban.stellar.org" target="_blank" rel="noopener noreferrer" className="hover:text-[#B9F046] transition-colors">Soroban Docs</a>
              <a href="https://stellar.expert/explorer/testnet" target="_blank" rel="noopener noreferrer" className="hover:text-[#B9F046] transition-colors">Stellar.Expert</a>
            </div>
          </div>
        </footer>

        {/* Mobile Sticky Quick Launch Dock: SLEEK & WELL SIZED */}
        <div className="block md:hidden fixed bottom-0 left-0 right-0 p-3 bg-[#090C0B]/95 backdrop-blur-xl border-t border-white/[0.08] z-50 safe-area-bottom">
          <button
            onClick={handleConnectInstantSandbox}
            disabled={isConnecting}
            className="w-full h-12 rounded-xl bg-[#B9F046] text-[#090C0B] font-extrabold text-sm shadow-lg shadow-[#B9F046]/20 flex items-center justify-center space-x-2 active:scale-95 transition-transform"
          >
            <Sparkles className="w-4 h-4 fill-current" />
            <span>Launch 1-Click Sandbox (10k XLM)</span>
            <ArrowRight className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>
      </div>
    </div>
  );
};

const steps = [
  {
    number: "01",
    title: "Define Intent",
    description: "Specify recipient, amount (XLM/USDC), and conditions (time-lock, fee ceiling, or manual)."
  },
  {
    number: "02",
    title: "Swarm Analysis",
    description: "25 micro-bots evaluate Stellar ledger capacity, base fee spikes, and path liquidity."
  },
  {
    number: "03",
    title: "Autonomous Settle",
    description: "Contract executes automatically when consensus conditions match your intent."
  },
  {
    number: "04",
    title: "On-Chain Proof",
    description: "Track immutable transaction hashes and proof of execution live on Stellar.Expert."
  }
];

export default Landing;
