import React, { useState, useEffect, useContext } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, AppContext } from './contexts/AppContext';
import Landing from './screens/Landing';
import Dashboard from './screens/Dashboard';
import CreateIntent from './screens/CreateIntent';
import ActiveIntents from './screens/ActiveIntents';
import History from './screens/History';
import Analytics from './screens/Analytics';
import Profile from './screens/Profile';
import BottomNav from './components/BottomNav';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import './App.css';

function AppContent() {
  const { state, connectWallet, disconnectWallet } = useContext(AppContext);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkInitialConnection = async () => {
      const wasConnected = localStorage.getItem('kpay-connected') === 'true';
      if (wasConnected) {
        await connectWallet('auto');
      }
      setIsLoading(false);
    };

    checkInitialConnection();
  }, []);

  const handleConnect = async (preferType = 'auto') => {
    const result = await connectWallet(preferType);
    if (result.success) {
      localStorage.setItem('kpay-connected', 'true');
    }
  };

  const handleDisconnect = () => {
    disconnectWallet();
    localStorage.removeItem('kpay-connected');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#090C0B] flex items-center justify-center p-4">
        <div className="text-center">
          <div className="w-14 h-14 border-3 border-[#B9F046] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <h2 className="text-2xl font-black text-white tracking-tight">KPay</h2>
          <p className="text-[#8E9893] text-xs mt-1 font-mono">Syncing Stellar & Soroban...</p>
        </div>
      </div>
    );
  }

  return (
    <Router>
      {!state.isConnected ? (
        <Landing onConnect={handleConnect} />
      ) : (
        <div className="min-h-screen bg-[#090C0B] text-white flex flex-col lg:flex-row w-full relative">
          <div className="ambient-glow"></div>

          {/* Desktop Left Sidebar (Visible only on lg screens) */}
          <Sidebar />

          {/* Main Content Workspace */}
          <div className="flex-1 flex flex-col min-w-0 min-h-screen relative z-10">
            {/* Header (Adapts for mobile & desktop) */}
            <Header onDisconnect={handleDisconnect} />

            {/* Main view container */}
            <main className="flex-1 p-3.5 sm:p-5 lg:p-7 max-w-7xl w-full mx-auto pb-28 lg:pb-8">
              <Routes>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/create-intent" element={<CreateIntent />} />
                <Route path="/active-intents" element={<ActiveIntents />} />
                <Route path="/history" element={<History />} />
                <Route path="/analytics" element={<Analytics />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </main>

            {/* Mobile Bottom Navigation Dock (Visible only on mobile/tablet) */}
            <div className="block lg:hidden">
              <BottomNav />
            </div>
          </div>
        </div>
      )}
    </Router>
  );
}

function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

export default App;
