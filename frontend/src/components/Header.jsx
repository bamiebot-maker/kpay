import React, { useContext, useState } from 'react';
import { AppContext } from '../contexts/AppContext';
import { Sparkles, Coins, ExternalLink, LogOut, ShieldCheck } from 'lucide-react';

const Header = ({ onDisconnect }) => {
  const { state, fundWithFriendbot } = useContext(AppContext);
  const [funding, setFunding] = useState(false);
  const [fundMessage, setFundMessage] = useState('');

  const handleDisconnect = () => {
    if (window.confirm('Disconnect your Stellar wallet?')) {
      if (onDisconnect) {
        onDisconnect();
      }
    }
  };

  const handleFund = async () => {
    setFunding(true);
    setFundMessage('');
    const res = await fundWithFriendbot();
    setFunding(false);
    if (res && res.success) {
      setFundMessage('+10,000 XLM added!');
      setTimeout(() => setFundMessage(''), 3000);
    }
  };

  // Format Stellar G-address
  const formatAddress = (address) => {
    if (!address) return 'Not Connected';
    return `${address.slice(0, 4)}...${address.slice(-4)}`;
  };

  return (
    <header className="glass-card border-b border-aqua-emerald border-opacity-20 sticky top-0 z-40 backdrop-blur-md">
      <div className="container mx-auto px-3 sm:px-4 py-2.5 sm:py-3">
        <div className="flex items-center justify-between gap-2">
          {/* Logo & Brand */}
          <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-r from-aqua-emerald to-neon-mint rounded-lg flex items-center justify-center flex-shrink-0 shadow-lg shadow-emerald-950/40">
              <span className="text-dark-abyss font-black text-base sm:text-lg">K</span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-1.5">
                <h1 className="text-lg sm:text-xl font-bold bg-gradient-to-r from-aqua-emerald to-neon-mint bg-clip-text text-transparent truncate">
                  KPay
                </h1>
                <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-0.5">
                  <Sparkles className="w-2.5 h-2.5" /> Stellar
                </span>
              </div>
              <p className="text-[10px] text-gray-400 hidden sm:block">Intent Payment Automation Network</p>
            </div>
          </div>
          
          {/* Right Area: Status, Balance, Faucet, Account */}
          <div className="flex items-center space-x-2 sm:space-x-3">
            {state.isConnected ? (
              <>
                {/* Stellar Balance Badge */}
                <div className="flex items-center space-x-1.5 bg-dark-abyss/80 border border-aqua-emerald/30 px-2.5 py-1 rounded-full text-xs">
                  <Coins className="w-3.5 h-3.5 text-aqua-emerald hidden xs:inline" />
                  <span className="font-semibold text-emerald-300 text-xs sm:text-sm">
                    {state.user.balance}
                  </span>
                </div>

                {/* Friendbot Faucet Quick Button */}
                <button
                  onClick={handleFund}
                  disabled={funding}
                  className="hidden md:flex items-center space-x-1 text-xs bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 px-2.5 py-1 rounded-full transition-all"
                  title="Request 10,000 Testnet XLM from Friendbot"
                >
                  <Sparkles className={`w-3 h-3 ${funding ? 'animate-spin' : ''}`} />
                  <span>{funding ? 'Funding...' : 'Faucet'}</span>
                </button>

                {fundMessage && (
                  <span className="text-[11px] text-neon-mint animate-pulse hidden lg:inline">
                    {fundMessage}
                  </span>
                )}

                {/* Account / Explorer Link */}
                <a
                  href={`https://stellar.expert/explorer/testnet/account/${state.user.address}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden sm:flex items-center space-x-1 text-xs text-gray-300 hover:text-aqua-emerald font-mono bg-dark-abyss/60 border border-white/10 px-2 py-1 rounded-lg transition-colors"
                  title="View Account on Stellar Expert"
                >
                  <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse"></span>
                  <span>{formatAddress(state.user.address)}</span>
                  <ExternalLink className="w-3 h-3 text-gray-400" />
                </a>

                {/* Disconnect Button */}
                <button
                  onClick={handleDisconnect}
                  className="w-8 h-8 sm:w-9 sm:h-9 bg-dark-abyss rounded-full border border-aqua-emerald/30 hover:border-red-400/50 flex items-center justify-center transition-all hover:bg-red-500/10 text-gray-300 hover:text-red-400"
                  title="Disconnect Wallet"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <div className="text-yellow-400 text-xs flex items-center gap-1">
                <span className="w-2 h-2 bg-yellow-400 rounded-full animate-ping"></span>
                <span>Not Connected</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
