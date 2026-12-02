import React, { useState, useEffect, useContext } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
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

function AppShell({ onDisconnect, onConnect }) {
  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#090C0B] text-white flex flex-col lg:flex-row w-full relative">
      <div className="ambient-glow"></div>

      {/* Fixed Desktop Left Sidebar */}
      <Sidebar />

      {/* Main Content Workspace (Scrolls independently on desktop; Header stays fixed) */}
      <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-y-auto relative z-10">
        <Header onDisconnect={onDisconnect} onConnect={onConnect} />

        <main className="flex-1 p-3.5 sm:p-5 lg:p-7 max-w-7xl w-full mx-auto pb-28 lg:pb-8">
          <Routes>
            <Route path="/dashboard" element={<Dashboard onConnect={onConnect} />} />
            <Route path="/create-intent" element={<CreateIntent />} />
            <Route path="/active-intents" element={<ActiveIntents />} />
            <Route path="/history" element={<History />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/profile" element={<Profile onConnect={onConnect} />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </main>

        {/* Mobile Bottom Navigation Dock */}
        <div className="block lg:hidden">
          <BottomNav />
        </div>
      </div>
    </div>
  );
}

function AppRoutes() {
  const { state, connectWallet, disconnectWallet } = useContext(AppContext);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const restoreSession = async () => {
      const savedType = localStorage.getItem('kpay_wallet_type');
      // Only restore if user explicitly chose a wallet type previously
      if (savedType === 'freighter' || savedType === 'sandbox' || savedType === 'linked') {
        await connectWallet(savedType);
      }
      setIsLoading(false);
    };

    restoreSession();
    // Run strictly once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleConnect = async (preferType, customAddress = null) => {
    const result = await connectWallet(preferType, customAddress);
    if (result && result.success) {
      navigate('/dashboard');
    }
    return result;
  };

  const handleDisconnect = () => {
    disconnectWallet();
    navigate('/');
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
    <Routes>
      <Route
        path="/"
        element={
          state.isConnected ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <Landing onConnect={handleConnect} />
          )
        }
      />
      <Route
        path="/*"
        element={<AppShell onDisconnect={handleDisconnect} onConnect={handleConnect} />}
      />
    </Routes>
  );
}

function App() {
  return (
    <AppProvider>
      <Router>
        <AppRoutes />
      </Router>
    </AppProvider>
  );
}

export default App;
