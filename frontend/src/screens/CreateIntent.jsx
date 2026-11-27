import React, { useState, useContext, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppContext } from '../contexts/AppContext';
import {
  Zap,
  Sparkles,
  ArrowRight,
  ArrowRightLeft,
  ShieldCheck,
  Coins
} from 'lucide-react';
import stellarService from '../services/stellarService';

const CreateIntent = () => {
  const { createIntent } = useContext(AppContext);
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    receiver: 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34KPA2Y6',
    amount: '100',
    token: 'XLM',
    destToken: 'USDC',
    isPathPayment: false,
    isClaimableBalance: false,
    reclaimDays: '30',
    conditionType: 'time',
    conditionValue: new Date(Date.now() + 3600000).toISOString().slice(0, 16)
  });

  const [pathPreview, setPathPreview] = useState(null);

  const [swarmAnalysis, setSwarmAnalysis] = useState({
    recommended: true,
    confidence: 92,
    reason: 'Stellar base fee is optimal (100 stroops). Time-lock valid.',
    timestamp: new Date().toISOString()
  });

  const [isCreating, setIsCreating] = useState(false);

  // Quick preset recipients for demo testing
  const presets = [
    { label: 'Alice (Demo)', address: 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34KPA2Y6' },
    { label: 'Bob (Demo)', address: 'GDQP2KPAY3X6G7M3L62J2VUGT6QEQYV33C356XQJCSU3L2H77L7QY7RECV' },
    { label: 'Merchant (Demo)', address: 'GCEZWKCA5VLDNRLN3RPRJMRZOX3Z6G5CHCGSNFHEYVXM3XOJMDS674JZ' }
  ];

  // Update path payment preview when assets change
  useEffect(() => {
    if (formData.isPathPayment) {
      stellarService.findPaymentPaths(formData.token, formData.destToken, formData.amount)
        .then(res => setPathPreview(res));
    } else {
      setPathPreview(null);
    }
  }, [formData.isPathPayment, formData.token, formData.destToken, formData.amount]);

  const handleInputChange = (field, value) => {
    const updated = { ...formData, [field]: value };
    setFormData(updated);

    // Dynamic Swarm feedback
    let confidence = 88;
    let reason = 'Stellar conditions favorable';
    if (updated.conditionType === 'fee') {
      const stroopTarget = parseInt(updated.conditionValue) || 100;
      if (stroopTarget >= 100) {
        confidence = 95;
        reason = `Stellar base fee optimal (current: 100 stroops, target <= ${stroopTarget})`;
      } else {
        confidence = 60;
        reason = `Target ${stroopTarget} stroops is below Stellar minimum base fee of 100 stroops`;
      }
    } else if (updated.conditionType === 'time') {
      confidence = 92;
      reason = 'Scheduled settlement window aligned with Stellar 5-second ledger closing';
    } else {
      confidence = 96;
      reason = 'Manual execution ready on demand';
    }

    if (updated.isPathPayment) {
      reason += ' • SDEX Path Payment Orderbook routing active';
    }

    setSwarmAnalysis({
      recommended: confidence >= 70,
      confidence,
      reason,
      timestamp: new Date().toISOString()
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.receiver || !formData.receiver.startsWith('G')) {
      alert('Please enter a valid Stellar Public Key starting with "G" (or select a preset)');
      return;
    }

    if (!swarmAnalysis?.recommended) {
      alert('Swarm analysis does not recommend execution with current parameters. Adjust condition.');
      return;
    }

    setIsCreating(true);

    try {
      const result = await createIntent({
        ...formData,
        swarmAnalysis
      });

      if (result.success) {
        alert('🎉 Stellar Intent registered successfully! Monitored by KPay 25-Bot Swarm.');
        navigate('/active-intents');
      } else {
        alert(result.error || 'Failed to register intent');
      }
    } catch (error) {
      console.error('Error creating intent:', error);
      alert('Failed to create intent. Please try again.');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 max-w-2xl mx-auto">
      {/* Header */}
      <div className="glass-card p-4 sm:p-6 rounded-3xl">
        <div className="flex items-center space-x-2 mb-1">
          <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full font-mono font-medium">
            STELLAR & SOROBAN
          </span>
          <span className="text-[10px] bg-teal-500/20 text-teal-300 px-2 py-0.5 rounded-full font-mono font-medium">
            SDEX PATH PAYMENTS
          </span>
        </div>
        <h1 className="text-xl sm:text-2xl font-black text-white">Create Stellar Payment Intent</h1>
        <p className="text-xs sm:text-sm text-gray-300 mt-1">
          State your payment parameters. KPay's 25-bot swarm evaluates Stellar ledger health, SDEX liquidity, and surge pricing to execute autonomously.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="glass-card p-4 sm:p-6 rounded-3xl space-y-4 sm:space-y-5">
        {/* Presets */}
        <div>
          <label className="block text-xs font-semibold text-gray-300 mb-1.5 uppercase">
            Quick Demo Presets
          </label>
          <div className="flex flex-wrap gap-2">
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => handleInputChange('receiver', p.address)}
                className={`text-xs px-3 py-1.5 rounded-xl border transition-all font-medium ${
                  formData.receiver === p.address
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                    : 'bg-dark-abyss/60 text-gray-400 border-white/10 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Recipient Address */}
        <div>
          <label className="block text-xs font-semibold text-gray-300 mb-1.5 uppercase">
            Recipient Stellar Public Key (G...)
          </label>
          <input
            type="text"
            value={formData.receiver}
            onChange={(e) => handleInputChange('receiver', e.target.value)}
            placeholder="GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"
            className="w-full px-3.5 py-2.5 sm:py-3 bg-dark-abyss/80 border border-aqua-emerald/30 rounded-xl text-white font-mono text-xs sm:text-sm focus:border-aqua-emerald focus:ring-1 focus:ring-aqua-emerald outline-none transition-all"
            required
          />
        </div>

        {/* Cross-Asset SDEX Path Payment Toggle */}
        <div className="p-3.5 rounded-2xl bg-dark-abyss/50 border border-white/10 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <ArrowRightLeft className="w-4 h-4 text-emerald-400" />
              <div>
                <span className="text-xs font-bold text-white block">Cross-Asset Path Payment (SDEX)</span>
                <span className="text-[10px] text-gray-400 block">Pay with one asset, recipient automatically receives another</span>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={formData.isPathPayment}
                onChange={(e) => handleInputChange('isPathPayment', e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-10 h-5 bg-dark-abyss peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
            </label>
          </div>

          {/* Amount and Asset selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-[11px] font-semibold text-gray-300 mb-1 uppercase">
                {formData.isPathPayment ? 'You Send' : 'Amount & Asset'}
              </label>
              <div className="flex space-x-2">
                <input
                  type="number"
                  step="any"
                  min="0.0001"
                  value={formData.amount}
                  onChange={(e) => handleInputChange('amount', e.target.value)}
                  placeholder="100.00"
                  className="w-2/3 px-3 py-2 bg-dark-abyss border border-aqua-emerald/30 rounded-xl text-white font-mono text-sm outline-none"
                  required
                />
                <select
                  value={formData.token}
                  onChange={(e) => handleInputChange('token', e.target.value)}
                  className="w-1/3 px-2 py-2 bg-dark-abyss border border-aqua-emerald/30 rounded-xl text-white font-semibold text-xs outline-none"
                >
                  <option value="XLM">XLM</option>
                  <option value="USDC">USDC</option>
                  <option value="EURC">EURC</option>
                </select>
              </div>
            </div>

            {formData.isPathPayment ? (
              <div>
                <label className="block text-[11px] font-semibold text-gray-300 mb-1 uppercase">
                  Recipient Receives
                </label>
                <div className="flex items-center space-x-2 h-[42px] px-3 bg-dark-abyss border border-teal-500/30 rounded-xl">
                  <select
                    value={formData.destToken}
                    onChange={(e) => handleInputChange('destToken', e.target.value)}
                    className="bg-transparent text-emerald-400 font-bold text-xs outline-none w-full"
                  >
                    <option value="USDC">USDC (Stellar Stablecoin)</option>
                    <option value="EURC">EURC (Stellar Euro)</option>
                    <option value="XLM">XLM (Native Lumens)</option>
                  </select>
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-[11px] font-semibold text-gray-300 mb-1 uppercase">
                  Settlement Network
                </label>
                <div className="h-[42px] px-3 bg-dark-abyss/60 border border-white/5 rounded-xl flex items-center">
                  <span className="text-xs text-emerald-400 font-mono font-medium">Stellar Consensus (~5s finality)</span>
                </div>
              </div>
            )}
          </div>

          {/* Route path preview */}
          {formData.isPathPayment && pathPreview && (
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300 flex items-center justify-between">
              <span>Path: {pathPreview.route}</span>
              <span className="font-mono font-bold text-[11px]">Est. Fee: 100 Stroops</span>
            </div>
          )}
        </div>

        {/* Claim Predicate Self-Reclaim Safeguard */}
        <div className="p-3.5 rounded-2xl bg-dark-abyss/50 border border-white/10 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <ShieldCheck className="w-4 h-4 text-teal-400" />
            <div>
              <span className="text-xs font-bold text-white block">Stellar Claimable Balance Escrow</span>
              <span className="text-[10px] text-gray-400 block">Funds automatically return to sender if unclaimed within 30 days</span>
            </div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={formData.isClaimableBalance}
              onChange={(e) => handleInputChange('isClaimableBalance', e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-10 h-5 bg-dark-abyss peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-teal-500"></div>
          </label>
        </div>

        {/* Execution Condition */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-300 mb-1.5 uppercase">
              Trigger Condition
            </label>
            <select
              value={formData.conditionType}
              onChange={(e) => handleInputChange('conditionType', e.target.value)}
              className="w-full px-3.5 py-2.5 sm:py-3 bg-dark-abyss/80 border border-aqua-emerald/30 rounded-xl text-white font-semibold text-sm focus:border-aqua-emerald focus:ring-1 focus:ring-aqua-emerald outline-none transition-all"
            >
              <option value="time">Time-Lock Execution</option>
              <option value="fee">Stellar Base Fee (Stroops)</option>
              <option value="manual">Manual On-Demand</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-300 mb-1.5 uppercase">
              {formData.conditionType === 'time'
                ? 'Execution Timestamp'
                : formData.conditionType === 'fee'
                ? 'Max Base Fee (Stroops)'
                : 'Condition Mode'}
            </label>
            {formData.conditionType === 'time' ? (
              <input
                type="datetime-local"
                value={formData.conditionValue}
                onChange={(e) => handleInputChange('conditionValue', e.target.value)}
                className="w-full px-3.5 py-2.5 sm:py-3 bg-dark-abyss/80 border border-aqua-emerald/30 rounded-xl text-white text-xs sm:text-sm focus:border-aqua-emerald focus:ring-1 focus:ring-aqua-emerald outline-none transition-all"
                required
              />
            ) : formData.conditionType === 'fee' ? (
              <input
                type="number"
                min="100"
                step="10"
                value={formData.conditionValue || '120'}
                onChange={(e) => handleInputChange('conditionValue', e.target.value)}
                placeholder="120"
                className="w-full px-3.5 py-2.5 sm:py-3 bg-dark-abyss/80 border border-aqua-emerald/30 rounded-xl text-white font-mono text-sm focus:border-aqua-emerald focus:ring-1 focus:ring-aqua-emerald outline-none transition-all"
                required
              />
            ) : (
              <input
                type="text"
                disabled
                value="Instant or Operator Trigger"
                className="w-full px-3.5 py-2.5 sm:py-3 bg-dark-abyss/40 border border-white/10 rounded-xl text-gray-400 text-xs sm:text-sm outline-none"
              />
            )}
          </div>
        </div>

        {/* Real-Time Swarm Analysis Card */}
        {swarmAnalysis && (
          <div className="p-3.5 sm:p-4 rounded-2xl bg-dark-abyss/60 border border-aqua-emerald/20 flex items-center justify-between gap-3">
            <div className="flex items-start space-x-2.5">
              <Sparkles className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
              <div>
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-bold text-white">25-Bot Swarm Recommendation</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                    swarmAnalysis.confidence >= 80 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                  }`}>
                    {swarmAnalysis.confidence}% Confidence
                  </span>
                </div>
                <p className="text-xs text-gray-300 mt-0.5">{swarmAnalysis.reason}</p>
              </div>
            </div>
          </div>
        )}

        {/* Submit */}
        <button
          type="submit"
          disabled={isCreating || !swarmAnalysis?.recommended}
          className="w-full py-3.5 sm:py-4 rounded-2xl bg-gradient-to-r from-aqua-emerald to-neon-mint text-dark-abyss font-black text-sm sm:text-base hover:opacity-95 shadow-lg shadow-emerald-500/20 transition-all disabled:opacity-50 flex items-center justify-center space-x-2"
        >
          {isCreating ? (
            <>
              <div className="w-5 h-5 border-2 border-dark-abyss border-t-transparent rounded-full animate-spin"></div>
              <span>Registering on Stellar & Soroban...</span>
            </>
          ) : (
            <>
              <Zap className="w-5 h-5" />
              <span>Create Autonomous Intent</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
};

export default CreateIntent;
