import React from 'react';
import SwarmConfidenceIndicator from './SwarmConfidenceIndicator';
import { ExternalLink, CheckCircle2, Clock, XCircle, ArrowUpRight } from 'lucide-react';

const IntentCard = ({ intent }) => {
  const getStatusColor = (status) => {
    switch (status) {
      case 'executed': return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
      case 'pending': return 'text-amber-400 bg-amber-500/10 border-amber-500/30';
      case 'cancelled': return 'text-rose-400 bg-rose-500/10 border-rose-500/30';
      default: return 'text-gray-400 bg-gray-500/10 border-gray-500/30';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'executed': return <CheckCircle2 className="w-3.5 h-3.5" />;
      case 'pending': return <Clock className="w-3.5 h-3.5 animate-pulse" />;
      case 'cancelled': return <XCircle className="w-3.5 h-3.5" />;
      default: return null;
    }
  };

  const formatStellarAddress = (addr) => {
    if (!addr) return 'Stellar Account';
    if (addr.length < 12) return addr;
    return `${addr.slice(0, 6)}...${addr.slice(-6)}`;
  };

  const explorerUrl = intent.transactionHash 
    ? `https://stellar.expert/explorer/testnet/tx/${intent.transactionHash}`
    : null;

  return (
    <div className="glass-card p-4 sm:p-5 hover:border-aqua-emerald hover:border-opacity-50 transition-all rounded-xl border border-white/10 bg-dark-abyss/40 backdrop-blur-md">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          {/* Header row: Status badge & Token amount */}
          <div className="flex items-center justify-between mb-3">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold uppercase border ${getStatusColor(intent.status)}`}>
              {getStatusIcon(intent.status)}
              {intent.status}
            </span>
            <div className="text-right">
              <span className="text-lg sm:text-xl font-bold text-white">
                {intent.amount} <span className="text-neon-mint">{intent.token || 'XLM'}</span>
              </span>
            </div>
          </div>
          
          {/* Details Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-4 text-xs sm:text-sm py-2 border-y border-white/5 my-2">
            <div>
              <span className="text-gray-400 text-xs block">Recipient (Stellar):</span>
              <span className="font-mono text-xs text-gray-200 truncate block" title={intent.receiver}>
                {formatStellarAddress(intent.receiver)}
              </span>
            </div>
            <div>
              <span className="text-gray-400 text-xs block">Condition:</span>
              <span className="text-gray-200 text-xs">
                {intent.conditionType === 'time' && `Execute on: ${new Date(intent.conditionValue).toLocaleDateString()} ${new Date(intent.conditionValue).toLocaleTimeString()}`}
                {intent.conditionType === 'fee' && `Stellar Base Fee <= ${intent.conditionValue} Stroops`}
                {intent.conditionType === 'manual' && 'Manual Autonomous Trigger'}
              </span>
            </div>
          </div>
          
          {/* Footer Info: Date & Explorer Link */}
          <div className="flex flex-wrap items-center justify-between gap-2 mt-2 pt-1 text-[11px] text-gray-400">
            <span>Created: {new Date(intent.createdAt).toLocaleDateString()} {new Date(intent.createdAt).toLocaleTimeString()}</span>
            
            {explorerUrl && (
              <a
                href={explorerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center space-x-1 text-aqua-emerald hover:text-neon-mint transition-colors font-medium"
              >
                <span>View on Stellar Expert</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
        
        {/* Swarm Confidence Indicator */}
        {intent.swarmAnalysis && (
          <div className="flex-shrink-0 ml-1 self-center">
            <SwarmConfidenceIndicator 
              confidence={intent.swarmAnalysis.confidence} 
              size="small" 
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default IntentCard;
