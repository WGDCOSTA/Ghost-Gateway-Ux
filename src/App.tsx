
import React from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Dashboard } from './pages/Dashboard';
import { GhostDrive } from './pages/GhostDrive';
import { GhostChat } from './pages/GhostChat';
import { Shield, HardDrive, MessageSquare, LogOut, Wallet } from 'lucide-react';

const NavBar: React.FC = () => {
  const location = useLocation();
  const { isConnected, walletAddress, connectWallet, disconnectWallet, authToken, authenticate, isAuthenticating } = useAuth();

  const isActive = (path: string) => location.pathname === path ? "bg-cyan-500/10 text-cyan-400 border-cyan-500/50" : "text-gray-400 hover:text-white border-transparent";

  return (
    <nav className="border-b border-gray-800 bg-gray-900/50 backdrop-blur-md sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center">
            <Link to="/" className="flex items-center gap-2 font-bold text-xl text-white">
              <Shield className="w-6 h-6 text-cyan-400" />
              GhostNet
            </Link>
            <div className="hidden md:block ml-10 flex items-baseline space-x-4">
              <Link to="/" className={`px-3 py-2 rounded-md text-sm font-medium border ${isActive('/')}`}>Dashboard</Link>
              <Link to="/drive" className={`px-3 py-2 rounded-md text-sm font-medium border ${isActive('/drive')}`}>Drive</Link>
              <Link to="/chat" className={`px-3 py-2 rounded-md text-sm font-medium border ${isActive('/chat')}`}>Chat</Link>
            </div>
          </div>
          <div>
            {!isConnected ? (
              <button onClick={connectWallet} className="flex items-center gap-2 bg-purple-600 hover:bg-purple-500 text-white px-4 py-2 rounded-md font-medium text-sm transition-colors">
                <Wallet className="w-4 h-4" /> Connect Wallet
              </button>
            ) : (
              <div className="flex items-center gap-4">
                <div className="flex flex-col items-end">
                  <span className="text-xs text-gray-400 font-mono">
                    {walletAddress?.slice(0, 4)}...{walletAddress?.slice(-4)}
                  </span>
                  {authToken ? (
                    <span className="text-[10px] text-green-400 uppercase tracking-wider">Authenticated</span>
                  ) : (
                    <button onClick={authenticate} disabled={isAuthenticating} className="text-[10px] text-cyan-400 hover:underline">
                      {isAuthenticating ? "Signing..." : "Sign to Login"}
                    </button>
                  )}
                </div>
                <button onClick={disconnectWallet} className="p-2 text-gray-400 hover:text-red-400 transition-colors" title="Disconnect">
                  <LogOut className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="min-h-screen bg-[#111] text-gray-100 font-sans selection:bg-cyan-500/30">
          <NavBar />
          <main className="py-10">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/drive" element={<GhostDrive />} />
              <Route path="/chat" element={<GhostChat />} />
            </Routes>
          </main>
        </div>
      </Router>
    </AuthProvider>
  );
}

export default App;
