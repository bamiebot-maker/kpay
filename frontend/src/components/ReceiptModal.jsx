import React, { useMemo, useState } from 'react';
import {
  X,
  ExternalLink,
  Copy,
  Check,
  Printer,
  Download,
  ShieldCheck
} from 'lucide-react';
import {
  buildReceiptPayload,
  serializeReceiptJson,
  generateQrMatrix
} from '../utils/receiptUtils';

const ReceiptModal = ({ isOpen, onClose, intent }) => {
  const [copied, setCopied] = useState(false);

  const receipt = useMemo(() => buildReceiptPayload(intent || {}), [intent]);
  const qrMatrix = useMemo(() => generateQrMatrix(receipt.explorerUrl), [receipt.explorerUrl]);

  if (!isOpen || !intent) return null;

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(receipt.explorerUrl);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      setCopied(false);
    }
  };

  const handleDownloadJson = () => {
    const json = serializeReceiptJson(intent);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `kpay-receipt-${receipt.intentId}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const formatAddr = (addr) => {
    if (!addr) return 'N/A';
    if (addr.length <= 16) return addr;
    return `${addr.slice(0, 8)}...${addr.slice(-8)}`;
  };

  const qrSize = qrMatrix.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl bg-[#141916] border border-white/[0.1] p-5 sm:p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center space-x-1.5 text-[11px] font-mono text-[#B9F046] mb-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>PROOF OF PAYMENT RECEIPT</span>
            </div>
            <h2 id="receipt-modal-title" className="text-lg sm:text-xl font-black text-white">
              {receipt.amount} {receipt.token}
              {receipt.destToken !== receipt.token ? ` ➔ ${receipt.destToken}` : ''}
            </h2>
            <p className="text-[11px] font-mono text-[#8E9893] mt-0.5">
              ID: {receipt.intentId} • {receipt.network}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt modal"
            className="p-2 rounded-xl bg-[#101412] text-[#8E9893] hover:text-white border border-white/[0.06] transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* SVG QR Code linking to Stellar.Expert */}
        <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-2xl bg-[#101412] border border-white/[0.06]">
          <a
            href={receipt.explorerUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open transaction on Stellar.Expert"
            className="p-2.5 rounded-2xl bg-white flex-shrink-0 hover:scale-[1.02] transition-transform"
          >
            <svg
              width="108"
              height="108"
              viewBox={`0 0 ${qrSize} ${qrSize}`}
              role="img"
              aria-label={`QR code for ${receipt.explorerUrl}`}
              shapeRendering="crispEdges"
            >
              <rect width={qrSize} height={qrSize} fill="#ffffff" />
              {qrMatrix.map((row, r) =>
                row.map((cell, c) =>
                  cell ? (
                    <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#090C0B" />
                  ) : null
                )
              )}
            </svg>
          </a>

          <div className="flex-1 min-w-0 space-y-2 text-center sm:text-left">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#B9F046]/15 text-[#B9F046] border border-[#B9F046]/30">
              {receipt.onChain ? 'VERIFIED ON STELLAR TESTNET' : 'SETTLED RECORD'}
            </span>
            <p className="text-xs text-[#8E9893]">
              Scan or copy the link below to verify this settlement directly on Stellar.Expert.
            </p>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#1C231F] hover:bg-[#242D28] text-white text-xs font-bold transition-all"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#B9F046]" /> : <Copy className="w-3.5 h-3.5 text-[#B9F046]" />}
                <span>{copied ? 'Link Copied' : 'Copy Explorer Link'}</span>
              </button>

              <a
                href={receipt.explorerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl border border-[#B9F046]/30 text-[#B9F046] hover:bg-[#B9F046]/10 text-xs font-mono font-bold transition-all"
              >
                <span>Stellar.Expert</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>

        {/* Verified On-Chain Fields */}
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div className="p-3 rounded-xl bg-[#101412] border border-white/[0.04]">
            <dt className="text-[10px] uppercase font-bold text-[#8E9893]">Ledger Sequence</dt>
            <dd className="font-mono text-white font-semibold mt-0.5">
              {receipt.ledger ?? 'Pending index'}
            </dd>
          </div>
          <div className="p-3 rounded-xl bg-[#101412] border border-white/[0.04]">
            <dt className="text-[10px] uppercase font-bold text-[#8E9893]">Fee Consumed</dt>
            <dd className="font-mono text-[#B9F046] font-semibold mt-0.5">
              {receipt.feeStroops} Stroops
            </dd>
          </div>
          <div className="p-3 rounded-xl bg-[#101412] border border-white/[0.04]">
            <dt className="text-[10px] uppercase font-bold text-[#8E9893]">Operation Type</dt>
            <dd className="font-mono text-white font-semibold mt-0.5 uppercase">
              {receipt.operationType}
            </dd>
          </div>
          <div className="p-3 rounded-xl bg-[#101412] border border-white/[0.04]">
            <dt className="text-[10px] uppercase font-bold text-[#8E9893]">Settled At</dt>
            <dd className="font-mono text-white mt-0.5">
              {receipt.executedAt ? new Date(receipt.executedAt).toLocaleString() : 'N/A'}
            </dd>
          </div>
          <div className="p-3 rounded-xl bg-[#101412] border border-white/[0.04]">
            <dt className="text-[10px] uppercase font-bold text-[#8E9893]">Sender</dt>
            <dd className="font-mono text-gray-200 mt-0.5 truncate">{formatAddr(receipt.sender)}</dd>
          </div>
          <div className="p-3 rounded-xl bg-[#101412] border border-white/[0.04]">
            <dt className="text-[10px] uppercase font-bold text-[#8E9893]">Recipient</dt>
            <dd className="font-mono text-gray-200 mt-0.5 truncate">{formatAddr(receipt.receiver)}</dd>
          </div>
          {receipt.transactionHash && (
            <div className="sm:col-span-2 p-3 rounded-xl bg-[#101412] border border-white/[0.04]">
              <dt className="text-[10px] uppercase font-bold text-[#8E9893]">Transaction Hash</dt>
              <dd className="font-mono text-[11px] text-[#B9F046] break-all mt-0.5">
                {receipt.transactionHash}
              </dd>
            </div>
          )}
        </dl>

        {/* Actions: Print & Download JSON */}
        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-white/[0.06]">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl border border-white/[0.1] hover:border-white/[0.25] text-xs font-bold text-white transition-all"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Receipt</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-[#B9F046] hover:bg-[#C8F75D] text-[#090C0B] text-xs font-extrabold transition-all"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download JSON</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ReceiptModal;
