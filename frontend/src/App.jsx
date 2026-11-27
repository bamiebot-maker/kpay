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
import './App.css';

function AppContent() {
  const { state, connectWallet, disconnectWallet } = useContext(AppContext);
  const [isLoading, setIsLoading] = useState(true);

  // Check initial connection state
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
      <div className="min-h-screen bg-gradient-to-br from-deep-water to-dark-abyss flex items-center justify-center p-4">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-aqua-emerald border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <h2 className="text-xl font-bold bg-gradient-to-r from-aqua-emerald to-neon-mint bg-clip-text text-transparent">
            KPay
          </h2>
          <p className="text-gray-400 text-sm mt-1">Connecting to Stellar & Soroban...</p>
        </div>
      </div>
    );
  }

  return (
    <Router>
      {!state.isConnected ? (
        <Landing onConnect={handleConnect} />
      ) : (
        <div className="min-h-screen bg-gradient-to-br from-deep-water to-dark-abyss text-white flex flex-col justify-between">
          {/* Animated liquid background */}
          <div className="liquid-background"></div>

          <div className="relative z-10 flex-1 flex flex-col">
            <Header onDisconnect={handleDisconnect} />

            <main className="container mx-auto px-3 sm:px-4 pb-28 pt-4 md:pb-16 flex-1 max-w-5xl">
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

            <BottomNav />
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
