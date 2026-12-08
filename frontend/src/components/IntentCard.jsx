import React, { useState } from 'react';
import SwarmConfidenceIndicator from './SwarmConfidenceIndicator';
import ReceiptModal from './ReceiptModal';
import { ExternalLink, CheckCircle2, Clock, XCircle, Receipt } from 'lucide-react';

const IntentCard = ({ intent }) => {
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const getStatusBadge = (status) => {
    switch (status) {
      case 'executed':
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#B9F046]/15 text-[#B9F046] border border-[#B9F046]/30">
            <CheckCircle2 className="w-3 h-3" />
            <span>EXECUTED</span>
          </span>
        );
      case 'pending':
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-400/15 text-amber-400 border border-amber-400/30">
            <Clock className="w-3 h-3" />
            <span>PENDING</span>
          </span>
        );
      case 'cancelled':
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-400/15 text-red-400 border border-red-400/30">
            <XCircle className="w-3 h-3" />
            <span>CANCELLED</span>
          </span>
        );
      default:
        return null;
    }
  };

  const formatStellarAddress = (addr) => {
    if (!addr) return 'G...';
    if (addr.length <= 14) return addr;
    return `${addr.slice(0, 6)}...${addr.slice(-6)}`;
  };

  const getConditionLabel = () => {
    if (intent.conditionType === 'time') {
      return `⏰ Execute: ${new Date(intent.conditionValue).toLocaleString()}`;
    }
    if (intent.conditionType === 'fee') {
      return `⚡ Trigger: Stellar Base Fee <= ${intent.conditionValue} Stroops`;
    }
    return `✋ Trigger: Manual on-demand`;
  };

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-[#141916] border border-white/[0.06] hover:border-white/[0.12] transition-all space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center space-x-2">
              {getStatusBadge(intent.status)}
              <span className="text-[11px] text-[#8E9893] font-mono">
                {new Date(intent.createdAt).toLocaleDateString()}
              </span>
            </div>

            <div className="sm:hidden">
              {intent.swarmAnalysis && (
                <span className="text-xs font-bold text-[#B9F046] font-mono">
                  {intent.swarmAnalysis.confidence}% Swarm
                </span>
              )}
            </div>
          </div>

          {/* Amount & Token */}
          <div className="mb-2">
            <div className="text-xl sm:text-2xl font-black text-white flex items-center space-x-2">
              <span>{intent.amount}</span>
              <span className="text-[#B9F046] font-mono text-base">{intent.token || 'XLM'}</span>
              {intent.destToken && intent.destToken !== intent.token && (
                <span className="text-xs text-[#8E9893] font-normal">➔ {intent.destToken} (SDEX)</span>
              )}
            </div>
            <p className="text-xs text-[#8E9893] mt-0.5">{getConditionLabel()}</p>
          </div>

          {/* Address details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-[#101412] p-2.5 rounded-xl border border-white/[0.03]">
            <div>
              <span className="text-[#8E9893] block text-[10px] uppercase font-bold">Recipient</span>
              <span className="font-mono text-gray-200 truncate block">
                {formatStellarAddress(intent.receiver)}
              </span>
            </div>
            <div>
              <span className="text-[#8E9893] block text-[10px] uppercase font-bold">Fee Consumed</span>
              <span className="font-mono text-[#B9F046] block font-semibold">
                100 Stroops (~0.00001 XLM)
              </span>
            </div>
          </div>

          {/* Explorer Link */}
          {intent.transactionHash && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <a
                href={`https://stellar.expert/explorer/testnet/tx/${intent.transactionHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center space-x-1.5 text-xs text-[#B9F046] hover:underline font-mono"
              >
                <span>Tx: {intent.transactionHash.slice(0, 10)}...{intent.transactionHash.slice(-6)}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              {intent.onChain && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#B9F046]/15 text-[#B9F046] border border-[#B9F046]/30">
                  VERIFIED ON TESTNET{intent.operationType ? ` • ${intent.operationType.toUpperCase()}` : ''}
                </span>
              )}
              {intent.simulationMode && !intent.onChain && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-white/10 text-[#8E9893]">
                  API TEST RUN
                </span>
              )}
              {intent.status === 'executed' && (
                <button
                  type="button"
                  onClick={() => setIsReceiptOpen(true)}
                  className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-[#1C231F] hover:bg-[#26302A] border border-white/[0.08] hover:border-[#B9F046]/40 text-[11px] font-bold text-white transition-all"
                >
                  <Receipt className="w-3 h-3 text-[#B9F046]" />
                  <span>View Receipt</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Swarm Circular Indicator on Desktop */}
        <div className="hidden sm:flex flex-shrink-0 self-center">
          {intent.swarmAnalysis && (
            <SwarmConfidenceIndicator
              confidence={intent.swarmAnalysis.confidence}
              size="small"
            />
          )}
        </div>
      </div>

      <ReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        intent={intent}
      />
    </div>
  );
};

export default IntentCard;
