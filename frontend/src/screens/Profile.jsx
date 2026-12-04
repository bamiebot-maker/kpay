import React, { useContext, useState } from 'react';
import { AppContext } from '../contexts/AppContext';
import { User, ExternalLink, Sparkles } from 'lucide-react';
import CopyButton from '../components/CopyButton';

const Profile = () => {
  const { state, fundWithFriendbot, openWalletModal } = useContext(AppContext);
  const { user, isConnected } = state;
  const [funding, setFunding] = useState(false);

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
    <div className="space-y-4 sm:space-y-6 max-w-2xl mx-auto pb-12">
      <div className="p-5 sm:p-6 rounded-3xl bg-[#141916] border border-white/[0.06]">
        <h1 className="text-xl sm:text-2xl font-black text-white">
          Stellar Account Profile
        </h1>
        <p className="text-xs sm:text-sm text-[#8E9893] mt-1">
          Manage your Stellar keypair, network settings, and testnet balances.
        </p>
      </div>

      <div className="p-5 sm:p-6 rounded-3xl bg-[#141916] border border-white/[0.06] space-y-5">
        {!isConnected ? (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-white">
                No Stellar Account Linked
              </h2>
              <p className="text-xs text-[#8E9893] mt-1">
                Choose Freighter, xBull, link an existing Stellar public key (G...), or optionally select Testnet Sandbox inside the wallet selector.
              </p>
            </div>

            <button
              type="button"
              onClick={openWalletModal}
              className="w-full py-3.5 rounded-2xl bg-[#B9F046] hover:bg-[#C8F75D] text-[#090C0B] text-xs font-extrabold shadow-lg shadow-[#B9F046]/20 transition-all"
            >
              Connect Stellar Wallet
            </button>
          </div>
        ) : (
          <>
            {/* User Card */}
            <div className="flex items-center space-x-3 sm:space-x-4">
              <div className="w-14 h-14 sm:w-16 sm:h-16 bg-[#B9F046] rounded-2xl flex items-center justify-center text-[#090C0B] font-black text-2xl shadow-lg shadow-[#B9F046]/20">
                K
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg sm:text-xl font-bold text-white truncate">
                  {user.walletType || 'Stellar Account'}
                </h2>
                <p className="text-xs text-[#B9F046] font-mono font-bold">
                  Network: Stellar Testnet
                </p>
              </div>
            </div>

            {/* Account Details */}
            <div className="space-y-3 bg-[#101412] p-4 rounded-2xl border border-white/[0.04]">
              <div>
                <span className="text-[11px] text-[#8E9893] uppercase font-bold block mb-1">
                  Public Key (G...)
                </span>
                <div className="flex items-center justify-between bg-[#161C18] p-3 rounded-xl border border-white/[0.06] gap-2">
                  <span className="font-mono text-xs text-gray-200 truncate select-all">
                    {user.address}
                  </span>
                  <CopyButton
                    value={user.address}
                    className="px-3 py-1.5 rounded-xl bg-[#B9F046] text-[#090C0B] text-xs font-bold hover:bg-[#C8F75D] flex items-center space-x-1 flex-shrink-0 transition-all"
                  />
                </div>
              </div>

              <div>
                <span className="text-[11px] text-[#8E9893] uppercase font-bold block mb-1">
                  Testnet Balance
                </span>
                <div className="text-2xl font-black text-[#B9F046] font-mono">
                  {user.balance}
                </div>
              </div>

              {/* Quick Friendbot Claim */}
              <div className="pt-2">
                <button
                  onClick={handleFaucet}
                  disabled={funding}
                  className="w-full py-3.5 rounded-2xl bg-[#B9F046] hover:bg-[#C8F75D] text-[#090C0B] text-xs font-extrabold shadow-lg shadow-[#B9F046]/20 transition-all flex items-center justify-center space-x-2"
                >
                  <Sparkles className="w-4 h-4 fill-current" />
                  <span>
                    {funding
                      ? 'Requesting Testnet XLM...'
                      : 'Request 10,000 Testnet XLM from Friendbot'}
                  </span>
                </button>
              </div>
            </div>

            {/* Explorer Links */}
            <div className="pt-1 space-y-2.5">
              <a
                href={`https://stellar.expert/explorer/testnet/account/${user.address}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3.5 rounded-2xl bg-[#101412] border border-white/[0.06] hover:border-[#B9F046]/40 text-white font-bold text-xs transition-all flex items-center justify-center space-x-2"
              >
                <span>View Account on Stellar.Expert</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#B9F046]" />
              </a>

              <a
                href={`https://stellar.expert/explorer/testnet/contract/${state.contractAddress}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 rounded-2xl bg-[#101412] border border-white/[0.06] hover:border-[#B9F046]/40 text-[#8E9893] hover:text-white font-mono text-[11px] transition-all flex items-center justify-center space-x-2"
              >
                <span>
                  Soroban Contract: {state.contractAddress.slice(0, 8)}...{state.contractAddress.slice(-6)}
                </span>
                <ExternalLink className="w-3 h-3 text-[#B9F046]" />
              </a>

              <CopyButton
                value={state.contractAddress}
                className="w-full py-3 rounded-2xl bg-[#101412] border border-white/[0.06] hover:border-[#B9F046]/40 text-[#8E9893] hover:text-white font-mono text-[11px] transition-all flex items-center justify-center space-x-2"
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default Profile;
