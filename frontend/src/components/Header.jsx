import React, { useContext, useState } from 'react';
import { AppContext } from '../contexts/AppContext';
import { Sparkles, Bell, User, LogOut, Copy, Check, ExternalLink, RefreshCw } from 'lucide-react';

const Header = ({ onDisconnect, onConnect }) => {
  const { state, fundWithFriendbot } = useContext(AppContext);
  const [funding, setFunding] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleDisconnect = () => {
    if (window.confirm('Disconnect your Stellar wallet?')) {
      if (onDisconnect) {
        onDisconnect();
      }
    }
  };

  const handleFund = async () => {
    setFunding(true);
    try {
      const res = await fundWithFriendbot();
      if (res) {
        alert('🎉 Added 10,000 XLM from Stellar Friendbot!');
      } else {
        alert('Friendbot request could not be completed. Please try again shortly.');
      }
    } finally {
      setFunding(false);
    }
  };

  const copyAddress = () => {
    if (state.user.address) {
      navigator.clipboard.writeText(state.user.address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const formatAddress = (address) => {
    if (!address) return 'Not Connected';
    return `${address.slice(0, 4)}...${address.slice(-4)}`;
  };

  return (
    <header className="w-full bg-[#090C0B]/95 backdrop-blur-md border-b border-white/[0.05] px-4 sm:px-6 py-3.5 sticky top-0 z-40 flex-shrink-0">
      <div className="flex items-center justify-between gap-3">
        {/* Left: Title & Wallet Address Pill */}
        <div className="flex items-center space-x-3 min-w-0">
          <div className="lg:hidden flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-[#B9F046] flex items-center justify-center text-[#090C0B] font-black text-sm">
              K
            </div>
            <span className="font-extrabold text-base text-white tracking-tight">KPay</span>
          </div>

          <div className="hidden lg:flex items-center space-x-3">
            <h2 className="text-xl font-extrabold text-white tracking-tight">Wallet Console</h2>
            
            {/* Connected Stellar Address Pill */}
            {state.isConnected && (
              <>
                <button
                  onClick={copyAddress}
                  className="flex items-center space-x-2 px-3 py-1.5 rounded-full bg-[#161C18] border border-white/[0.08] hover:border-[#B9F046]/40 transition-all text-xs font-mono text-[#8E9893] hover:text-white"
                  title="Click to copy Stellar Public Key"
                >
                  <span className="w-2 h-2 rounded-full bg-[#B9F046] inline-block animate-pulse"></span>
                  <span>{formatAddress(state.user.address)}</span>
                  {copied ? <Check className="w-3 h-3 text-[#B9F046]" /> : <Copy className="w-3 h-3 text-[#8E9893]" />}
                </button>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-white/[0.06] text-[#8E9893] uppercase">
                  {state.user.walletType || 'Stellar'}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Right Area: Connect Prompt or Wallet Controls */}
        <div className="flex items-center space-x-2.5 sm:space-x-3">
          {!state.isConnected ? (
            <button
              onClick={() => onConnect && onConnect()}
              className="flex items-center space-x-1.5 text-xs bg-[#B9F046] hover:bg-[#C8F75D] text-[#090C0B] font-extrabold px-3.5 py-2 rounded-xl transition-all"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Connect Wallet</span>
            </button>
          ) : (
            <>
              {/* Friendbot Faucet Quick Pill */}
              <button
                onClick={handleFund}
                disabled={funding}
                className="hidden sm:flex items-center space-x-1.5 text-xs bg-[#B9F046]/15 hover:bg-[#B9F046]/25 border border-[#B9F046]/30 text-[#B9F046] font-bold px-3 py-1.5 rounded-full transition-all"
                title="Claim 10,000 Testnet XLM"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{funding ? 'Funding...' : '+10k XLM'}</span>
              </button>

              {/* Notification Bell */}
              <button
                onClick={() => alert('Swarm Alert: 25 micro-bots running optimal consensus on Stellar Testnet.')}
                className="w-9 h-9 rounded-full bg-[#161C18] border border-white/[0.08] flex items-center justify-center text-[#8E9893] hover:text-white hover:border-[#B9F046]/30 transition-all relative"
                title="Notifications"
              >
                <Bell className="w-4 h-4" />
                <span className="w-2 h-2 bg-[#B9F046] rounded-full absolute top-2 right-2"></span>
              </button>

              {/* User Avatar Circle */}
              <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#1E2622] to-[#2A342E] border border-white/[0.1] flex items-center justify-center text-[#B9F046] font-bold text-xs shadow-inner">
                <User className="w-4 h-4" />
              </div>

              {/* Switch Wallet Button (opens WalletModal without page reload) */}
              {onConnect && (
                <button
                  type="button"
                  onClick={() => onConnect()}
                  className="hidden sm:flex items-center space-x-1.5 text-xs bg-[#161C18] hover:bg-[#1E2622] border border-white/[0.1] hover:border-[#B9F046]/40 text-white font-semibold px-3 py-1.5 rounded-full transition-all"
                  title="Switch Stellar Wallet"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#B9F046]" />
                  <span>Switch</span>
                </button>
              )}

              {/* Disconnect Icon */}
              <button
                onClick={handleDisconnect}
                className="w-9 h-9 rounded-full bg-[#161C18] border border-red-500/20 hover:border-red-500/50 flex items-center justify-center text-red-400 hover:text-red-300 transition-all"
                title="Disconnect"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
