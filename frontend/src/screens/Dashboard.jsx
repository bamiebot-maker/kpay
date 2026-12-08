import React, { useContext, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AppContext } from '../contexts/AppContext';
import {
  Zap,
  ArrowRight,
  ArrowRightLeft,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  Cpu,
  Coins,
  Play,
  ArrowUpRight,
  ArrowDownLeft,
  RefreshCw,
  MoreVertical,
  Clock,
  Sparkles,
  ChevronLeft,
  Delete
} from 'lucide-react';
import stellarService from '../services/stellarService';

const Dashboard = () => {
  const { state, fundWithFriendbot, createIntent, executeIntent, enableTrustline, openWalletModal } = useContext(AppContext);
  const { analytics, recentIntents, networkStats, user, marketData } = state;

  const [copied, setCopied] = useState(false);
  const [funding, setFunding] = useState(false);
  const [executingId, setExecutingId] = useState(null);
  const [enablingTrustline, setEnablingTrustline] = useState(null);

  const usdcTrustlineActive = user.trustlines?.USDC === 'active' || parseFloat(user.balances?.USDC ?? 0) > 0;
  const eurcTrustlineActive = user.trustlines?.EURC === 'active' || parseFloat(user.balances?.EURC ?? 0) > 0;

  const handleEnableTrustline = async (assetCode) => {
    if (!state.isConnected) {
      openWalletModal();
      return;
    }
    setEnablingTrustline(assetCode);
    try {
      const res = await enableTrustline(assetCode);
      if (res?.success) {
        alert(`✅ Enabled ${assetCode} trustline on Stellar Testnet!\nTx Hash: ${res.transactionHash}`);
      } else {
        alert(res?.error || `Failed to enable ${assetCode} trustline.`);
      }
    } finally {
      setEnablingTrustline(null);
    }
  };
  const [activeTab, setActiveTab] = useState('assets'); // 'assets' | 'intents'
  const [timeframe, setTimeframe] = useState('1d'); // '1h' | '1d' | '1w' | '1m' | 'all'

  // Desktop right-panel Quick Swap / Intent form state (no prefilled demo values)
  const [swapForm, setSwapForm] = useState({
    fromAsset: 'XLM',
    toAsset: 'USDC',
    amount: '',
    receiver: '',
    conditionType: 'fee',
    conditionValue: ''
  });
  const [isSubmittingSwap, setIsSubmittingSwap] = useState(false);

  // Paxful Mobile Convert Modal State
  const [showConvertModal, setShowConvertModal] = useState(false);
  const [keypadAmount, setKeypadAmount] = useState('0');
  const [convertFrom, setConvertFrom] = useState('XLM');
  const [convertTo, setConvertTo] = useState('USDC');

  const handleKeypadPress = (val) => {
    if (val === 'back') {
      setKeypadAmount((prev) => (prev.length > 1 ? prev.slice(0, -1) : '0'));
    } else if (val === '.') {
      if (!keypadAmount.includes('.')) setKeypadAmount((prev) => prev + '.');
    } else {
      setKeypadAmount((prev) => (prev === '0' ? val : prev + val));
    }
  };

  const handleKeypadConvertSubmit = async () => {
    const amt = parseFloat(keypadAmount);
    if (!amt || amt <= 0) {
      alert('Enter an amount greater than 0.');
      return;
    }
    if (!user.address) {
      alert('Please connect Freighter, link a Stellar address, or launch Sandbox first.');
      return;
    }
    setIsSubmittingSwap(true);
    try {
      const res = await createIntent({
        receiver: user.address,
        amount: keypadAmount,
        token: convertFrom,
        destToken: convertTo,
        isPathPayment: true,
        conditionType: 'manual',
        conditionValue: ''
      });
      if (res && res.success) {
        alert(`🎉 Created SDEX convert intent for ${keypadAmount} ${convertFrom} ➔ ${convertTo}!`);
        setKeypadAmount('0');
        setShowConvertModal(false);
      } else {
        alert(res?.error || 'Failed to create conversion intent.');
      }
    } finally {
      setIsSubmittingSwap(false);
    }
  };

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
      if (res && res.success) {
        alert('🎉 Added 10,000 XLM from Stellar Friendbot!');
      }
    } finally {
      setFunding(false);
    }
  };

  const handleQuickExecute = async (intentId) => {
    setExecutingId(intentId);
    try {
      const res = await executeIntent(intentId);
      if (res && res.success) {
        alert(`✅ Settled on Stellar Testnet!\nTx Hash: ${res.transactionHash}\nOperation: ${res.operationType || 'payment'}`);
      } else {
        alert(res?.error || 'Execution failed on Stellar Testnet');
      }
    } finally {
      setExecutingId(null);
    }
  };

  const handleQuickSwapSubmit = async (e) => {
    e.preventDefault();
    if (!swapForm.receiver || !swapForm.receiver.startsWith('G')) {
      alert('Please enter a valid recipient Stellar address starting with "G".');
      return;
    }
    if (!swapForm.amount || parseFloat(swapForm.amount) <= 0) {
      alert('Please enter an amount greater than 0.');
      return;
    }
    setIsSubmittingSwap(true);
    try {
      const res = await createIntent({
        receiver: swapForm.receiver.trim(),
        amount: swapForm.amount,
        token: swapForm.fromAsset,
        destToken: swapForm.toAsset,
        isPathPayment: swapForm.fromAsset !== swapForm.toAsset,
        conditionType: swapForm.conditionType,
        conditionValue: swapForm.conditionValue
      });
      if (res && res.success) {
        alert(`🎉 Intent created: Send ${swapForm.amount} ${swapForm.fromAsset} ➔ Recipient receives ${swapForm.toAsset}`);
        setSwapForm((prev) => ({ ...prev, amount: '', receiver: '' }));
      } else {
        alert(res?.error || 'Failed to register intent.');
      }
    } finally {
      setIsSubmittingSwap(false);
    }
  };

  const formatShortAddress = (addr) => {
    if (!addr) return 'G...';
    return `${addr.slice(0, 4)}...${addr.slice(-4)}`;
  };

  const rawXlm = parseFloat(user.balances?.XLM ?? user.balance ?? 0) || 0;
  const rawUsdc = parseFloat(user.balances?.USDC ?? 0) || 0;
  const rawEurc = parseFloat(user.balances?.EURC ?? 0) || 0;

  const xlmPrice = marketData?.xlmUsd ?? null;
  const eurcPrice = marketData?.eurcUsd ?? null;
  const xlmChange =
    marketData?.xlmChange24h !== null && marketData?.xlmChange24h !== undefined
      ? `${marketData.xlmChange24h >= 0 ? '+' : ''}${marketData.xlmChange24h.toFixed(2)}%`
      : null;
  const xlmIsPositive = (marketData?.xlmChange24h ?? 0) >= 0;

  const xlmUsdNumeric = xlmPrice !== null ? rawXlm * xlmPrice : null;
  const eurcUsdNumeric = eurcPrice !== null ? rawEurc * eurcPrice : 0;
  const totalPortfolioUsd =
    xlmUsdNumeric !== null
      ? `$${(xlmUsdNumeric + rawUsdc + eurcUsdNumeric).toLocaleString(undefined, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2
        })}`
      : `${rawXlm.toLocaleString()} XLM`;

  const xlmUsdFormatted =
    xlmUsdNumeric !== null
      ? `$${xlmUsdNumeric.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : 'Live Feed';
  const usdcUsdFormatted = `$${rawUsdc.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const currentBaseFee = networkStats?.gasPrice?.current || 100;

  const computeEstimatedSwap = (amt, from, to) => {
    const n = parseFloat(amt || 0);
    if (!n || from === to) return n.toFixed(2);
    if (!xlmPrice) return '—';
    if (from === 'XLM' && to === 'USDC') return (n * xlmPrice).toFixed(2);
    if (from === 'USDC' && to === 'XLM') return (n / xlmPrice).toFixed(2);
    if (from === 'XLM' && to === 'EURC' && eurcPrice) return ((n * xlmPrice) / eurcPrice).toFixed(2);
    if (from === 'EURC' && to === 'XLM' && eurcPrice) return ((n * eurcPrice) / xlmPrice).toFixed(2);
    if (from === 'USDC' && to === 'EURC' && eurcPrice) return (n / eurcPrice).toFixed(2);
    if (from === 'EURC' && to === 'USDC' && eurcPrice) return (n * eurcPrice).toFixed(2);
    return n.toFixed(2);
  };

  return (
    <div className="w-full space-y-5">
      {/* Unlinked Wallet Prompt Banner (only shown when no account is linked) */}
      {!state.isConnected && (
        <div className="p-4 sm:p-5 rounded-3xl bg-[#141916] border border-[#B9F046]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono font-bold text-[#B9F046] uppercase mb-0.5">
              No Stellar Account Linked
            </div>
            <p className="text-xs sm:text-sm text-[#8E9893]">
              Choose Freighter, xBull, link an existing G... address, or test with Sandbox inside the wallet selector.
            </p>
          </div>
          <button
            type="button"
            onClick={openWalletModal}
            className="px-5 py-2.5 rounded-xl bg-[#B9F046] hover:bg-[#C8F75D] text-[#090C0B] text-xs font-extrabold whitespace-nowrap shadow-md shadow-[#B9F046]/20"
          >
            Connect Wallet
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 📱 MOBILE VIEW: MODELED DIRECTLY ON PAXFUL (IMAGE 2)                      */}
      {/* ========================================================================= */}
      <div className="block lg:hidden space-y-5">
        {/* Total Balance Hero Header */}
        <div className="text-center pt-2 pb-1 space-y-1">
          <div className="flex items-center justify-center space-x-1.5">
            <span className="text-xs text-[#8E9893] font-medium tracking-wide">Stellar Balance</span>
            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/25">
              TESTNET
            </span>
          </div>
          <div className="text-4xl font-black text-white font-mono tracking-tight">
            {rawXlm.toLocaleString()} <span className="text-sm font-bold text-[#B9F046]">XLM</span>
          </div>
          <div className="flex items-center justify-center space-x-1.5 text-xs">
            <span className="text-[#8E9893] font-mono">
              {xlmUsdNumeric !== null ? `≈ ${totalPortfolioUsd} est. market eq. ($0 real value)` : 'Testnet Play Funds'}
            </span>
            {xlmChange && (
              <span className={`font-bold ${xlmIsPositive ? 'text-[#B9F046]' : 'text-red-400'}`}>
                &bull; {xlmChange}
              </span>
            )}
          </div>

          {/* Glowing Mini Sparkline underneath */}
          <div className="py-2 flex justify-center">
            <svg width="220" height="40" viewBox="0 0 220 40" className="overflow-visible">
              <defs>
                <linearGradient id="mobileGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#B9F046" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#B9F046" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              <path
                d="M 0 30 Q 30 10, 60 22 T 120 15 T 170 8 T 220 12 L 220 40 L 0 40 Z"
                fill="url(#mobileGrad)"
              />
              <path
                d="M 0 30 Q 30 10, 60 22 T 120 15 T 170 8 T 220 12"
                fill="none"
                stroke="#B9F046"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </div>

          {/* Timeframe selector pills (1h, 1d, 1w, 1m, 1y, All) */}
          <div className="flex items-center justify-center space-x-1.5 pt-1">
            {['1h', '1d', '1w', '1m', '1y', 'All'].map((tf) => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`text-[11px] font-bold px-2.5 py-1 rounded-full transition-all ${
                  timeframe === tf
                    ? 'bg-[#1C231F] text-[#B9F046] border border-[#B9F046]/30'
                    : 'text-[#8E9893] hover:text-white'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>

        {/* 4 Iconic Circular Neon Lime Action Buttons (Image 2) */}
        <div className="grid grid-cols-4 gap-2 pt-1 pb-2">
          {/* Send / Intent */}
          <Link to="/create-intent" className="flex flex-col items-center group">
            <div className="action-circle-btn">
              <ArrowUpRight className="w-6 h-6 stroke-[2.5]" />
            </div>
            <span className="text-[11px] font-bold text-gray-200 mt-2">Send</span>
          </Link>

          {/* Receive / Faucet */}
          <button onClick={handleFaucet} disabled={funding} className="flex flex-col items-center group">
            <div className="action-circle-btn">
              <ArrowDownLeft className="w-6 h-6 stroke-[2.5]" />
            </div>
            <span className="text-[11px] font-bold text-gray-200 mt-2">{funding ? 'Claiming' : 'Receive'}</span>
          </button>

          {/* Convert / Swap Path (Opens Paxful Mobile Convert Screen) */}
          <button onClick={() => setShowConvertModal(true)} className="flex flex-col items-center group">
            <div className="action-circle-btn">
              <RefreshCw className="w-5 h-5 stroke-[2.5]" />
            </div>
            <span className="text-[11px] font-bold text-gray-200 mt-2">Convert</span>
          </button>

          {/* Swarm Radar */}
          <Link to="/analytics" className="flex flex-col items-center group">
            <div className="action-circle-btn">
              <Zap className="w-6 h-6 stroke-[2.5]" />
            </div>
            <span className="text-[11px] font-bold text-gray-200 mt-2">Swarm</span>
          </Link>
        </div>

        {/* Notification Insight Banner */}
        <div className="p-3.5 rounded-2xl bg-[#141916] border border-white/[0.06] flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-full bg-[#B9F046]/10 flex items-center justify-center text-[#B9F046]">
              <Cpu className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-bold text-white block">25 AI Micro-Bots Active</span>
              <span className="text-[10px] text-[#8E9893]">
                Stellar Base Fee: {currentBaseFee} Stroops (~{(currentBaseFee / 10000000).toFixed(5)} XLM)
              </span>
            </div>
          </div>
          <span className="text-xs font-mono font-bold text-[#B9F046]">
            {analytics.averageConfidence > 0 ? `${analytics.averageConfidence}%` : 'LIVE'}
          </span>
        </div>

        {/* Segmented Tab Bar */}
        <div className="flex rounded-2xl bg-[#111513] p-1 border border-white/[0.04]">
          <button
            onClick={() => setActiveTab('assets')}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
              activeTab === 'assets' ? 'bg-[#1C231F] text-[#B9F046] shadow' : 'text-[#8E9893]'
            }`}
          >
            My Assets
          </button>
          <button
            onClick={() => setActiveTab('intents')}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
              activeTab === 'intents' ? 'bg-[#1C231F] text-[#B9F046] shadow' : 'text-[#8E9893]'
            }`}
          >
            Active Intents ({recentIntents.filter(i => i.status === 'pending').length})
          </button>
        </div>

        {/* Tab 1: Stellar Assets */}
        {activeTab === 'assets' && (
          <div className="space-y-2.5">
            {/* XLM */}
            <div className="p-3.5 rounded-2xl bg-[#141916] border border-white/[0.05] flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-[#1E2622] flex items-center justify-center text-white font-bold text-xs border border-white/10">
                  <Coins className="w-5 h-5 text-[#B9F046]" />
                </div>
                <div>
                  <span className="font-bold text-sm text-white block">Stellar Lumens</span>
                  <span className="text-xs text-[#8E9893] font-mono">
                    XLM &bull; {xlmPrice ? `$${xlmPrice.toFixed(4)}` : 'Live Horizon'}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <span className="font-mono font-bold text-sm text-white block">{rawXlm.toLocaleString()} XLM</span>
                <span className={`text-xs font-semibold ${xlmIsPositive ? 'text-[#B9F046]' : 'text-red-400'}`}>
                  {xlmChange || 'Native'}
                </span>
              </div>
            </div>

            {/* USDC on Stellar */}
            <div className="p-3.5 rounded-2xl bg-[#141916] border border-white/[0.05] flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-[#1E2622] flex items-center justify-center text-white font-bold text-xs border border-white/10">
                  <span className="text-teal-400 font-extrabold text-xs">$</span>
                </div>
                <div>
                  <span className="font-bold text-sm text-white block">USD Coin</span>
                  <span className="text-xs text-[#8E9893] font-mono">USDC &bull; $1.00</span>
                </div>
              </div>
              <div className="text-right">
                <span className="font-mono font-bold text-sm text-white block">
                  {rawUsdc.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDC
                </span>
                {usdcTrustlineActive ? (
                  <span className="text-xs text-[#B9F046] font-semibold">Trustline Active</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleEnableTrustline('USDC')}
                    disabled={enablingTrustline === 'USDC'}
                    className="mt-1 px-2.5 py-1 rounded-lg bg-[#B9F046]/15 hover:bg-[#B9F046]/25 border border-[#B9F046]/30 text-[#B9F046] text-[11px] font-bold transition-all disabled:opacity-50"
                  >
                    {enablingTrustline === 'USDC' ? 'Enabling...' : 'Enable Trustline'}
                  </button>
                )}
              </div>
            </div>

            {/* EURC on Stellar */}
            <div className="p-3.5 rounded-2xl bg-[#141916] border border-white/[0.05] flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-[#1E2622] flex items-center justify-center text-white font-bold text-xs border border-white/10">
                  <span className="text-blue-400 font-extrabold text-xs">€</span>
                </div>
                <div>
                  <span className="font-bold text-sm text-white block">Euro Coin</span>
                  <span className="text-xs text-[#8E9893] font-mono">
                    EURC &bull; {eurcPrice ? `$${eurcPrice.toFixed(2)}` : 'Stellar Anchor'}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <span className="font-mono font-bold text-sm text-white block">
                  {rawEurc.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EURC
                </span>
                {eurcTrustlineActive ? (
                  <span className="text-xs text-[#B9F046] font-semibold">Trustline Active</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleEnableTrustline('EURC')}
                    disabled={enablingTrustline === 'EURC'}
                    className="mt-1 px-2.5 py-1 rounded-lg bg-[#B9F046]/15 hover:bg-[#B9F046]/25 border border-[#B9F046]/30 text-[#B9F046] text-[11px] font-bold transition-all disabled:opacity-50"
                  >
                    {enablingTrustline === 'EURC' ? 'Enabling...' : 'Enable Trustline'}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Active Intents */}
        {activeTab === 'intents' && (
          <div className="space-y-2.5">
            {recentIntents.map((intent) => (
              <div key={intent.id} className="p-3.5 rounded-2xl bg-[#141916] border border-white/[0.05] space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#1C231F] flex items-center justify-center text-[#B9F046] font-bold text-xs">
                      {intent.token || 'XLM'}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white font-mono">
                        {intent.amount} {intent.token || 'XLM'}
                      </div>
                      <div className="text-[11px] text-[#8E9893]">
                        To: {formatShortAddress(intent.receiver)}
                      </div>
                    </div>
                  </div>

                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    intent.status === 'executed'
                      ? 'bg-[#B9F046]/20 text-[#B9F046]'
                      : intent.status === 'pending'
                      ? 'bg-amber-400/20 text-amber-400'
                      : 'bg-red-400/20 text-red-400'
                  }`}>
                    {intent.status?.toUpperCase()}
                  </span>
                </div>

                {intent.status === 'pending' && (
                  <div className="flex justify-end pt-1">
                    <button
                      onClick={() => handleQuickExecute(intent.id)}
                      disabled={executingId === intent.id}
                      className="px-3.5 py-1.5 rounded-xl bg-[#B9F046] text-[#090C0B] font-extrabold text-xs flex items-center space-x-1"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>{executingId === intent.id ? 'Settling...' : 'Trigger Settle'}</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* ========================================================================= */}
        {/* 📱 PAXFUL MOBILE CONVERT & KEYPAD MODAL (MODELED EXACTLY ON IMAGE 2)      */}
        {/* ========================================================================= */}
        {showConvertModal && (
          <div className="fixed inset-0 z-50 bg-[#090C0B] flex flex-col justify-between p-5 animate-fade-in safe-area-bottom">
            {/* Header */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <button
                  onClick={() => setShowConvertModal(false)}
                  className="w-10 h-10 rounded-full bg-[#141916] border border-white/10 flex items-center justify-center text-white"
                >
                  <ChevronLeft className="w-6 h-6 stroke-[2.5]" />
                </button>
                <h3 className="text-lg font-black text-white">Convert</h3>
                <div className="w-10"></div>
              </div>

              {/* SDEX Live Rate pill */}
              <div className="text-center mb-5">
                <span className="text-xs text-[#8E9893] font-mono bg-[#141916] px-3 py-1 rounded-full border border-white/5">
                  1 {convertFrom} ≈ {computeEstimatedSwap('1', convertFrom, convertTo)} {convertTo}
                </span>
              </div>

              {/* FROM Card */}
              <div className="p-4 rounded-2xl bg-[#141916] border border-white/[0.06] mb-3">
                <div className="flex justify-between items-center text-xs text-[#8E9893] mb-1">
                  <span>From</span>
                  <span>
                    Balance: {(convertFrom === 'XLM' ? rawXlm : convertFrom === 'USDC' ? rawUsdc : rawEurc).toLocaleString()} {convertFrom}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <div className="flex items-center space-x-2">
                    <div className="w-8 h-8 rounded-xl bg-[#B9F046] text-[#090C0B] font-black flex items-center justify-center text-sm">
                      {convertFrom === 'XLM' ? 'X' : '$'}
                    </div>
                    <select
                      value={convertFrom}
                      onChange={(e) => setConvertFrom(e.target.value)}
                      className="bg-transparent text-white font-black text-base outline-none cursor-pointer"
                    >
                      <option value="XLM" className="bg-[#141916]">XLM</option>
                      <option value="USDC" className="bg-[#141916]">USDC</option>
                    </select>
                  </div>
                  <div className="text-2xl font-black text-white font-mono">{keypadAmount}</div>
                </div>
              </div>

              {/* Swap Button */}
              <div className="flex justify-center -my-2 relative z-10">
                <button
                  onClick={() => {
                    const temp = convertFrom;
                    setConvertFrom(convertTo);
                    setConvertTo(temp);
                  }}
                  className="w-9 h-9 rounded-full bg-[#1C231F] border border-white/10 flex items-center justify-center text-[#B9F046] active:scale-95 transition-transform shadow-lg"
                >
                  <ArrowRightLeft className="w-4 h-4" />
                </button>
              </div>

              {/* TO Card */}
              <div className="p-4 rounded-2xl bg-[#141916] border border-white/[0.06]">
                <div className="flex justify-between items-center text-xs text-[#8E9893] mb-1">
                  <span>To</span>
                  <span>Estimated Output</span>
                </div>
                <div className="flex justify-between items-center">
                  <div className="flex items-center space-x-2">
                    <div className="w-8 h-8 rounded-xl bg-teal-400 text-[#090C0B] font-black flex items-center justify-center text-sm">
                      {convertTo === 'USDC' ? '$' : 'X'}
                    </div>
                    <select
                      value={convertTo}
                      onChange={(e) => setConvertTo(e.target.value)}
                      className="bg-transparent text-white font-black text-base outline-none cursor-pointer"
                    >
                      <option value="USDC" className="bg-[#141916]">USDC</option>
                      <option value="XLM" className="bg-[#141916]">XLM</option>
                      <option value="EURC" className="bg-[#141916]">EURC</option>
                    </select>
                  </div>
                  <div className="text-2xl font-black text-[#B9F046] font-mono">
                    {computeEstimatedSwap(keypadAmount, convertFrom, convertTo)}
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom: Continue Button & Numeric Keypad (Paxful Image 2) */}
            <div className="space-y-4">
              <button
                onClick={handleKeypadConvertSubmit}
                disabled={isSubmittingSwap}
                className="w-full py-4 rounded-2xl bg-[#B9F046] active:bg-[#C8F75D] text-[#090C0B] font-black text-base shadow-xl shadow-[#B9F046]/25 transition-all"
              >
                {isSubmittingSwap ? 'Executing on SDEX...' : 'Continue'}
              </button>

              {/* Numeric Keypad */}
              <div className="grid grid-cols-3 gap-y-2 gap-x-6 text-center max-w-xs mx-auto py-2">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                  <button
                    key={num}
                    onClick={() => handleKeypadPress(num.toString())}
                    className="py-3 text-2xl font-bold text-white active:bg-white/10 rounded-2xl transition-colors font-mono"
                  >
                    {num}
                  </button>
                ))}
                <button
                  onClick={() => handleKeypadPress('.')}
                  className="py-3 text-2xl font-bold text-white active:bg-white/10 rounded-2xl transition-colors font-mono"
                >
                  .
                </button>
                <button
                  onClick={() => handleKeypadPress('0')}
                  className="py-3 text-2xl font-bold text-white active:bg-white/10 rounded-2xl transition-colors font-mono"
                >
                  0
                </button>
                <button
                  onClick={() => handleKeypadPress('back')}
                  className="py-3 flex items-center justify-center text-white active:bg-white/10 rounded-2xl transition-colors"
                >
                  <Delete className="w-6 h-6 text-[#8E9893]" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 💻 DESKTOP VIEW: MODELED DIRECTLY ON CRYPTFY (IMAGE 1)                     */}
      {/* ========================================================================= */}
      <div className="hidden lg:grid grid-cols-12 gap-6 items-start">
        {/* CENTER COLUMN (8 cols): Portfolio Summary & Top Assets / Intents */}
        <div className="col-span-8 space-y-6">
          {/* Portfolio Summary Card (with large glowing chart on right) */}
          <div className="p-6 rounded-3xl bg-[#141916] border border-white/[0.06] relative overflow-hidden">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-bold text-white tracking-wide">Portfolio summary</span>
              <button className="text-[#8E9893] hover:text-white">
                <MoreVertical className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-12 gap-4 items-center">
              {/* Left stats */}
              <div className="col-span-6 space-y-2">
                <div className="flex items-center space-x-2">
                  <span className="text-xs text-[#8E9893]">Stellar Balance</span>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/25">
                    TESTNET (FRIENDLY FAUCET)
                  </span>
                </div>
                <div className="text-4xl font-extrabold text-white tracking-tight font-mono">
                  {rawXlm.toLocaleString()} <span className="text-lg font-bold text-[#B9F046]">XLM</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {xlmChange && (
                    <span className={`px-2 py-0.5 rounded-full font-bold font-mono ${xlmIsPositive ? 'bg-[#B9F046]/15 text-[#B9F046]' : 'bg-red-500/15 text-red-400'}`}>
                      {xlmIsPositive ? '▲' : '▼'} {xlmChange} (24h)
                    </span>
                  )}
                  <span className="text-[#8E9893] font-mono">
                    {xlmUsdNumeric !== null ? `Est. Eq: ${totalPortfolioUsd} ($0 real USD on Testnet)` : 'Testnet Balance'}
                  </span>
                </div>
              </div>

              {/* Right glowing chart (Cryptfy style) */}
              <div className="col-span-6 flex justify-end">
                <svg width="260" height="90" viewBox="0 0 260 90" className="overflow-visible">
                  <defs>
                    <linearGradient id="desktopGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#B9F046" stopOpacity="0.35" />
                      <stop offset="100%" stopColor="#B9F046" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M 0 60 Q 35 25, 70 50 T 140 30 T 200 15 L 260 25 L 260 90 L 0 90 Z"
                    fill="url(#desktopGrad)"
                  />
                  <path
                    d="M 0 60 Q 35 25, 70 50 T 140 30 T 200 15 L 260 25"
                    fill="none"
                    stroke="#B9F046"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  {/* Glowing end node */}
                  <circle cx="200" cy="15" r="5" fill="#B9F046" className="animate-ping opacity-75" />
                  <circle cx="200" cy="15" r="4" fill="#B9F046" />
                </svg>
              </div>
            </div>
          </div>

          {/* Top assets & Active Intents Card */}
          <div className="p-6 rounded-3xl bg-[#141916] border border-white/[0.06] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white tracking-wide">Top Stellar Assets & Intents</h3>
              <Link to="/active-intents" className="text-xs text-[#B9F046] hover:underline font-semibold">
                see all ({recentIntents.length})
              </Link>
            </div>

            {/* Asset Row 1: Stellar XLM */}
            <div className="p-3.5 rounded-2xl bg-[#101412] border border-white/[0.03] flex items-center justify-between hover:border-white/[0.08] transition-all">
              <div className="flex items-center space-x-3 w-48">
                <div className="w-10 h-10 rounded-xl bg-[#18201C] flex items-center justify-center text-[#B9F046] font-bold">
                  <Coins className="w-5 h-5" />
                </div>
                <div>
                  <span className="font-bold text-sm text-white block">Stellar</span>
                  <span className="text-xs text-[#8E9893]">
                    XLM &bull; {xlmPrice ? `$${xlmPrice.toFixed(4)}` : 'Live Horizon'}
                  </span>
                </div>
              </div>

              {/* Holdings */}
              <div className="text-right w-36">
                <span className="font-mono font-bold text-sm text-white block">{rawXlm.toLocaleString()}</span>
                <span className={`text-[11px] font-semibold ${xlmIsPositive ? 'text-[#B9F046]' : 'text-red-400'}`}>
                  {xlmChange || 'Native'}
                </span>
              </div>

              {/* Sparkline Curve */}
              <div className="w-28 flex justify-center">
                <svg width="70" height="24" viewBox="0 0 70 24">
                  <path d="M 0 18 Q 15 5, 35 14 T 70 6" fill="none" stroke="#B9F046" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </div>

              <div className="w-28 text-right">
                <span className="text-xs font-mono text-white">{xlmUsdFormatted}</span>
              </div>
            </div>

            {/* Asset Row 2: USDC */}
            <div className="p-3.5 rounded-2xl bg-[#101412] border border-white/[0.03] flex items-center justify-between hover:border-white/[0.08] transition-all">
              <div className="flex items-center space-x-3 w-48">
                <div className="w-10 h-10 rounded-xl bg-[#18201C] flex items-center justify-center text-teal-400 font-extrabold text-sm">
                  $
                </div>
                <div>
                  <span className="font-bold text-sm text-white block">USD Coin</span>
                  <span className="text-xs text-[#8E9893]">USDC &bull; $1.00</span>
                </div>
              </div>

              <div className="text-right w-36">
                <span className="font-mono font-bold text-sm text-white block">
                  {rawUsdc.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className={`text-[11px] font-semibold ${usdcTrustlineActive ? 'text-[#B9F046]' : 'text-[#8E9893]'}`}>
                  {usdcTrustlineActive ? 'Trustline Active' : 'Missing Trustline'}
                </span>
              </div>

              <div className="w-28 flex justify-center">
                <svg width="70" height="24" viewBox="0 0 70 24">
                  <path d="M 0 12 L 70 12" fill="none" stroke="#8E9893" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </div>

              <div className="w-32 text-right">
                {usdcTrustlineActive ? (
                  <span className="text-xs font-mono text-white">{usdcUsdFormatted}</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleEnableTrustline('USDC')}
                    disabled={enablingTrustline === 'USDC'}
                    className="px-2.5 py-1.5 rounded-lg bg-[#B9F046]/15 hover:bg-[#B9F046]/25 border border-[#B9F046]/30 text-[#B9F046] text-[11px] font-bold transition-all disabled:opacity-50"
                  >
                    {enablingTrustline === 'USDC' ? 'Enabling...' : 'Enable Trustline'}
                  </button>
                )}
              </div>
            </div>

            {/* Asset Row 3: EURC */}
            <div className="p-3.5 rounded-2xl bg-[#101412] border border-white/[0.03] flex items-center justify-between hover:border-white/[0.08] transition-all">
              <div className="flex items-center space-x-3 w-48">
                <div className="w-10 h-10 rounded-xl bg-[#18201C] flex items-center justify-center text-blue-400 font-extrabold text-sm">
                  €
                </div>
                <div>
                  <span className="font-bold text-sm text-white block">Euro Coin</span>
                  <span className="text-xs text-[#8E9893]">
                    EURC &bull; {eurcPrice ? `$${eurcPrice.toFixed(2)}` : 'Stellar Anchor'}
                  </span>
                </div>
              </div>

              <div className="text-right w-36">
                <span className="font-mono font-bold text-sm text-white block">
                  {rawEurc.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className={`text-[11px] font-semibold ${eurcTrustlineActive ? 'text-[#B9F046]' : 'text-[#8E9893]'}`}>
                  {eurcTrustlineActive ? 'Trustline Active' : 'Missing Trustline'}
                </span>
              </div>

              <div className="w-28 flex justify-center">
                <svg width="70" height="24" viewBox="0 0 70 24">
                  <path d="M 0 12 L 70 12" fill="none" stroke="#8E9893" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </div>

              <div className="w-32 text-right">
                {eurcTrustlineActive ? (
                  <span className="text-xs font-mono text-white">
                    {eurcPrice ? `$${(rawEurc * eurcPrice).toFixed(2)}` : `${rawEurc.toFixed(2)} EURC`}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleEnableTrustline('EURC')}
                    disabled={enablingTrustline === 'EURC'}
                    className="px-2.5 py-1.5 rounded-lg bg-[#B9F046]/15 hover:bg-[#B9F046]/25 border border-[#B9F046]/30 text-[#B9F046] text-[11px] font-bold transition-all disabled:opacity-50"
                  >
                    {enablingTrustline === 'EURC' ? 'Enabling...' : 'Enable Trustline'}
                  </button>
                )}
              </div>
            </div>

            {/* Active Intents Preview List */}
            <div className="pt-2 space-y-2.5">
              <span className="text-xs font-bold text-[#8E9893] uppercase tracking-wider block">
                Pending Automation Queue
              </span>
              {recentIntents.slice(0, 2).map((intent) => (
                <div key={intent.id} className="p-3 rounded-2xl bg-[#101412] border border-white/[0.04] flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 rounded-lg bg-[#B9F046]/10 text-[#B9F046] flex items-center justify-center font-bold text-xs">
                      {intent.token || 'XLM'}
                    </div>
                    <div>
                      <span className="text-xs font-bold text-white block">
                        Send {intent.amount} {intent.token} ➔ {intent.destToken || intent.token}
                      </span>
                      <span className="text-[10px] text-[#8E9893]">
                        To: {formatShortAddress(intent.receiver)} &bull; Trigger: {intent.conditionType}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      intent.status === 'executed'
                        ? 'bg-[#B9F046]/20 text-[#B9F046]'
                        : 'bg-amber-400/20 text-amber-400'
                    }`}>
                      {intent.status?.toUpperCase()}
                    </span>
                    {intent.status === 'pending' && (
                      <button
                        onClick={() => handleQuickExecute(intent.id)}
                        disabled={executingId === intent.id}
                        className="px-2.5 py-1 rounded-lg bg-[#B9F046] text-[#090C0B] font-extrabold text-[11px]"
                      >
                        {executingId === intent.id ? '...' : 'Settle'}
                      </button>
                    )}
                    {intent.status === 'executed' && intent.transactionHash && (
                      <a
                        href={`https://stellar.expert/explorer/testnet/tx/${intent.transactionHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-lg bg-white/[0.05] text-[#B9F046] hover:bg-white/10"
                        title="View on Stellar.Expert"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (4 cols): Swap & Intent Settlement Panel (Image 1 Right Side) */}
        <div className="col-span-4 p-6 rounded-3xl bg-[#141916] border border-white/[0.06] space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-extrabold text-white tracking-tight">Swap & Intent</h3>
            <span className="text-[10px] bg-[#B9F046]/15 text-[#B9F046] px-2 py-0.5 rounded-full font-mono font-bold">
              SDEX LIVE
            </span>
          </div>

          <form onSubmit={handleQuickSwapSubmit} className="space-y-4">
            {/* FROM CARD */}
            <div className="p-4 rounded-2xl bg-[#101412] border border-white/[0.04] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#8E9893] font-semibold">FROM:</span>
                <span className="font-mono text-[11px] text-[#8E9893] bg-black/30 px-2 py-0.5 rounded-full">
                  {formatShortAddress(user.address)}
                </span>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#8E9893]">
                <span>Available: {rawXlm.toLocaleString()}</span>
                <button
                  type="button"
                  onClick={() => setSwapForm({ ...swapForm, amount: rawXlm > 0 ? rawXlm.toString() : '' })}
                  className="text-[#B9F046] font-bold hover:underline"
                >
                  MAX
                </button>
              </div>

              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center space-x-2">
                  <div className="w-7 h-7 rounded-lg bg-[#B9F046] flex items-center justify-center text-[#090C0B] font-bold text-xs">
                    {swapForm.fromAsset === 'XLM' ? 'X' : '$'}
                  </div>
                  <select
                    value={swapForm.fromAsset}
                    onChange={(e) => setSwapForm({ ...swapForm, fromAsset: e.target.value })}
                    className="bg-transparent text-white font-bold text-sm outline-none cursor-pointer"
                  >
                    <option value="XLM" className="bg-[#141916] text-white">XLM</option>
                    <option value="USDC" className="bg-[#141916] text-white">USDC</option>
                  </select>
                </div>

                <input
                  type="number"
                  step="any"
                  value={swapForm.amount}
                  onChange={(e) => setSwapForm({ ...swapForm, amount: e.target.value })}
                  placeholder="0.00"
                  className="w-28 text-right bg-transparent text-xl font-bold font-mono text-white outline-none"
                  required
                />
              </div>
            </div>

            {/* Switch icon */}
            <div className="flex justify-center -my-2 relative z-10">
              <button
                type="button"
                onClick={() => setSwapForm({
                  ...swapForm,
                  fromAsset: swapForm.toAsset,
                  toAsset: swapForm.fromAsset
                })}
                className="w-8 h-8 rounded-full bg-[#18201C] border border-white/10 flex items-center justify-center text-[#B9F046] hover:scale-110 transition-transform"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* TO CARD */}
            <div className="p-4 rounded-2xl bg-[#101412] border border-white/[0.04] space-y-2">
              <div className="space-y-1.5">
                <span className="text-xs text-[#8E9893] font-semibold block">TO (Recipient G...):</span>
                <input
                  type="text"
                  value={swapForm.receiver}
                  onChange={(e) => setSwapForm({ ...swapForm, receiver: e.target.value.trim() })}
                  placeholder="Enter recipient Stellar G... address"
                  className="w-full px-3 py-2 rounded-xl bg-[#161C18] border border-white/[0.06] text-xs font-mono text-white outline-none focus:border-[#B9F046]"
                  required
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#8E9893]">
                <span>You receive / settle:</span>
                <span className="text-[#B9F046]">Est. SDEX rate</span>
              </div>

              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center space-x-2">
                  <div className="w-7 h-7 rounded-lg bg-teal-400 flex items-center justify-center text-[#090C0B] font-bold text-xs">
                    {swapForm.toAsset === 'USDC' ? '$' : 'X'}
                  </div>
                  <select
                    value={swapForm.toAsset}
                    onChange={(e) => setSwapForm({ ...swapForm, toAsset: e.target.value })}
                    className="bg-transparent text-white font-bold text-sm outline-none cursor-pointer"
                  >
                    <option value="USDC" className="bg-[#141916] text-white">USDC</option>
                    <option value="XLM" className="bg-[#141916] text-white">XLM</option>
                    <option value="EURC" className="bg-[#141916] text-white">EURC</option>
                  </select>
                </div>

                <div className="text-xl font-bold font-mono text-white">
                  {computeEstimatedSwap(swapForm.amount, swapForm.fromAsset, swapForm.toAsset)}
                </div>
              </div>
            </div>

            {/* Fee & Rate Summary (Cryptfy style) */}
            <div className="text-xs text-[#8E9893] flex justify-between px-1">
              <span>1 {swapForm.fromAsset} ≈ {computeEstimatedSwap('1', swapForm.fromAsset, swapForm.toAsset)} {swapForm.toAsset}</span>
              <span className="text-white font-mono font-semibold">FEE: {currentBaseFee} Stroops</span>
            </div>

            {/* Confirm Button */}
            <button
              type="submit"
              disabled={isSubmittingSwap}
              className="w-full py-4 rounded-2xl bg-[#B9F046] hover:bg-[#C8F75D] text-[#090C0B] font-extrabold text-base flex items-center justify-center space-x-2 shadow-xl shadow-[#B9F046]/20 transition-all"
            >
              <span>{isSubmittingSwap ? 'Registering Intent...' : 'Confirm Intent / Swap'}</span>
              <ArrowRight className="w-4 h-4 stroke-[3]" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
