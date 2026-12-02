import React, { useState, useEffect } from 'react';
import { X, Wallet, ShieldCheck, KeyRound, FlaskConical, ExternalLink, ArrowRight, AlertCircle } from 'lucide-react';
import stellarService from '../services/stellarService';

const WalletModal = ({ isOpen, onClose, onSelectWallet }) => {
  const [hasFreighter, setHasFreighter] = useState(false);
  const [hasXBull, setHasXBull] = useState(false);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkedAddress, setLinkedAddress] = useState('');
  const [busyType, setBusyType] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setBusyType(null);
    stellarService.isFreighterAvailable().then(setHasFreighter);
    setHasXBull(typeof window !== 'undefined' && !!window.xBullSDK);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleChoose = async (type, customAddress = null) => {
    setError('');
    setBusyType(type);
    try {
      const res = await onSelectWallet(type, customAddress);
      if (res && res.success) {
        setShowLinkInput(false);
        setLinkedAddress('');
        onClose();
      } else {
        setError(res?.error || 'Could not connect selected wallet.');
      }
    } catch (e) {
      setError(e.message || 'Wallet connection error.');
    } finally {
      setBusyType(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-[#141916] border border-white/[0.08] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06]">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#B9F046] flex items-center justify-center text-[#090C0B]">
              <Wallet className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div>
              <h3 className="text-base font-black text-white leading-tight">Connect Stellar Wallet</h3>
              <p className="text-[11px] text-[#8E9893]">Choose a wallet provider or test mode</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#101412] border border-white/[0.08] flex items-center justify-center text-[#8E9893] hover:text-white transition-colors"
            aria-label="Close wallet modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-3">
          {error && (
            <div className="p-3 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-start space-x-2 text-xs text-red-300">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          {/* 1. Freighter Wallet */}
          <button
            type="button"
            onClick={() => handleChoose('freighter')}
            disabled={!!busyType}
            className="w-full p-4 rounded-2xl bg-[#101412] hover:bg-[#19201C] border border-white/[0.06] hover:border-[#B9F046]/50 transition-all flex items-center justify-between text-left group disabled:opacity-60"
          >
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-[#B9F046]/15 border border-[#B9F046]/30 flex items-center justify-center text-[#B9F046]">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-bold text-white">Freighter Wallet</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${
                    hasFreighter ? 'bg-[#B9F046]/15 text-[#B9F046]' : 'bg-white/10 text-[#8E9893]'
                  }`}>
                    {hasFreighter ? 'DETECTED' : 'EXTENSION'}
                  </span>
                </div>
                <span className="text-[11px] text-[#8E9893] block mt-0.5">
                  Official Stellar non-custodial browser signer
                </span>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#8E9893] group-hover:text-[#B9F046] transition-colors" />
          </button>

          {/* 2. xBull Wallet */}
          <button
            type="button"
            onClick={() => handleChoose('xbull')}
            disabled={!!busyType}
            className="w-full p-4 rounded-2xl bg-[#101412] hover:bg-[#19201C] border border-white/[0.06] hover:border-[#B9F046]/50 transition-all flex items-center justify-between text-left group disabled:opacity-60"
          >
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-teal-400/15 border border-teal-400/30 flex items-center justify-center text-teal-300 font-black text-sm">
                xB
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-bold text-white">xBull Wallet</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${
                    hasXBull ? 'bg-[#B9F046]/15 text-[#B9F046]' : 'bg-white/10 text-[#8E9893]'
                  }`}>
                    {hasXBull ? 'DETECTED' : 'EXTENSION'}
                  </span>
                </div>
                <span className="text-[11px] text-[#8E9893] block mt-0.5">
                  Multi-network Stellar & Soroban wallet
                </span>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#8E9893] group-hover:text-[#B9F046] transition-colors" />
          </button>

          {/* 3. Link Existing Stellar Address (LOBSTR / Albedo / Hardware) */}
          <div className="rounded-2xl bg-[#101412] border border-white/[0.06] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowLinkInput(!showLinkInput)}
              className="w-full p-4 hover:bg-[#19201C] transition-all flex items-center justify-between text-left group"
            >
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-white/[0.06] border border-white/10 flex items-center justify-center text-white">
                  <KeyRound className="w-5 h-5 text-[#B9F046]" />
                </div>
                <div>
                  <span className="text-sm font-bold text-white block">Link Stellar Address (G...)</span>
                  <span className="text-[11px] text-[#8E9893] block mt-0.5">
                    LOBSTR, Albedo, Ledger, or any public key
                  </span>
                </div>
              </div>
              <ArrowRight className={`w-4 h-4 text-[#8E9893] transition-transform ${showLinkInput ? 'rotate-90 text-[#B9F046]' : ''}`} />
            </button>

            {showLinkInput && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleChoose('linked', linkedAddress);
                }}
                className="px-4 pb-4 pt-1 flex gap-2"
              >
                <input
                  type="text"
                  value={linkedAddress}
                  onChange={(e) => setLinkedAddress(e.target.value)}
                  placeholder="Enter your G... Stellar address"
                  className="flex-1 px-3 py-2 rounded-xl bg-[#161C18] border border-white/[0.08] text-xs font-mono text-white outline-none focus:border-[#B9F046]"
                  required
                />
                <button
                  type="submit"
                  disabled={!!busyType}
                  className="px-4 py-2 rounded-xl bg-[#B9F046] text-[#090C0B] text-xs font-extrabold whitespace-nowrap"
                >
                  {busyType === 'linked' ? 'Linking...' : 'Link'}
                </button>
              </form>
            )}
          </div>

          {/* Divider */}
          <div className="relative py-1.5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/[0.06]"></div>
            </div>
            <div className="relative flex justify-center">
              <span className="bg-[#141916] px-2.5 text-[10px] font-mono uppercase tracking-wider text-[#8E9893]">
                Developer Testing Only
              </span>
            </div>
          </div>

          {/* 4. Optional Testnet Sandbox */}
          <button
            type="button"
            onClick={() => handleChoose('sandbox')}
            disabled={!!busyType}
            className="w-full p-3.5 rounded-2xl bg-[#101412]/70 hover:bg-[#19201C] border border-dashed border-white/[0.12] hover:border-amber-400/50 transition-all flex items-center justify-between text-left group disabled:opacity-60"
          >
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-amber-400/10 border border-amber-400/25 flex items-center justify-center text-amber-300">
                <FlaskConical className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-bold text-white">Testnet Sandbox Wallet</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-400/15 text-amber-300 font-mono font-bold">
                    10k Testnet XLM
                  </span>
                </div>
                <span className="text-[10px] text-[#8E9893] block mt-0.5">
                  Temporary Friendbot keypair (play tokens, $0 real value)
                </span>
              </div>
            </div>
            <span className="text-[11px] font-bold text-[#8E9893] group-hover:text-amber-300">
              {busyType === 'sandbox' ? 'Creating...' : 'Use Sandbox'}
            </span>
          </button>

          {!hasFreighter && (
            <div className="pt-1 text-center">
              <a
                href="https://www.freighter.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center space-x-1 text-[11px] text-[#8E9893] hover:text-[#B9F046] transition-colors"
              >
                <span>Need a Stellar extension? Install Freighter</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default WalletModal;
