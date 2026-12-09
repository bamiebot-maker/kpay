import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  PlusCircle,
  Clock,
  Cpu,
  User
} from 'lucide-react';

const BottomNav = () => {
  const location = useLocation();

  const navItems = [
    { path: '/dashboard', label: 'Home', icon: LayoutDashboard },
    { path: '/create-intent', label: 'Create', icon: PlusCircle },
    { path: '/active-intents', label: 'Intents', icon: Clock },
    { path: '/analytics', label: 'Swarm', icon: Cpu },
    { path: '/profile', label: 'Profile', icon: User },
  ];

  return (
    <nav aria-label="Mobile navigation" className="fixed bottom-0 left-0 right-0 bg-[#090C0B]/95 backdrop-blur-xl border-t border-white/[0.08] z-50 py-2 safe-area-bottom">
      <div className="container mx-auto px-4 max-w-md">
        <div className="flex justify-around items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-col items-center py-1 px-3 rounded-2xl transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9F046] ${
                  isActive
                    ? 'text-[#B9F046]'
                    : 'text-[#8E9893] hover:text-white'
                }`}
              >
                <div className={`${isActive ? 'scale-110 drop-shadow-[0_0_8px_rgba(185,240,70,0.5)]' : ''} transition-transform`}>
                  <Icon className="w-5 h-5 stroke-[2.2]" />
                </div>
                <span className={`text-[10px] mt-1 font-semibold tracking-tight ${isActive ? 'text-[#B9F046]' : 'text-[#8E9893]'}`}>
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
};

export default BottomNav;
