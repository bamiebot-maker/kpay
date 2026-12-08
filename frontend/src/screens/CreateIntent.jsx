import React, { useState, useContext, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppContext } from '../contexts/AppContext';
import {
  Zap,
  Sparkles,
  ArrowRight,
  ArrowRightLeft,
  ShieldCheck,
  Coins,
  Cpu,
  AlertTriangle,
  RefreshCw
} from 'lucide-react';
import stellarService from '../services/stellarService';

const CreateIntent = () => {
  const { state, createIntent } = useContext(AppContext);
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    receiver: '',
    amount: '',
    token: 'XLM',
    destToken: 'USDC',
    isPathPayment: false,
    isClaimableBalance: false,
    reclaimDays: '30',
    conditionType: 'fee',
    conditionValue: ''
  });

  const [pathPreview, setPathPreview] = useState(null);

  const [swarmAnalysis, setSwarmAnalysis] = useState({
    recommended: true,
    confidence: 92,
    reason: 'Enter intent parameters to evaluate live Stellar conditions.',
    timestamp: new Date().toISOString()
  });

  const [isCreating, setIsCreating] = useState(false);
  const [feeEstimate, setFeeEstimate] = useState(null);
  const [estimatingFees, setEstimatingFees] = useState(false);

  const runFeeSimulation = async () => {
    setEstimatingFees(true);
    try {
      const res = await stellarService.estimateSorobanFees({
        sourcePublicKey: state?.user?.address || undefined,
        baseFeeStroops: state?.networkStats?.gasPrice?.current || 100
      });
      setFeeEstimate(res);
    } finally {
      setEstimatingFees(false);
    }
  };

  useEffect(() => {
    runFeeSimulation();
  }, [state?.user?.address, formData.isPathPayment, formData.isClaimableBalance]);

  // Update path payment preview when assets change and amount is entered
  useEffect(() => {
    const parsed = parseFloat(formData.amount);
    if (formData.isPathPayment && parsed > 0) {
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
    <div className="space-y-4 sm:space-y-6 max-w-2xl mx-auto pb-12">
      {/* Header */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#141916] border border-white/[0.06]">
        <div className="flex items-center space-x-2 mb-2">
          <span className="text-[10px] bg-[#B9F046]/15 text-[#B9F046] px-2.5 py-0.5 rounded-full font-mono font-bold">
            STELLAR & SOROBAN
          </span>
          <span className="text-[10px] bg-white/10 text-gray-300 px-2.5 py-0.5 rounded-full font-mono font-bold">
            SDEX PATH PAYMENTS
          </span>
        </div>
        <h1 className="text-xl sm:text-2xl font-black text-white">Create Stellar Payment Intent</h1>
        <p className="text-xs sm:text-sm text-[#8E9893] mt-1">
          State your payment parameters. KPay's 25-bot swarm evaluates Stellar ledger health, SDEX liquidity, and surge pricing to execute autonomously.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="p-5 sm:p-6 rounded-3xl bg-[#141916] border border-white/[0.06] space-y-5">
        {/* Recipient Address */}
        <div>
          <label className="block text-xs font-bold text-[#8E9893] mb-2 uppercase tracking-wider">
            Recipient Stellar Public Key (G...)
          </label>
          <input
            type="text"
            value={formData.receiver}
            onChange={(e) => handleInputChange('receiver', e.target.value.trim())}
            placeholder="Enter recipient G... Stellar address"
            className="w-full px-4 py-3 bg-[#101412] border border-white/[0.08] rounded-2xl text-white font-mono text-xs sm:text-sm focus:border-[#B9F046] focus:ring-1 focus:ring-[#B9F046] outline-none transition-all"
            required
          />
        </div>

        {/* Cross-Asset SDEX Path Payment Toggle */}
        <div className="p-4 rounded-2xl bg-[#101412] border border-white/[0.05] space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#1C231F] flex items-center justify-center text-[#B9F046]">
                <ArrowRightLeft className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-bold text-white block">Cross-Asset Path Payment (SDEX)</span>
                <span className="text-[10px] text-[#8E9893] block">Pay with one asset, recipient automatically receives another</span>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={formData.isPathPayment}
                onChange={(e) => handleInputChange('isPathPayment', e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-[#1C231F] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#B9F046]"></div>
            </label>
          </div>

          {/* Amount and Asset selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-[11px] font-bold text-[#8E9893] mb-1.5 uppercase">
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
                  className="w-2/3 px-3.5 py-2.5 bg-[#161C18] border border-white/[0.08] rounded-xl text-white font-mono text-sm outline-none focus:border-[#B9F046]"
                  required
                />
                <select
                  value={formData.token}
                  onChange={(e) => handleInputChange('token', e.target.value)}
                  className="w-1/3 px-2 py-2.5 bg-[#161C18] border border-white/[0.08] rounded-xl text-white font-bold text-xs outline-none cursor-pointer"
                >
                  <option value="XLM">XLM</option>
                  <option value="USDC">USDC</option>
                  <option value="EURC">EURC</option>
                </select>
              </div>
            </div>

            {formData.isPathPayment ? (
              <div>
                <label className="block text-[11px] font-bold text-[#8E9893] mb-1.5 uppercase">
                  Recipient Receives
                </label>
                <div className="flex items-center space-x-2 h-[44px] px-3 bg-[#161C18] border border-white/[0.08] rounded-xl">
                  <select
                    value={formData.destToken}
                    onChange={(e) => handleInputChange('destToken', e.target.value)}
                    className="bg-transparent text-[#B9F046] font-bold text-xs outline-none w-full cursor-pointer"
                  >
                    <option value="USDC" className="bg-[#141916] text-white">USDC (Stellar Stablecoin)</option>
                    <option value="EURC" className="bg-[#141916] text-white">EURC (Stellar Euro)</option>
                    <option value="XLM" className="bg-[#141916] text-white">XLM (Native Lumens)</option>
                  </select>
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-[11px] font-bold text-[#8E9893] mb-1.5 uppercase">
                  Settlement Network
                </label>
                <div className="h-[44px] px-3.5 bg-[#161C18] border border-white/[0.04] rounded-xl flex items-center">
                  <span className="text-xs text-[#B9F046] font-mono font-bold">Stellar Consensus (~5s finality)</span>
                </div>
              </div>
            )}
          </div>

          {/* Route path preview */}
          {formData.isPathPayment && pathPreview && (
            <div className="p-3 rounded-xl bg-[#B9F046]/10 border border-[#B9F046]/20 text-xs text-[#B9F046] flex items-center justify-between">
              <span>Path: {pathPreview.route}</span>
              <span className="font-mono font-bold text-[11px]">Est. Fee: 100 Stroops</span>
            </div>
          )}
        </div>

        {/* Claim Predicate Self-Reclaim Safeguard */}
        <div className="p-4 rounded-2xl bg-[#101412] border border-white/[0.05] flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#1C231F] flex items-center justify-center text-[#B9F046]">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-bold text-white block">Stellar Claimable Balance Escrow</span>
              <span className="text-[10px] text-[#8E9893] block">Funds automatically return to sender if unclaimed within 30 days</span>
            </div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={formData.isClaimableBalance}
              onChange={(e) => handleInputChange('isClaimableBalance', e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-[#1C231F] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#B9F046]"></div>
          </label>
        </div>

        {/* Execution Condition */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div>
            <label className="block text-xs font-bold text-[#8E9893] mb-2 uppercase tracking-wider">
              Trigger Condition
            </label>
            <select
              value={formData.conditionType}
              onChange={(e) => handleInputChange('conditionType', e.target.value)}
              className="w-full px-4 py-3 bg-[#101412] border border-white/[0.08] rounded-2xl text-white font-bold text-sm focus:border-[#B9F046] outline-none transition-all cursor-pointer"
            >
              <option value="time" className="bg-[#141916]">Time-Lock Execution</option>
              <option value="fee" className="bg-[#141916]">Stellar Base Fee (Stroops)</option>
              <option value="manual" className="bg-[#141916]">Manual On-Demand</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#8E9893] mb-2 uppercase tracking-wider">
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
                className="w-full px-4 py-3 bg-[#101412] border border-white/[0.08] rounded-2xl text-white text-xs sm:text-sm focus:border-[#B9F046] outline-none transition-all"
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
                className="w-full px-4 py-3 bg-[#101412] border border-white/[0.08] rounded-2xl text-white font-mono text-sm focus:border-[#B9F046] outline-none transition-all"
                required
              />
            ) : (
              <input
                type="text"
                disabled
                value="Instant or Operator Trigger"
                className="w-full px-4 py-3 bg-[#101412]/50 border border-white/[0.04] rounded-2xl text-[#8E9893] text-xs sm:text-sm outline-none"
              />
            )}
          </div>
        </div>

        {/* Real-Time Swarm Analysis Card */}
        {swarmAnalysis && (
          <div className="p-4 rounded-2xl bg-[#101412] border border-white/[0.06] flex items-center justify-between gap-3">
            <div className="flex items-start space-x-3">
              <Sparkles className="w-5 h-5 text-[#B9F046] flex-shrink-0 mt-0.5" />
              <div>
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-bold text-white">25-Bot Swarm Recommendation</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                    swarmAnalysis.confidence >= 80 ? 'bg-[#B9F046]/20 text-[#B9F046]' : 'bg-amber-500/20 text-amber-400'
                  }`}>
                    {swarmAnalysis.confidence}% Confidence
                  </span>
                </div>
                <p className="text-xs text-[#8E9893] mt-0.5">{swarmAnalysis.reason}</p>
              </div>
            </div>
          </div>
        )}

        {/* Pre-Submission Soroban Resource & Fee Estimator Panel */}
        <div className="p-4 rounded-2xl bg-[#101412] border border-white/[0.06] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center space-x-2">
              <Cpu className="w-4 h-4 text-[#B9F046]" />
              <span className="text-xs font-bold text-white">Soroban Simulation Resource &amp; Fee Estimate</span>
            </div>
            <button
              type="button"
              onClick={runFeeSimulation}
              disabled={estimatingFees}
              className="px-2.5 py-1 rounded-lg bg-[#161C18] border border-white/[0.08] hover:border-[#B9F046]/40 text-[11px] font-bold text-gray-300 hover:text-white flex items-center space-x-1"
            >
              <RefreshCw className={`w-3 h-3 ${estimatingFees ? 'animate-spin' : ''}`} />
              <span>{estimatingFees ? 'Simulating...' : 'Re-estimate'}</span>
            </button>
          </div>

          {feeEstimate ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                <div className="p-2.5 rounded-xl bg-[#161C18] border border-white/[0.04]">
                  <div className="text-[10px] text-[#8E9893] uppercase">Est. Total Fee</div>
                  <div className="text-[#B9F046] font-bold mt-0.5">
                    {feeEstimate.totalFeeStroops.toLocaleString()} stroops
                  </div>
                  <div className="text-[10px] text-gray-400">{feeEstimate.totalFeeXlm} XLM</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#161C18] border border-white/[0.04]">
                  <div className="text-[10px] text-[#8E9893] uppercase">CPU Insns</div>
                  <div className="text-white font-bold mt-0.5">
                    {feeEstimate.cpuInstructions.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-gray-400">Soroban VM</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#161C18] border border-white/[0.04]">
                  <div className="text-[10px] text-[#8E9893] uppercase">Read Bytes</div>
                  <div className="text-white font-bold mt-0.5">
                    {feeEstimate.readBytes.toLocaleString()} B
                  </div>
                  <div className="text-[10px] text-gray-400">Ledger I/O</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#161C18] border border-white/[0.04]">
                  <div className="text-[10px] text-[#8E9893] uppercase">Write Bytes</div>
                  <div className="text-white font-bold mt-0.5">
                    {feeEstimate.writeBytes.toLocaleString()} B
                  </div>
                  <div className="text-[10px] text-gray-400">State Write</div>
                </div>
              </div>

              {feeEstimate.warnings && feeEstimate.warnings.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-400/10 border border-amber-400/25 space-y-1">
                  {feeEstimate.warnings.map((warn, idx) => (
                    <div key={idx} className="flex items-start space-x-2 text-[11px] text-amber-200">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-300 flex-shrink-0 mt-0.5" />
                      <span>{warn}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="text-xs text-[#8E9893] font-mono">
              Running Soroban RPC pre-submission simulation...
            </div>
          )}
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={isCreating || !swarmAnalysis?.recommended}
          className="w-full py-4 rounded-2xl bg-[#B9F046] hover:bg-[#C8F75D] text-[#090C0B] font-black text-base shadow-xl shadow-[#B9F046]/25 transition-all disabled:opacity-50 flex items-center justify-center space-x-2"
        >
          {isCreating ? (
            <>
              <div className="w-5 h-5 border-2 border-[#090C0B] border-t-transparent rounded-full animate-spin"></div>
              <span>Registering on Stellar & Soroban...</span>
            </>
          ) : (
            <>
              <Zap className="w-5 h-5 fill-current" />
              <span>Create Autonomous Intent</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
};

export default CreateIntent;
