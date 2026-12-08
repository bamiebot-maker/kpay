import React, { useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppContext } from '../contexts/AppContext';
import { useToast } from '../contexts/ToastContext';
import { Clock, Play, X, PlusCircle, ExternalLink, Sparkles } from 'lucide-react';

const ActiveIntents = () => {
  const { state, executeIntent, cancelIntent } = useContext(AppContext);
  const toast = useToast();
  const [processingId, setProcessingId] = useState(null);

  const activeIntents = state.recentIntents.filter(intent => intent.status === 'pending');

  const handleExecute = async (intentId) => {
    const confirmed = await toast.confirm({
      title: 'Execute Intent Now',
      message: 'Trigger immediate execution of this intent on Stellar Testnet?',
      confirmLabel: 'Execute Now'
    });
    if (confirmed) {
      setProcessingId(intentId);
      try {
        const result = await executeIntent(intentId);
        if (result.success) {
          toast.success(`Intent confirmed on Stellar Testnet!\nTx: ${result.transactionHash}`);
        } else {
          toast.error(result.error || 'Execution failed');
        }
      } catch (error) {
        console.error('Error executing intent:', error);
        toast.error('Execution failed. Please try again.');
      } finally {
        setProcessingId(null);
      }
    }
  };

  const handleCancel = async (intentId) => {
    const confirmed = await toast.confirm({
      title: 'Cancel Pending Intent',
      message: 'Are you sure you want to cancel this pending payment intent?',
      confirmLabel: 'Cancel Intent',
      tone: 'danger'
    });
    if (confirmed) {
      setProcessingId(intentId);
      try {
        const result = await cancelIntent(intentId);
        if (result.success) {
          toast.info('Intent cancelled.');
        } else {
          toast.error(result.error || 'Failed to cancel');
        }
      } catch (e) {
        toast.error('Failed to cancel');
      } finally {
        setProcessingId(null);
      }
    }
  };

  const formatStellarAddress = (addr) => {
    if (!addr) return 'G...';
    return `${addr.slice(0, 6)}...${addr.slice(-6)}`;
  };

  return (
    <div className="space-y-4 sm:space-y-6 max-w-3xl mx-auto pb-12">
      {/* Header */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#141916] border border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center space-x-2 text-xs text-amber-400 font-mono mb-1">
            <Clock className="w-3.5 h-3.5" />
            <span>PENDING SETTLEMENT QUEUE</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white">Active Payment Intents</h1>
          <p className="text-xs sm:text-sm text-[#8E9893] mt-0.5">
            Monitored by the 25-bot swarm for autonomous Stellar execution.
          </p>
        </div>

        <Link
          to="/create-intent"
          className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-[#B9F046] hover:bg-[#C8F75D] text-[#090C0B] text-xs font-extrabold shadow-md shadow-[#B9F046]/20 transition-all self-start sm:self-auto"
        >
          <PlusCircle className="w-3.5 h-3.5" />
          <span>New Intent</span>
        </Link>
      </div>

      {/* Intents List */}
      <div className="space-y-3">
        {activeIntents.map((intent) => {
          const isBusy = processingId === intent.id;
          return (
            <div
              key={intent.id}
              className="p-5 rounded-2xl bg-[#141916] border border-white/[0.06] hover:border-[#B9F046]/30 transition-all"
            >
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-3">
                <div className="flex items-center space-x-2">
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-400/15 text-amber-400 border border-amber-400/30">
                    PENDING
                  </span>
                  <span className="text-xs text-[#8E9893] font-mono">
                    ID: {intent.id.slice(0, 14)}
                  </span>
                </div>

                {intent.swarmAnalysis && (
                  <div className="flex items-center space-x-1.5 text-xs text-[#B9F046] bg-[#B9F046]/10 px-2.5 py-1 rounded-full font-mono">
                    <Sparkles className="w-3 h-3 text-[#B9F046]" />
                    <span>{intent.swarmAnalysis.confidence}% Swarm Confidence</span>
                  </div>
                )}
              </div>

              {/* Amount & Destination */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-[#101412] p-3 rounded-xl border border-white/[0.04] mb-3">
                <div>
                  <span className="text-[#8E9893] block text-[10px] uppercase font-bold">Amount to Pay</span>
                  <span className="text-lg font-black text-white font-mono">
                    {intent.amount} <span className="text-[#B9F046] font-normal">{intent.token || 'XLM'}</span>
                  </span>
                </div>
                <div>
                  <span className="text-[#8E9893] block text-[10px] uppercase font-bold">Recipient</span>
                  <span className="font-mono text-gray-200 select-all block text-xs">
                    {formatStellarAddress(intent.receiver)}
                  </span>
                </div>
              </div>

              <div className="text-xs text-[#8E9893] mb-4">
                <span>Trigger: </span>
                <span className="text-white font-medium">
                  {intent.conditionType === 'time'
                    ? `Execute on or after ${new Date(intent.conditionValue).toLocaleString()}`
                    : intent.conditionType === 'fee'
                    ? `Execute when Stellar base fee <= ${intent.conditionValue} Stroops`
                    : 'Manual execution upon trigger'}
                </span>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-white/[0.04]">
                <button
                  onClick={() => handleCancel(intent.id)}
                  disabled={isBusy}
                  className="px-3.5 py-1.5 rounded-xl border border-red-500/30 text-red-400 hover:bg-red-500/10 text-xs font-semibold transition-all flex items-center space-x-1"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>
                <button
                  onClick={() => handleExecute(intent.id)}
                  disabled={isBusy}
                  className="px-4 py-1.5 rounded-xl bg-[#B9F046] hover:bg-[#C8F75D] text-[#090C0B] text-xs font-black transition-all flex items-center space-x-1 shadow-md shadow-[#B9F046]/20"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{isBusy ? 'Executing...' : 'Execute Now'}</span>
                </button>
              </div>
            </div>
          );
        })}

        {activeIntents.length === 0 && (
          <div className="p-8 rounded-3xl bg-[#141916] border border-white/[0.06] text-center text-[#8E9893]">
            <Clock className="w-10 h-10 text-gray-600 mx-auto mb-2 opacity-60" />
            <p className="text-sm font-semibold text-white">No pending payment intents</p>
            <p className="text-xs text-[#8E9893] mt-1">
              Create an autonomous intent with fee conditions or time-locks.
            </p>
            <Link
              to="/create-intent"
              className="mt-4 inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-[#B9F046] text-[#090C0B] text-xs font-bold hover:bg-[#C8F75D] transition-all"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Create Intent</span>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

export default ActiveIntents;
