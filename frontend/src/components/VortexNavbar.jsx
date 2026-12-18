import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useVortexWeb3 } from '../context/VortexWeb3Context';
import { clearSession } from '../utils/session';
import { Compass, Wallet, LogOut, Radio, ShieldCheck, Cpu, AlertTriangle } from 'lucide-react';

export const VortexNavbar = () => {
  const { readContract, account, connectWallet, error, isSimulated, simulatedRole, activateSimulationMode, resetWallet, walletMismatch } = useVortexWeb3();
  const navigate = useNavigate();
  
  const token = localStorage.getItem('vortex_token');
  const role = localStorage.getItem('vortex_role');
  const userWallet = localStorage.getItem('vortex_wallet');

  const [repResult, setRepResult] = useState({ target: null, score: null });
  const repTarget = token ? (userWallet || account) : null;
  const myReputation = repResult.target && repResult.target === repTarget ? repResult.score : null;

  useEffect(() => {
    if (!repTarget) return undefined;
    let cancelled = false;
    // Reputation is read through the always-available read-only contract (works in simulation mode too)
    readContract.getReputationScore(repTarget)
      .then((score) => { if (!cancelled) setRepResult({ target: repTarget, score: Number(score) }); })
      .catch(() => { if (!cancelled) setRepResult({ target: repTarget, score: null }); });
    return () => { cancelled = true; };
  }, [readContract, repTarget]);

  const handleLogout = () => {
    clearSession();
    resetWallet();
    navigate('/');
  };

  const handleToggleSimulation = (selectedRole) => {
    activateSimulationMode(selectedRole);
  };

  const truncateAddress = (addr) => {
    if (!addr) return '';
    return `${addr.substring(0, 6)}...${addr.substring(addr.length - 4)}`;
  };

  return (
    <nav className="vortex-nav">
      <div className="flex items-center gap-3">
        <div className="logo-glow">
          <Radio className="w-6 h-6 text-black animate-pulse" />
        </div>
        <Link to="/" className="text-2xl font-bold tracking-tight text-white flex items-center gap-1">
          Talent<span className="glow-teal-text">Vortex</span>
        </Link>
      </div>

      <div className="flex items-center gap-6">
        {token && (
          <>
            <Link to="/gigs" className="text-gray-300 hover:text-[#00f2fe] transition flex items-center gap-2 text-sm font-medium">
              <Compass className="w-4 h-4" /> Discover Gigs
            </Link>
            {role === 'client' && (
              <Link to="/portal/client" className="text-gray-300 hover:text-[#00f2fe] transition text-sm font-medium">
                Client Workspace
              </Link>
            )}
            {role === 'freelancer' && (
              <Link to="/portal/freelancer" className="text-gray-300 hover:text-[#00f2fe] transition text-sm font-medium">
                Freelance Portal
              </Link>
            )}
            {role === 'admin' && (
              <Link to="/portal/admin" className="text-gray-300 hover:text-[#7f00ff] transition flex items-center gap-1 text-sm font-medium">
                <ShieldCheck className="w-4 h-4 text-purple-400" /> Admin Panel
              </Link>
            )}
          </>
        )}
      </div>

      <div className="flex items-center gap-4">
        {token && myReputation !== null && (
          <div className="flex items-center gap-1 text-emerald-400 font-bold text-sm" title="Reputation score">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
            {myReputation === 0 ? 'New' : (myReputation / 10).toFixed(1)}
          </div>
        )}
        {isSimulated ? (
          <button
            onClick={connectWallet}
            className="flex items-center gap-2 bg-[#161b22] hover:bg-[#21262d] px-4 py-2 rounded-xl border border-emerald-500/30 text-sm text-emerald-400 font-mono transition"
            title="Switch to MetaMask"
            style={{ cursor: 'pointer' }}
          >
            <Cpu className="w-4 h-4 text-emerald-400 animate-pulse" />
            <span>Simulate: {simulatedRole.toUpperCase()}</span>
          </button>
        ) : account ? (
          <div className="flex items-center gap-3 bg-[#161b22] px-4 py-2 rounded-xl border border-[#30363d] text-sm text-gray-300">
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></div>
            <span>{truncateAddress(account)}</span>
          </div>
        ) : (
          <button
            onClick={connectWallet}
            className="btn-primary"
          >
            <Wallet className="w-4 h-4" /> Connect Wallet
          </button>
        )}

        {/* Quick simulation controls for manual testing */}
        {token && (
          <div className="flex gap-1.5 bg-[#0d1117] border border-[#30363d] p-1 rounded-xl">
            <button
              onClick={() => handleToggleSimulation('client')}
              className={`px-2 py-1 rounded-lg text-[10px] font-mono transition ${
                isSimulated && simulatedRole === 'client' ? 'bg-[#00f2fe]/20 text-[#00f2fe] border border-[#00f2fe]/40' : 'text-gray-400 hover:text-white'
              }`}
            >
              Client
            </button>
            <button
              onClick={() => handleToggleSimulation('freelancer')}
              className={`px-2 py-1 rounded-lg text-[10px] font-mono transition ${
                isSimulated && simulatedRole === 'freelancer' ? 'bg-[#00f2fe]/20 text-[#00f2fe] border border-[#00f2fe]/40' : 'text-gray-400 hover:text-white'
              }`}
            >
              Freelance
            </button>
            <button
              onClick={() => handleToggleSimulation('admin')}
              className={`px-2 py-1 rounded-lg text-[10px] font-mono transition ${
                isSimulated && simulatedRole === 'admin' ? 'bg-[#00f2fe]/20 text-[#00f2fe] border border-[#00f2fe]/40' : 'text-gray-400 hover:text-white'
              }`}
            >
              Admin
            </button>
          </div>
        )}

        {token ? (
          <button
            onClick={handleLogout}
            className="p-2 hover:bg-[#161b22] rounded-xl text-gray-400 hover:text-red-400 transition"
            title="Log Out"
          >
            <LogOut className="w-5 h-5" />
          </button>
        ) : (
          <Link
            to="/auth"
            className="btn-secondary"
          >
            Login / Join
          </Link>
        )}
      </div>

      {walletMismatch && (
        <div className="absolute top-full left-0 right-0 bg-amber-500/15 border-b border-amber-500/30 text-amber-300 text-xs text-center py-1.5 font-mono flex items-center justify-center gap-2" role="alert">
          <AlertTriangle className="w-3.5 h-3.5" />
          MetaMask account {truncateAddress(account)} doesn't match your profile wallet {truncateAddress(userWallet)} — switch accounts in MetaMask
        </div>
      )}
      {error && !walletMismatch && (
        <div className="absolute top-full left-0 right-0 bg-amber-500/10 border-b border-amber-500/20 text-amber-400 text-xs text-center py-1 font-mono">
          {error}
        </div>
      )}
    </nav>
  );
};
