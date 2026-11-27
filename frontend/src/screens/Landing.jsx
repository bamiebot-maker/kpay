import React, { useState, useEffect } from 'react';
import { Zap, Shield, Clock, TrendingUp, Sparkles, CheckCircle, ArrowRight, ExternalLink, Rocket, Coins } from 'lucide-react';
import stellarService from '../services/stellarService';

const Landing = ({ onConnect }) => {
  const [isConnecting, setIsConnecting] = useState(false);
  const [hasFreighter, setHasFreighter] = useState(false);

  useEffect(() => {
    const checkFreighter = async () => {
      const available = await stellarService.isFreighterAvailable();
      setHasFreighter(available);
    };
    checkFreighter();
  }, []);

  const handleConnectFreighter = async () => {
    setIsConnecting(true);
    try {
      if (onConnect) {
        await onConnect('freighter');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleConnectInstantSandbox = async () => {
    setIsConnecting(true);
    try {
      if (onConnect) {
        await onConnect('instant');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsConnecting(false);
    }
  };

  const features = [
    {
      icon: <Zap className="w-8 h-8 md:w-10 md:h-10 text-aqua-emerald" />,
      title: "5-Second Stellar Finality",
      description: "Intents settle on the Stellar consensus protocol with sub-5-second immutable finality."
    },
    {
      icon: <TrendingUp className="w-8 h-8 md:w-10 md:h-10 text-aqua-emerald" />,
      title: "Ultra-Low Base Fees",
      description: "Pay just 100 stroops (~0.00001 XLM) per settlement — eliminating predatory network surges."
    },
    {
      icon: <Clock className="w-8 h-8 md:w-10 md:h-10 text-aqua-emerald" />,
      title: "25-Bot Swarm Intelligence",
      description: "Collaborative micro-bots monitor Stellar ledger state, SDEX liquidity, and fee fluctuations in real-time."
    },
    {
      icon: <Shield className="w-8 h-8 md:w-10 md:h-10 text-aqua-emerald" />,
      title: "Soroban Smart Contracts",
      description: "Decentralized, non-custodial Rust/WASM intent settlement ensuring your assets always remain yours."
    }
  ];

  const steps = [
    {
      number: "01",
      title: "Define Intent",
      description: "Specify recipient, amount (XLM/USDC), and conditions (time-lock, fee ceiling, or manual)."
    },
    {
      number: "02",
      title: "Swarm Analysis",
      description: "25 micro-bots evaluate Stellar ledger capacity, base fee spikes, and path liquidity."
    },
    {
      number: "03",
      title: "Autonomous Settlement",
      description: "Contract executes automatically when consensus conditions match your intent."
    },
    {
      number: "04",
      title: "Stellar Verification",
      description: "Track immutable transaction hashes and proof of execution live on Stellar.Expert."
    }
  ];

  return (
    <div className="min-h-screen bg-[#090C0B] text-white overflow-x-hidden relative">
      {/* Background Ambient Lime Glows */}
      <div className="ambient-glow"></div>
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-[#B9F046]/5 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-[#B9F046]/5 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1.5s' }}></div>
      </div>

      <div className="relative z-10 flex flex-col justify-between min-h-screen">
        {/* Navigation Bar */}
        <header className="container mx-auto px-4 py-4 sm:py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 sm:w-11 sm:h-11 bg-[#B9F046] rounded-xl flex items-center justify-center shadow-lg shadow-[#B9F046]/20">
                <span className="text-[#090C0B] font-black text-xl sm:text-2xl">K</span>
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                    KPay
                  </h1>
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-[#B9F046]/15 text-[#B9F046] border border-[#B9F046]/30">
                    Stellar & Soroban
                  </span>
                </div>
                <p className="text-xs text-[#8E9893] hidden sm:block">Autonomous Intent-Based Payment Network</p>
              </div>
            </div>

            <div className="flex items-center space-x-2 sm:space-x-3">
              <a 
                href="https://stellar.expert/explorer/testnet" 
                target="_blank" 
                rel="noopener noreferrer"
                className="hidden md:flex items-center space-x-1.5 px-3 py-1.5 text-xs text-gray-300 hover:text-white border border-white/10 rounded-lg hover:border-aqua-emerald/40 transition-all"
              >
                <span>Stellar Expert</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>

              <button
                onClick={handleConnectInstantSandbox}
                disabled={isConnecting}
                className="px-3.5 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-bold rounded-xl bg-[#B9F046] hover:bg-[#C8F75D] text-[#090C0B] transition-all flex items-center space-x-1.5 shadow-md shadow-[#B9F046]/20"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#090C0B]" />
                <span>Instant Demo</span>
              </button>
            </div>
          </div>
        </header>

        {/* Hero Section */}
        <section className="container mx-auto px-4 py-8 sm:py-16 md:py-20 text-center max-w-4xl">
          <div className="inline-flex items-center space-x-2 mb-4 sm:mb-6 px-3.5 py-1.5 bg-[#B9F046]/10 rounded-full border border-[#B9F046]/20 text-xs sm:text-sm text-[#B9F046] font-semibold">
            <Rocket className="w-4 h-4 text-[#B9F046]" />
            <span>BUILT FOR STELLAR ECOSYSTEM • SOROBAN SMART CONTRACTS</span>
          </div>

          <h1 className="text-4xl sm:text-6xl md:text-7xl font-black tracking-tight mb-4 sm:mb-6 leading-tight text-white">
            <span>Automate Payments</span> <br className="hidden sm:inline" />
            <span className="text-[#B9F046]">
              On Stellar With Swarm AI
            </span>
          </h1>

          <p className="text-base sm:text-xl text-[#8E9893] mb-8 sm:mb-10 max-w-2xl mx-auto leading-relaxed">
            Stop manually timing transfers and dealing with surges. State your intent—such as 
            <em> "Pay when Stellar fee is low"</em> or <em> "Schedule multi-currency payout"</em>—and 
            let 25 collaborative micro-bots execute at the optimal moment.
          </p>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 mb-10 max-w-md mx-auto">
            {/* Primary: Instant Sandbox */}
            <button
              onClick={handleConnectInstantSandbox}
              disabled={isConnecting}
              className="w-full sm:w-auto flex-1 group relative px-6 py-4 rounded-2xl font-extrabold text-sm sm:text-base text-[#090C0B] bg-[#B9F046] hover:bg-[#C8F75D] shadow-xl shadow-[#B9F046]/25 transition-all flex items-center justify-center space-x-2"
            >
              <Sparkles className="w-5 h-5 text-[#090C0B]" />
              <span>Launch 1-Click Sandbox (10k XLM)</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform stroke-[2.5]" />
            </button>

            {/* Secondary: Freighter Wallet */}
            <button
              onClick={handleConnectFreighter}
              disabled={isConnecting}
              className="w-full sm:w-auto px-5 py-4 rounded-2xl font-bold text-sm sm:text-base text-white bg-[#141916] border border-white/[0.08] hover:border-[#B9F046]/40 hover:bg-[#18201C] transition-all flex items-center justify-center space-x-2"
            >
              <Coins className="w-4 h-4 text-[#B9F046]" />
              <span>Connect Freighter</span>
            </button>
          </div>

          <p className="text-xs text-[#8E9893] mb-8">
            ✓ 100% Non-custodial &bull; Powered by Stellar Testnet &bull; Free instant Friendbot funding
          </p>

          {/* Quick Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 max-w-3xl mx-auto">
            <div className="p-4 text-center rounded-2xl bg-[#141916] border border-white/[0.06]">
              <div className="text-2xl sm:text-3xl font-black text-[#B9F046] font-mono">100</div>
              <div className="text-[#8E9893] text-xs sm:text-sm mt-0.5">Stroops Base Fee</div>
            </div>
            <div className="p-4 text-center rounded-2xl bg-[#141916] border border-white/[0.06]">
              <div className="text-2xl sm:text-3xl font-black text-white font-mono">~5s</div>
              <div className="text-[#8E9893] text-xs sm:text-sm mt-0.5">Ledger Finality</div>
            </div>
            <div className="p-4 text-center rounded-2xl bg-[#141916] border border-white/[0.06]">
              <div className="text-2xl sm:text-3xl font-black text-[#B9F046] font-mono">25</div>
              <div className="text-[#8E9893] text-xs sm:text-sm mt-0.5">AI Swarm Micro-bots</div>
            </div>
            <div className="p-4 text-center rounded-2xl bg-[#141916] border border-white/[0.06]">
              <div className="text-2xl sm:text-3xl font-black text-white font-mono">99.8%</div>
              <div className="text-[#8E9893] text-xs sm:text-sm mt-0.5">Intent Accuracy</div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="container mx-auto px-4 py-8 sm:py-16">
          <div className="text-center mb-8 sm:mb-12">
            <h2 className="text-2xl sm:text-4xl font-black mb-3 text-white">Why KPay on Stellar?</h2>
            <p className="text-[#8E9893] text-sm sm:text-base max-w-xl mx-auto">
              Engineered natively for the Stellar payments architecture and Soroban smart contract environment.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {features.map((feature, index) => (
              <div
                key={index}
                className="p-5 sm:p-6 rounded-3xl bg-[#141916] border border-white/[0.06] hover:border-[#B9F046]/40 transition-all duration-300"
              >
                <div className="mb-4 text-[#B9F046]">{feature.icon}</div>
                <h3 className="text-lg sm:text-xl font-bold mb-2 text-white">{feature.title}</h3>
                <p className="text-[#8E9893] text-xs sm:text-sm leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How It Works Section */}
        <section className="container mx-auto px-4 py-8 sm:py-16">
          <div className="p-6 sm:p-10 rounded-3xl border border-white/[0.06] bg-[#141916]">
            <div className="text-center mb-8 sm:mb-12">
              <h2 className="text-2xl sm:text-4xl font-black mb-3 text-white">How KPay Works</h2>
              <p className="text-[#8E9893] text-sm sm:text-base max-w-xl mx-auto">
                Four frictionless steps from intent definition to on-chain Stellar settlement.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
              {steps.map((step, index) => (
                <div key={index} className="text-center flex flex-col items-center">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#B9F046] text-[#090C0B] font-black text-lg sm:text-xl flex items-center justify-center mb-4 shadow-lg shadow-[#B9F046]/20">
                    {step.number}
                  </div>
                  <h3 className="text-base sm:text-lg font-bold mb-2 text-white">{step.title}</h3>
                  <p className="text-[#8E9893] text-xs sm:text-sm leading-relaxed">{step.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="border-t border-white/[0.06] py-6 mt-8 pb-24 md:pb-6">
          <div className="container mx-auto px-4 text-center sm:flex sm:justify-between sm:items-center text-xs text-[#8E9893]">
            <div className="mb-2 sm:mb-0">
              <span className="font-bold text-white">KPay</span> &bull; Stellar & Soroban Hackathon Submission
            </div>
            <div className="flex justify-center space-x-4">
              <a href="https://stellar.org" target="_blank" rel="noopener noreferrer" className="hover:text-[#B9F046]">Stellar.org</a>
              <a href="https://soroban.stellar.org" target="_blank" rel="noopener noreferrer" className="hover:text-[#B9F046]">Soroban Docs</a>
              <a href="https://stellar.expert/explorer/testnet" target="_blank" rel="noopener noreferrer" className="hover:text-[#B9F046]">Stellar.Expert</a>
            </div>
          </div>
        </footer>

        {/* Mobile Sticky Quick Launch Dock (Paxful style Image 2) */}
        <div className="block md:hidden fixed bottom-0 left-0 right-0 p-3 bg-[#090C0B]/95 backdrop-blur-xl border-t border-white/[0.08] z-50 safe-area-bottom">
          <button
            onClick={handleConnectInstantSandbox}
            disabled={isConnecting}
            className="w-full py-4 rounded-2xl bg-[#B9F046] text-[#090C0B] font-extrabold text-sm shadow-xl shadow-[#B9F046]/25 flex items-center justify-center space-x-2 active:scale-95 transition-transform"
          >
            <Zap className="w-4 h-4 fill-current" />
            <span>1-Click Testnet Demo (10k XLM)</span>
            <ArrowRight className="w-4 h-4 stroke-[3]" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default Landing;
