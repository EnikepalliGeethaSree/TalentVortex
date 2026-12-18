import { useState, useEffect, useCallback } from 'react';
import { VortexNavbar } from '../components/VortexNavbar';
import axios from 'axios';
import { Compass, Briefcase, DollarSign, Calendar, Send, AlertTriangle } from 'lucide-react';
import { API_BASE, authHeaders, apiErrorMessage } from '../utils/api';
import { useCurrentUser } from '../utils/hooks';

export const GigBoard = () => {
  const [gigs, setGigs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedGig, setSelectedGig] = useState(null);
  const [coverLetter, setCoverLetter] = useState('');
  const [applying, setApplying] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [tick, setTick] = useState(0);

  const role = localStorage.getItem('vortex_role');
  const { user } = useCurrentUser();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await axios.get(`${API_BASE}/gigs`);
        if (!cancelled) {
          setGigs(res.data);
          setLoadError('');
          setLoading(false);
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setLoadError(apiErrorMessage(err, 'Could not reach the server.'));
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tick]);

  const fetchGigs = useCallback(() => setTick((t) => t + 1), []);
  const retry = () => {
    setLoading(true);
    setLoadError('');
    fetchGigs();
  };

  const handleApplySubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setApplying(true);

    try {
      await axios.post(
        `${API_BASE}/gigs/${selectedGig.id}/apply`,
        { coverLetter },
        { headers: authHeaders() }
      );
      setMessage('Application submitted successfully!');
      setCoverLetter('');
      setSelectedGig(null);
      fetchGigs(); // refresh
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to submit application.');
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0d1117] text-white flex flex-col font-sans">
      <VortexNavbar />

      <main className="max-w-6xl w-full mx-auto px-6 py-12 flex-1 flex flex-col">
        <div className="flex items-center gap-3 mb-8">
          <Compass className="w-8 h-8 text-[#00f2fe]" />
          <div>
            <h1 className="text-3xl font-extrabold">Discover Gigs</h1>
            <p className="text-gray-400 text-sm">Explore open smart contract escrow opportunities.</p>
          </div>
        </div>

        {message && (
          <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 p-4 rounded-xl text-sm mb-6">
            {message}
          </div>
        )}

        {loading ? (
          <div className="flex-1 flex justify-center items-center py-20">
            <div className="w-10 h-10 border-4 border-[#00f2fe] border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : loadError ? (
          <div className="flex-1 flex flex-col justify-center items-center py-20 bg-[#161b22] border border-red-500/20 rounded-3xl">
            <AlertTriangle className="w-16 h-16 text-red-400 mb-4" />
            <h3 className="text-xl font-bold">Could not load gigs</h3>
            <p className="text-red-400 mt-2 text-sm font-mono">{loadError}</p>
            <button onClick={retry} className="btn-secondary mt-4">Retry</button>
          </div>
        ) : gigs.length === 0 ? (
          <div className="flex-1 flex flex-col justify-center items-center py-20 bg-[#161b22] border border-[#30363d] rounded-3xl">
            <Briefcase className="w-16 h-16 text-gray-600 mb-4" />
            <h3 className="text-xl font-bold">No Open Gigs Found</h3>
            <p className="text-gray-400 mt-2 text-sm">Check back later or post a new gig from the Client Portal.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {gigs.map((gig) => (
              <div
                key={gig.id}
                className="vortex-card flex flex-col justify-between"
              >
                <div>
                  <div className="flex justify-between items-start gap-4 mb-4">
                    <h3 className="text-xl font-bold tracking-tight text-white hover:text-[#00f2fe] transition cursor-pointer">
                      {gig.title}
                    </h3>
                    <span className="badge badge-sky flex items-center gap-1.5" style={{ fontSize: '0.875rem' }}>
                      <DollarSign className="w-4 h-4" /> {gig.budgetEth} ETH
                    </span>
                  </div>

                  <p className="text-gray-400 text-sm leading-relaxed mb-6 line-clamp-3">
                    {gig.description}
                  </p>

                  <div className="flex flex-wrap gap-2 mb-6">
                    {(gig.skillsRequired || []).map((skill, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-lg bg-[#0d1117] border border-[#30363d] text-xs font-mono text-gray-300"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>

                  {gig.milestones && gig.milestones.length > 0 && (
                    <div className="mb-6 bg-[#0d1117] border border-[#30363d] p-4 rounded-2xl">
                      <h4 className="text-xs font-mono text-gray-400 uppercase tracking-wider mb-2">Escrow Milestones</h4>
                      <ul className="space-y-1.5 text-xs text-gray-300">
                        {gig.milestones.map((m, idx) => (
                          <li key={idx} className="flex justify-between items-center">
                            <span>M{idx + 1}: {m.description}</span>
                            <span className="font-mono text-[#00f2fe]">{m.paymentPercent}%</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="flex justify-between items-center mt-4 pt-4 border-t border-[#30363d]">
                  <div className="flex items-center gap-2 text-xs text-gray-400 font-mono">
                    <Calendar className="w-4 h-4" />
                    <span>DL: {gig.deadline ? new Date(gig.deadline).toLocaleDateString() : 'None'}</span>
                  </div>

                  {role === 'client' && user && gig.clientId === user.id && (
                    <span className="badge badge-sky">Your gig</span>
                  )}

                  {role === 'freelancer' && user && (gig.applicants || []).some((a) => a.freelancerId === user.id) && (
                    <span className="badge badge-emerald">Applied ✓</span>
                  )}

                  {role === 'freelancer' && !(user && (gig.applicants || []).some((a) => a.freelancerId === user.id)) && (
                    <button
                      onClick={() => setSelectedGig(gig)}
                      className="btn-secondary"
                      style={{ padding: '0.5rem 1rem', fontSize: '0.875rem' }}
                    >
                      Apply for Gig
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Application Modal */}
        {selectedGig && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center p-6 z-50 animate-fade-in">
            <div className="max-w-lg w-full bg-[#161b22] border border-[#30363d] p-8 rounded-3xl shadow-2xl relative">
              <h3 className="text-2xl font-bold mb-2">Apply for "{selectedGig.title}"</h3>
              <p className="text-gray-400 text-sm mb-6">Connect with the client and present your cover letter.</p>

              {error && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl text-sm font-mono mb-4">
                  {error}
                </div>
              )}

              <form onSubmit={handleApplySubmit} className="space-y-6">
                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-gray-400 mb-2">Cover Letter</label>
                  <textarea
                    required
                    rows={6}
                    value={coverLetter}
                    onChange={(e) => setCoverLetter(e.target.value)}
                    placeholder="Describe your qualifications, approach, and availability..."
                    className="w-full bg-[#0d1117] border border-[#30363d] focus:border-[#00f2fe] text-white px-4 py-3 rounded-xl transition outline-none font-sans text-sm resize-none"
                  />
                </div>

                <div className="flex gap-4">
                  <button
                    type="submit"
                    disabled={applying}
                    className="btn-primary"
                    style={{ flex: 1, padding: '0.875rem', justifyContent: 'center' }}
                  >
                    <Send className="w-4 h-4" /> {applying ? 'Submitting...' : 'Send Application'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedGig(null);
                      setError('');
                    }}
                    className="btn-secondary"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
