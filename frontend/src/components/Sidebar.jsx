import React, { useContext } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AppContext } from '../contexts/AppContext';
import {
  LayoutDashboard,
  Wallet,
  Clock,
  History,
  Cpu,
  BarChart2,
  Sparkles,
  ExternalLink,
  User,
  Zap,
  ArrowRightLeft
} from 'lucide-react';

const Sidebar = () => {
  const location = useLocation();
  const { state, fundWithFriendbot } = useContext(AppContext);

  const mainNav = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { name: 'Create Intent', path: '/create-intent', icon: Zap },
    { name: 'Active Intents', path: '/active-intents', icon: Clock },
    { name: 'Transactions', path: '/history', icon: History },
  ];

  const insightNav = [
    { name: 'Swarm Radar', path: '/analytics', icon: Cpu },
  ];

  const toolsNav = [
    { name: 'Account Profile', path: '/profile', icon: User },
  ];

  return (
    <aside aria-label="Primary navigation" className="hidden lg:flex flex-col w-64 h-full overflow-y-auto bg-[#0D110F] border-r border-white/[0.06] p-5 justify-between flex-shrink-0 z-30">
      <div>
        {/* Brand Logo */}
        <Link to="/dashboard" className="flex items-center space-x-3 mb-8 px-2">
          <div className="w-10 h-10 rounded-xl bg-[#B9F046] flex items-center justify-center text-[#090C0B] font-black text-xl shadow-lg shadow-[#B9F046]/20">
            K
          </div>
          <div>
            <h1 className="text-xl font-black text-white tracking-tight flex items-center space-x-1.5">
              <span>KPay</span>
              <span className="text-[10px] bg-[#B9F046]/20 text-[#B9F046] px-1.5 py-0.5 rounded-full font-mono font-bold">
                STELLAR
              </span>
            </h1>
            <p className="text-[11px] text-[#8E9893]">Soroban Intent Engine</p>
          </div>
        </Link>

        {/* Navigation Sections */}
        <div className="space-y-6">
          {/* MAIN */}
          <div>
            <span className="text-[11px] font-bold text-[#545E58] tracking-wider uppercase px-3 block mb-2">
              Main
            </span>
            <div className="space-y-1">
              {mainNav.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <Link
                    key={item.name}
                    to={item.path}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex items-center space-x-3 px-3 py-2.5 rounded-xl font-semibold text-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9F046] ${
                      isActive
                        ? 'bg-[#B9F046] text-[#090C0B] shadow-md shadow-[#B9F046]/20'
                        : 'text-[#8E9893] hover:text-white hover:bg-white/[0.04]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* INSIGHT */}
          <div>
            <span className="text-[11px] font-bold text-[#545E58] tracking-wider uppercase px-3 block mb-2">
              Insight
            </span>
            <div className="space-y-1">
              {insightNav.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <Link
                    key={item.name}
                    to={item.path}
                    className={`flex items-center space-x-3 px-3 py-2.5 rounded-xl font-semibold text-sm transition-all ${
                      isActive
                        ? 'bg-[#B9F046] text-[#090C0B] shadow-md shadow-[#B9F046]/20'
                        : 'text-[#8E9893] hover:text-white hover:bg-white/[0.04]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.name}</span>
                  </Link>
                );
              })}
              <a
                href="https://stellar.expert/explorer/testnet"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between px-3 py-2.5 rounded-xl font-semibold text-sm text-[#8E9893] hover:text-white hover:bg-white/[0.04] transition-all"
              >
                <div className="flex items-center space-x-3">
                  <ExternalLink className="w-4 h-4 text-[#8E9893]" />
                  <span>Stellar.Expert</span>
                </div>
              </a>
            </div>
          </div>

          {/* TOOLS */}
          <div>
            <span className="text-[11px] font-bold text-[#545E58] tracking-wider uppercase px-3 block mb-2">
              Tools
            </span>
            <div className="space-y-1">
              {toolsNav.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <Link
                    key={item.name}
                    to={item.path}
                    className={`flex items-center space-x-3 px-3 py-2.5 rounded-xl font-semibold text-sm transition-all ${
                      isActive
                        ? 'bg-[#B9F046] text-[#090C0B] shadow-md shadow-[#B9F046]/20'
                        : 'text-[#8E9893] hover:text-white hover:bg-white/[0.04]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Swarm Status Card */}
      <div className="p-3.5 rounded-2xl bg-[#141916] border border-white/[0.06] space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-white flex items-center space-x-1.5">
            <span className="w-2 h-2 rounded-full bg-[#B9F046] animate-ping inline-block"></span>
            <span>Swarm Active</span>
          </span>
          <span className="text-[10px] font-mono font-bold text-[#B9F046] bg-[#B9F046]/10 px-1.5 py-0.5 rounded">
            25 BOTS
          </span>
        </div>
        <p className="text-[11px] text-[#8E9893] leading-tight">
          Horizon 5s consensus sync & 100 stroop fee optimal.
        </p>
      </div>
    </aside>
  );
};

export default Sidebar;
