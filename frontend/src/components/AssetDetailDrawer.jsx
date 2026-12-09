import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowRightLeft,
  ExternalLink,
  RefreshCw,
  Clock
} from 'lucide-react';
import stellarService from '../services/stellarService';

const AssetDetailDrawer = ({ asset, publicKey, onClose, onConvert }) => {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!asset) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [asset, onClose]);

  useEffect(() => {
    if (!asset) return;
    let active = true;
    const loadPayments = async () => {
      if (!publicKey) {
        setPayments([]);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const items = await stellarService.getAssetPayments(publicKey, asset.code, 15);
        if (active) setPayments(items);
      } catch (err) {
        if (active) setError(err?.message || 'Unable to fetch Horizon payments');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadPayments();
    return () => {
      active = false;
    };
  }, [asset, publicKey]);

  if (!asset) return null;

  const shortAddr = (addr) =>
    addr && addr.length > 10 ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : addr || 'Horizon';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${asset.name} asset details`}
      className="fixed inset-0 z-50 flex flex-col bg-[#090C0B] text-white overflow-y-auto"
    >
      {/* Top Bar */}
      <div className="sticky top-0 z-10 flex items-center justify-between px-4 py-4 bg-[#090C0B]/95 backdrop-blur border-b border-white/[0.06]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close asset drawer"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#141916] border border-white/10 text-gray-200 hover:bg-[#1E2622]"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="text-center">
          <h2 className="text-sm font-extrabold tracking-tight text-white">{asset.name}</h2>
          <p className="text-[11px] font-mono text-[#8E9893]">{asset.code} &bull; Stellar Testnet</p>
        </div>
        <div className="w-11" />
      </div>

      {/* Balance & Quick Actions */}
      <div className="px-4 pt-6 pb-5 border-b border-white/[0.06]">
        <p className="text-xs uppercase tracking-wider text-[#8E9893] font-semibold">Available Balance</p>
        <div className="mt-1.5 flex items-baseline space-x-2">
          <span className="text-3xl font-mono font-extrabold text-white">
            {asset.formattedBalance}
          </span>
          <span className="text-sm font-bold text-[#B9F046]">{asset.code}</span>
        </div>
        {asset.usdEstimate && (
          <p className="mt-1 text-xs font-mono text-[#8E9893]">&asymp; ${asset.usdEstimate} USD</p>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3">
          <Link
            to={`/create?asset=${encodeURIComponent(asset.code)}`}
            onClick={onClose}
            className="min-h-[44px] flex items-center justify-center space-x-2 rounded-xl bg-[#B9F046] hover:bg-[#C8F75D] text-[#090C0B] text-xs font-extrabold shadow-md shadow-[#B9F046]/20"
          >
            <ArrowUpRight className="w-4 h-4" />
            <span>Send {asset.code}</span>
          </Link>
          <button
            type="button"
            onClick={() => onConvert(asset.code)}
            className="min-h-[44px] flex items-center justify-center space-x-2 rounded-xl bg-[#141916] hover:bg-[#1E2622] border border-white/10 text-white text-xs font-extrabold"
          >
            <ArrowRightLeft className="w-4 h-4 text-[#B9F046]" />
            <span>Convert {asset.code}</span>
          </button>
        </div>
      </div>

      {/* Horizon Recent Payments */}
      <div className="flex-1 px-4 py-5 pb-24">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#8E9893]">
            Recent Horizon Payments
          </h3>
          {loading && <RefreshCw className="w-3.5 h-3.5 text-[#B9F046] animate-spin" />}
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 mb-3">
            {error}
          </div>
        )}

        {!publicKey ? (
          <div className="p-5 rounded-2xl bg-[#141916] border border-white/[0.05] text-center text-xs text-[#8E9893]">
            Connect a Stellar wallet to view live Horizon {asset.code} payment history.
          </div>
        ) : loading ? (
          <div className="space-y-2.5">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-16 rounded-2xl bg-[#141916] border border-white/[0.05] animate-pulse"
              />
            ))}
          </div>
        ) : payments.length === 0 ? (
          <div className="p-5 rounded-2xl bg-[#141916] border border-white/[0.05] text-center text-xs text-[#8E9893]">
            No recent {asset.code} Horizon payments found for this account.
          </div>
        ) : (
          <div className="space-y-2.5">
            {payments.map((tx) => {
              const isIncoming = tx.direction === 'in';
              return (
                <div
                  key={tx.id}
                  className="p-3.5 rounded-2xl bg-[#141916] border border-white/[0.05] flex items-center justify-between"
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isIncoming
                          ? 'bg-[#B9F046]/15 text-[#B9F046]'
                          : 'bg-white/5 text-gray-300'
                      }`}
                    >
                      {isIncoming ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        {isIncoming ? 'Received' : 'Sent'} &bull; {shortAddr(tx.counterparty)}
                      </p>
                      <p className="text-[11px] text-[#8E9893] flex items-center space-x-1 mt-0.5">
                        <Clock className="w-3 h-3" />
                        <span>{tx.createdAt ? new Date(tx.createdAt).toLocaleString() : 'Recent'}</span>
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 ml-2">
                    <p
                      className={`font-mono text-xs font-bold ${
                        isIncoming ? 'text-[#B9F046]' : 'text-white'
                      }`}
                    >
                      {isIncoming ? '+' : '-'}{tx.amount} {tx.assetCode}
                    </p>
                    {tx.transactionHash && (
                      <a
                        href={`https://stellar.expert/explorer/testnet/tx/${tx.transactionHash}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center space-x-1 text-[10px] text-[#8E9893] hover:text-[#B9F046] mt-0.5"
                      >
                        <span>Explorer</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default AssetDetailDrawer;
