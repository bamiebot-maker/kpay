import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Home,
  PlusCircle,
  Clock,
  BarChart3,
  User
} from 'lucide-react';

const BottomNav = () => {
  const location = useLocation();

  const navItems = [
    {
      path: '/dashboard',
      icon: <Home size={18} className="sm:w-5 sm:h-5" />,
      label: 'Home'
    },
    {
      path: '/create-intent',
      icon: <PlusCircle size={18} className="sm:w-5 sm:h-5" />,
      label: 'Create'
    },
    {
      path: '/active-intents',
      icon: <Clock size={18} className="sm:w-5 sm:h-5" />,
      label: 'Intents'
    },
    {
      path: '/analytics',
      icon: <BarChart3 size={18} className="sm:w-5 sm:h-5" />,
      label: 'Analytics'
    },
    {
      path: '/profile',
      icon: <User size={18} className="sm:w-5 sm:h-5" />,
      label: 'Profile'
    }
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 glass-card border-t border-aqua-emerald/20 bg-dark-abyss/90 backdrop-blur-xl z-50 safe-area-bottom">
      <div className="container mx-auto px-1 sm:px-4 max-w-xl">
        <div className="flex justify-around items-center py-1 sm:py-2">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex flex-col items-center py-1.5 px-2 rounded-xl transition-all flex-1 min-w-0 ${
                  isActive
                    ? 'bg-aqua-emerald/20 text-neon-mint font-semibold'
                    : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                <div className={`transition-transform duration-200 ${isActive ? 'scale-110 text-aqua-emerald' : ''}`}>
                  {item.icon}
                </div>
                <span className="text-[10px] sm:text-xs font-medium truncate mt-0.5">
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
