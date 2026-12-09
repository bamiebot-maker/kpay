import React, { useState, useEffect } from 'react';
import { X, Wallet, ShieldCheck, Globe, FlaskConical, ExternalLink, ArrowRight, AlertCircle } from 'lucide-react';
import stellarService from '../services/stellarService';

const WalletModal = ({ isOpen, onClose, onSelectWallet }) => {
  const [hasFreighter, setHasFreighter] = useState(false);
  const [hasXBull, setHasXBull] = useState(false);
  const [hasRabet, setHasRabet] = useState(false);
  const [showDeveloperMode, setShowDeveloperMode] = useState(false);
  const [busyType, setBusyType] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setBusyType(null);
    setShowDeveloperMode(false);
    stellarService.isFreighterAvailable().then(setHasFreighter);
    setHasXBull(typeof window !== 'undefined' && !!window.xBullSDK);
    setHasRabet(stellarService.isRabetAvailable());
  }, [isOpen]);

  if (!isOpen) return null;

  const handleChoose = async (type) => {
    setError('');
    setBusyType(type);
    try {
      const res = await onSelectWallet(type);
      if (res && res.success) {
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
              <h3 className="text-base font-black text-white leading-tight">Connect Real Stellar Wallet</h3>
              <p className="text-[11px] text-[#8E9893]">Authenticate with a wallet to open your console</p>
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
                    {busyType === 'freighter' ? 'CONNECTING...' : hasFreighter ? 'DETECTED' : 'EXTENSION'}
                  </span>
                </div>
                <span className="text-[11px] text-[#8E9893] block mt-0.5">
                  Official Stellar non-custodial browser extension
                </span>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#8E9893] group-hover:text-[#B9F046] transition-colors" />
          </button>

          {/* 2. Albedo Wallet (No extension needed) */}
          <button
            type="button"
            onClick={() => handleChoose('albedo')}
            disabled={!!busyType}
            className="w-full p-4 rounded-2xl bg-[#101412] hover:bg-[#19201C] border border-white/[0.06] hover:border-[#B9F046]/50 transition-all flex items-center justify-between text-left group disabled:opacity-60"
          >
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-sky-400/15 border border-sky-400/30 flex items-center justify-center text-sky-300">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-bold text-white">Albedo Wallet</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-mono font-bold bg-sky-400/15 text-sky-300">
                    {busyType === 'albedo' ? 'AUTHORIZING...' : 'WEB / MOBILE'}
                  </span>
                </div>
                <span className="text-[11px] text-[#8E9893] block mt-0.5">
                  Works on any browser or mobile without extensions
                </span>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#8E9893] group-hover:text-[#B9F046] transition-colors" />
          </button>

          {/* 3. xBull Wallet */}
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
                    {busyType === 'xbull' ? 'CONNECTING...' : hasXBull ? 'DETECTED' : 'EXTENSION'}
                  </span>
                </div>
                <span className="text-[11px] text-[#8E9893] block mt-0.5">
                  Multi-network Stellar & Soroban wallet
                </span>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#8E9893] group-hover:text-[#B9F046] transition-colors" />
          </button>


          {/* 4. Rabet Wallet */}
          <button
            type="button"
            onClick={() => handleChoose('rabet')}
            disabled={!!busyType}
            className="w-full p-4 rounded-2xl bg-[#101412] hover:bg-[#19201C] border border-white/[0.06] hover:border-[#B9F046]/50 transition-all flex items-center justify-between text-left group disabled:opacity-60"
          >
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-purple-400/15 border border-purple-400/30 flex items-center justify-center text-purple-300 font-black text-sm">
                Rb
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-bold text-white">Rabet Wallet</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${
                    hasRabet ? 'bg-[#B9F046]/15 text-[#B9F046]' : 'bg-white/10 text-[#8E9893]'
                  }`}>
                    {busyType === 'rabet' ? 'CONNECTING...' : hasRabet ? 'DETECTED' : 'EXTENSION'}
                  </span>
                </div>
                <span className="text-[11px] text-[#8E9893] block mt-0.5">
                  Open-source Stellar browser extension wallet
                </span>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#8E9893] group-hover:text-[#B9F046] transition-colors" />
          </button>

          {/* Optional Developer Mode toggle for Testnet Sandbox (hidden by default) */}
          <div className="pt-2 border-t border-white/[0.06] space-y-2.5">
            {!showDeveloperMode ? (
              <div className="flex items-center justify-between text-[11px]">
                <button
                  type="button"
                  onClick={() => setShowDeveloperMode(true)}
                  className="text-[#8E9893] hover:text-amber-300 transition-colors font-mono"
                >
                  Developer testing? Show Testnet Sandbox
                </button>
                {!hasFreighter && (
                  <a
                    href="https://www.freighter.app/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center space-x-1 text-[#B9F046] hover:underline"
                  >
                    <span>Get Freighter</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleChoose('sandbox')}
                disabled={!!busyType}
                className="w-full p-3.5 rounded-2xl bg-[#101412]/70 hover:bg-[#19201C] border border-dashed border-amber-400/35 hover:border-amber-400 transition-all flex items-center justify-between text-left group disabled:opacity-60"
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
                <span className="text-[11px] font-bold text-amber-300">
                  {busyType === 'sandbox' ? 'Creating...' : 'Use Sandbox'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default WalletModal;
