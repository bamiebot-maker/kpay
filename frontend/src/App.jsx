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
import ErrorBoundary from './components/ErrorBoundary';
import Header from './components/Header';
import OfflineBanner from './components/OfflineBanner';
import Sidebar from './components/Sidebar';
import WalletModal from './components/WalletModal';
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
  const {
    state,
    isOnline,
    horizonReachable,
    isWalletModalOpen,
    openWalletModal,
    closeWalletModal,
    connectWallet,
    disconnectWallet
  } = useContext(AppContext);
  const navigate = useNavigate();

  // Clear any legacy auto-connect or sandbox flags on startup so nobody enters without explicitly connecting
  useEffect(() => {
    localStorage.removeItem('kpay-connected');
    localStorage.removeItem('kpay_wallet_type');
    localStorage.removeItem('kpay_linked_address');
    localStorage.removeItem('kpay_stellar_secret');
    localStorage.removeItem('kpay_stellar_public');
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

  return (
    <>
      <OfflineBanner isOnline={isOnline} horizonReachable={horizonReachable} />
      <Routes>
        <Route
          path="/"
          element={
            state.isConnected ? (
              <Navigate to="/dashboard" replace />
            ) : (
              <Landing onOpenWalletModal={openWalletModal} />
            )
          }
        />
        <Route
          path="/*"
          element={
            state.isConnected ? (
              <AppShell onDisconnect={handleDisconnect} onConnect={openWalletModal} />
            ) : (
              <Landing onOpenWalletModal={openWalletModal} />
            )
          }
        />
      </Routes>

      <WalletModal
        isOpen={isWalletModalOpen}
        onClose={closeWalletModal}
        onSelectWallet={handleConnect}
      />
    </>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <Router>
          <AppRoutes />
        </Router>
      </AppProvider>
    </ErrorBoundary>
  );
}

export default App;
