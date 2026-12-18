import { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useVortexWeb3 } from '../context/VortexWeb3Context';
import { VortexNavbar } from '../components/VortexNavbar';
import axios from 'axios';
import { ethers } from 'ethers';
import { homeForRole, isTokenValid } from '../utils/session';
import { decodeContractError } from '../utils/errors';
import { Wallet, LogIn, Sparkles, UserPlus } from 'lucide-react';

// Hardhat demo accounts offered when MetaMask is unavailable (admin #0 is excluded)
const DEMO_WALLETS = [
  { label: 'Client #1', address: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8' },
  { label: 'Freelancer #2', address: '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC' },
  { label: 'New user #3', address: '0x90F79bf6EB2c4f870365E785982E1f101E93b906' },
  { label: 'New user #4', address: '0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65' }
];

export const VortexAuth = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('freelancer'); // Default to freelancer
  const [signUpWallet, setSignUpWallet] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { syncWalletForRole, isMetaMaskAvailable } = useVortexWeb3();
  const navigate = useNavigate();

  const handleWalletConnectForSignUp = async () => {
    setError('');
    try {
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      if (accounts && accounts.length > 0) setSignUpWallet(accounts[0]);
    } catch (err) {
      setError(decodeContractError(err, 'Could not connect to MetaMask.'));
    }
  };

  const storeSession = (data) => {
    localStorage.setItem('vortex_token', data.token);
    localStorage.setItem('vortex_role', data.user.role);
    localStorage.setItem('vortex_name', data.user.name);
    localStorage.setItem('vortex_wallet', data.user.walletAddress);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isLogin) {
        const res = await axios.post('http://localhost:5001/api/v1/auth/login', { email, password });
        storeSession(res.data);
        // Set up wallet/contract for this user's role right away (no reload needed)
        syncWalletForRole(res.data.user.role, res.data.user.walletAddress);
        navigate(homeForRole(res.data.user.role));
      } else {
        const walletToUse = signUpWallet.trim();
        if (!ethers.isAddress(walletToUse)) {
          setError('Please enter a valid wallet address (0x...) to complete registration.');
          setLoading(false);
          return;
        }

        const res = await axios.post('http://localhost:5001/api/v1/auth/signup', {
          name,
          email,
          password,
          role,
          walletAddress: walletToUse
        });
        storeSession(res.data);
        syncWalletForRole(res.data.user.role, res.data.user.walletAddress);
        navigate(homeForRole(res.data.user.role));
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'Authentication failed. Please verify your details.');
    } finally {
      setLoading(false);
    }
  };

  if (isTokenValid(localStorage.getItem('vortex_token'))) {
    return <Navigate to={homeForRole(localStorage.getItem('vortex_role'))} replace />;
  }

  return (
    <div className="min-h-screen bg-[#0d1117] text-white flex flex-col font-sans">
      <VortexNavbar />

      <main className="flex-1 flex justify-center items-center px-6 py-12 relative">
        <div className="absolute-glow-bg"></div>

        <div className="max-w-md w-full bg-[#161b22] border border-[#30363d] p-8 rounded-3xl shadow-2xl relative">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-extrabold flex justify-center items-center gap-2">
              {isLogin ? (
                <>
                  <LogIn className="w-8 h-8 text-[#00f2fe]" /> Sign In
                </>
              ) : (
                <>
                  <UserPlus className="w-8 h-8 text-[#00f2fe]" /> Register
                </>
              )}
            </h2>
            <p className="text-gray-400 mt-2 text-sm">
              {isLogin ? 'Welcome back to the decentralized vortex.' : 'Get started in under 60 seconds.'}
            </p>
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl text-sm font-mono mb-6">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {!isLogin && (
              <>
                <div>
                  <label className="block text-xs font-mono tracking-wider uppercase text-gray-400 mb-2">Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your name"
                    className="vortex-input-box"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono tracking-wider uppercase text-gray-400 mb-2">Role Type</label>
                  <div className="grid grid-cols-2 gap-4">
                    <button
                      type="button"
                      onClick={() => setRole('freelancer')}
                      className={`py-3 rounded-xl font-bold transition border ${
                        role === 'freelancer'
                          ? 'bg-[#00f2fe]/10 border-[#00f2fe] text-[#00f2fe]'
                          : 'bg-[#0d1117] border-[#30363d] text-gray-400 hover:border-gray-500'
                      }`}
                    >
                      Freelancer
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole('client')}
                      className={`py-3 rounded-xl font-bold transition border ${
                        role === 'client'
                          ? 'bg-[#00f2fe]/10 border-[#00f2fe] text-[#00f2fe]'
                          : 'bg-[#0d1117] border-[#30363d] text-gray-400 hover:border-gray-500'
                      }`}
                    >
                      Client
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-mono tracking-wider uppercase text-gray-400 mb-2">Wallet Address</label>
                  <input
                    type="text"
                    required
                    value={signUpWallet}
                    onChange={(e) => setSignUpWallet(e.target.value)}
                    placeholder="0x..."
                    spellCheck={false}
                    className="vortex-input-box font-mono"
                    aria-invalid={signUpWallet !== '' && !ethers.isAddress(signUpWallet.trim())}
                  />
                  {signUpWallet !== '' && !ethers.isAddress(signUpWallet.trim()) && (
                    <p className="text-xs text-red-400 mt-1 font-mono">Not a valid wallet address.</p>
                  )}
                  {isMetaMaskAvailable ? (
                    <button
                      type="button"
                      onClick={handleWalletConnectForSignUp}
                      className="mt-3 w-full flex items-center justify-center gap-2 bg-[#0d1117] hover:bg-[#161b22] border border-[#30363d] text-white px-4 py-3 rounded-xl font-bold transition text-sm"
                      style={{ borderStyle: 'dashed' }}
                    >
                      <Wallet className="w-5 h-5 text-[#00f2fe]" /> Connect MetaMask
                    </button>
                  ) : (
                    <div className="mt-3 space-y-2">
                      <p className="text-xs text-amber-400 font-mono">MetaMask was not detected. Paste a wallet address, or pick a demo account.</p>
                      <select
                        value=""
                        onChange={(e) => e.target.value && setSignUpWallet(e.target.value)}
                        className="vortex-input-box text-xs"
                        aria-label="Use demo account"
                      >
                        <option value="">Use demo account...</option>
                        {DEMO_WALLETS.map((w) => (
                          <option key={w.address} value={w.address}>{w.label} ({w.address.slice(0, 6)}...{w.address.slice(-4)})</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-mono tracking-wider uppercase text-gray-400 mb-2">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="vortex-input-box"
              />
            </div>

            <div>
              <label className="block text-xs font-mono tracking-wider uppercase text-gray-400 mb-2">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="vortex-input-box"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary"
              style={{ width: '100%', padding: '1rem', justifyContent: 'center' }}
            >
              <Sparkles className="w-4 h-4" /> {loading ? 'Processing...' : isLogin ? 'Access Portal' : 'Register Wallet Profile'}
            </button>
          </form>

          <div className="mt-8 text-center text-sm">
            <button
              onClick={() => {
                setIsLogin(!isLogin);
                setError('');
              }}
              className="text-gray-400 hover:text-[#00f2fe] transition font-medium"
              style={{ background: 'none', border: 'none' }}
            >
              {isLogin ? "New to TalentVortex? Create an account" : 'Already registered? Sign in'}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
