import { useNavigate } from 'react-router-dom';
import { useVortexWeb3 } from '../context/VortexWeb3Context';
import { homeForRole, isTokenValid } from '../utils/session';
import { VortexNavbar } from '../components/VortexNavbar';
import { ShieldAlert, Cpu, Sparkles, TrendingUp } from 'lucide-react';

export const LandingPortal = () => {
  const navigate = useNavigate();
  const { account, connectWallet } = useVortexWeb3();

  const handleStart = () => {
    const token = localStorage.getItem('vortex_token');
    if (isTokenValid(token)) {
      navigate(homeForRole(localStorage.getItem('vortex_role')));
    } else {
      navigate('/auth');
    }
  };

  return (
    <div className="min-h-screen bg-[#0d1117] text-white flex flex-col font-sans selection:bg-[#00f2fe]/30">
      <VortexNavbar />

      {/* Hero Section */}
      <header className="flex-1 max-w-6xl w-full mx-auto px-6 py-20 flex flex-col justify-center items-center text-center relative overflow-hidden">
        {/* Glow Effects */}
        <div className="absolute-glow-hero"></div>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#161b22] border border-[#30363d] text-xs font-mono text-[#00f2fe] mb-8 animate-pulse">
          <Sparkles className="w-3.5 h-3.5" /> Next-Generation Escrow Engine
        </div>

        <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight mb-8 leading-tight max-w-4xl">
          The Decoupled Gig Economy Governed by <span className="glow-teal-text">Smart Escrow</span>
        </h1>

        <p className="text-gray-400 text-lg md:text-xl max-w-2xl mb-12 leading-relaxed">
          Create deals, fund milestones, upload deliverables to IPFS, and build a cryptographically secure, pseudonymous reputation. Pure on-chain trust with absolute zero friction.
        </p>

        <div className="flex flex-col md:flex-row gap-4 justify-center items-center">
          <button
            onClick={handleStart}
            className="btn-primary"
            style={{ padding: '1rem 2rem', fontSize: '1rem' }}
          >
            Launch DApp Workspace
          </button>
          {!account && (
            <button
              onClick={connectWallet}
              className="btn-secondary"
              style={{ padding: '1rem 2rem', fontSize: '1rem' }}
            >
              Verify MetaMask Identity
            </button>
          )}
        </div>
      </header>

      {/* Feature Cards Grid */}
      <section className="bg-[#161b22] border-t border-[#1f2937] py-24 px-6 w-full">
        <div className="max-w-6xl w-full mx-auto grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="vortex-card">
            <div className="w-12 h-12 rounded-lg bg-[#00f2fe]/10 flex items-center justify-center mb-6">
              <Cpu className="w-6 h-6 text-[#00f2fe]" />
            </div>
            <h3 className="text-xl font-bold mb-4">Milestone Escrows</h3>
            <p className="text-gray-400 leading-relaxed text-sm">
              Budgets are locked securely inside our custom smart contract and released progressively as milestones are validated.
            </p>
          </div>

          <div className="vortex-card vortex-card-purple">
            <div className="w-12 h-12 rounded-lg bg-[#7f00ff]/10 flex items-center justify-center mb-6">
              <ShieldAlert className="w-6 h-6 text-purple-400" />
            </div>
            <h3 className="text-xl font-bold mb-4">Double-Rejection Arbitration</h3>
            <p className="text-gray-400 leading-relaxed text-sm">
              Protects both parties. If a milestone is rejected twice, the contract initiates arbitration mode, locking the funds until admin settlement.
            </p>
          </div>

          <div className="vortex-card">
            <div className="w-12 h-12 rounded-lg bg-[#4facfe]/10 flex items-center justify-center mb-6">
              <TrendingUp className="w-6 h-6 text-[#4facfe]" />
            </div>
            <h3 className="text-xl font-bold mb-4">On-Chain Reputation</h3>
            <p className="text-gray-400 leading-relaxed text-sm">
              Every completed gig allows rating updates directly written to the blockchain, calculating a cumulative pseudonymous feedback rating.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#1f2937] py-8 text-center text-xs text-gray-500 bg-[#0d1117]">
        &copy; {new Date().getFullYear()} TalentVortex Inc. Certified Blockchain Professional Core. All Rights Reserved.
      </footer>
    </div>
  );
};
