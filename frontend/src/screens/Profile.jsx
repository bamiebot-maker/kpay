import React, { useContext, useState } from 'react';
import { AppContext } from '../contexts/AppContext';
import { User, Copy, ExternalLink, Sparkles, Check } from 'lucide-react';

const Profile = () => {
  const { state, fundWithFriendbot } = useContext(AppContext);
  const { user } = state;
  const [copied, setCopied] = useState(false);
  const [funding, setFunding] = useState(false);

  const copyAddress = () => {
    if (user.address) {
      navigator.clipboard.writeText(user.address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleFaucet = async () => {
    setFunding(true);
    try {
      const res = await fundWithFriendbot();
      if (res.success) {
        alert('✅ Received 10,000 XLM testnet funds!');
      } else {
        alert('Friendbot faucet: Testnet account is active.');
      }
    } catch (e) {
      alert('Faucet request processed.');
    } finally {
      setFunding(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="glass-card p-4 sm:p-6 rounded-3xl">
        <h1 className="text-xl sm:text-2xl font-black text-white">Stellar Account Profile</h1>
        <p className="text-xs sm:text-sm text-gray-300 mt-1">
          Manage your Stellar keypair, network settings, and testnet balances.
        </p>
      </div>

      <div className="glass-card p-4 sm:p-6 rounded-3xl space-y-5">
        {/* User Card */}
        <div className="flex items-center space-x-3 sm:space-x-4">
          <div className="w-14 h-14 sm:w-16 sm:h-16 bg-gradient-to-br from-aqua-emerald to-neon-mint rounded-2xl flex items-center justify-center text-dark-abyss font-black text-2xl shadow-lg">
            K
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg sm:text-xl font-bold text-white truncate">
              {user.walletType || 'Stellar Account'}
            </h2>
            <p className="text-xs text-emerald-400 font-mono font-medium">Network: Stellar Testnet</p>
          </div>
        </div>

        {/* Account Details */}
        <div className="space-y-3 bg-dark-abyss/40 p-4 rounded-2xl border border-white/5">
          <div>
            <span className="text-[11px] text-gray-400 uppercase font-semibold block mb-1">
              Public Key (G...)
            </span>
            <div className="flex items-center justify-between bg-dark-abyss p-2.5 rounded-xl border border-white/10 gap-2">
              <span className="font-mono text-xs text-gray-200 truncate select-all">{user.address}</span>
              <button
                onClick={copyAddress}
                className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/30 flex items-center space-x-1 flex-shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <div>
            <span className="text-[11px] text-gray-400 uppercase font-semibold block mb-1">
              Testnet Balance
            </span>
            <div className="text-xl font-bold text-emerald-400 font-mono">
              {user.balance}
            </div>
          </div>

          {/* Quick Friendbot Claim */}
          <div className="pt-2">
            <button
              onClick={handleFaucet}
              disabled={funding}
              className="w-full py-2.5 rounded-xl bg-teal-500/20 hover:bg-teal-500/30 text-teal-300 text-xs font-bold border border-teal-500/30 transition-all flex items-center justify-center space-x-1.5"
            >
              <Sparkles className="w-4 h-4" />
              <span>{funding ? 'Requesting Testnet XLM...' : 'Request 10,000 Testnet XLM from Friendbot'}</span>
            </button>
          </div>
        </div>

        {/* Explorer Link */}
        <div className="pt-2">
          <a
            href={`https://stellar.expert/explorer/testnet/account/${user.address}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 rounded-xl bg-dark-abyss/60 border border-emerald-500/30 hover:border-emerald-500/60 text-emerald-300 font-semibold text-xs transition-all flex items-center justify-center space-x-2"
          >
            <span>View Account on Stellar.Expert</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
};

export default Profile;
