import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { VortexNavbar } from '../components/VortexNavbar';
import axios from 'axios';
import { FilePlus, Plus, Trash, Sliders } from 'lucide-react';
import { API_BASE, authHeaders } from '../utils/api';
import { tryParseEther } from '../utils/eth';

export const PostGig = () => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [skills, setSkills] = useState('');
  const [budgetEth, setBudgetEth] = useState('');
  const [deadline, setDeadline] = useState('');
  const [milestones, setMilestones] = useState([
    { description: 'Initial Scope / Prototype', paymentPercent: 30 },
    { description: 'Final Implementation', paymentPercent: 70 }
  ]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  const addMilestone = () => {
    if (milestones.length >= 5) {
      setError('A maximum of 5 milestones is allowed per gig.');
      return;
    }
    setError('');
    setMilestones([...milestones, { description: '', paymentPercent: 0 }]);
  };

  const removeMilestone = (index) => {
    setError('');
    setMilestones(milestones.filter((_, idx) => idx !== index));
  };

  const handleMilestoneChange = (index, field, value) => {
    setError('');
    setMilestones((prev) =>
      prev.map((m, i) => {
        if (i !== index) return m;
        if (field === 'paymentPercent') {
          const n = Math.round(Number(value));
          return { ...m, paymentPercent: Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0 };
        }
        return { ...m, [field]: value };
      })
    );
  };

  const getPercentageSum = () => {
    return milestones.reduce((sum, m) => sum + m.paymentPercent, 0);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const budgetWei = tryParseEther(budgetEth);
    if (budgetWei === null || budgetWei <= 0n) {
      setError('Budget must be a positive number with at most 18 decimal places.');
      return;
    }
    if (milestones.some((m) => !m.description.trim())) {
      setError('Every milestone needs a description.');
      return;
    }
    const sum = getPercentageSum();
    if (sum !== 100) {
      setError(`Milestone splits must equal exactly 100%. Current sum: ${sum}%`);
      return;
    }

    setLoading(true);
    try {
      const skillsArray = skills.split(',').map(s => s.trim()).filter(Boolean);
      await axios.post(
        `${API_BASE}/gigs`,
        {
          title,
          description,
          skillsRequired: skillsArray,
          budgetEth: parseFloat(budgetEth),
          deadline: deadline || undefined,
          milestones: milestones.map((m) => ({ ...m, description: m.description.trim() }))
        },
        { headers: authHeaders() }
      );
      navigate('/portal/client');
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'Failed to post gig details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0d1117] text-white flex flex-col font-sans">
      <VortexNavbar />

      <main className="max-w-3xl w-full mx-auto px-6 py-12 flex-1">
        <div className="flex items-center gap-3 mb-8">
          <FilePlus className="w-8 h-8 text-[#00f2fe]" />
          <div>
            <h1 className="text-3xl font-extrabold">Post a New Gig</h1>
            <p className="text-gray-400 text-sm">Define deliverables, set budget, and establish progressive milestones.</p>
          </div>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl text-sm font-mono mb-6">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-8 bg-[#161b22] border border-[#30363d] p-8 rounded-3xl shadow-xl">
          <div className="space-y-6">
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-gray-400 mb-2">Gig Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Design a Decentralized Landing Page"
                className="vortex-input-box"
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-gray-400 mb-2">Description</label>
              <textarea
                required
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detail the scope of work, technical requirements, and deliverable standards..."
                className="vortex-input-box font-sans text-sm resize-none"
                style={{ height: 'auto' }}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-gray-400 mb-2">Total Budget (ETH)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={budgetEth}
                  onChange={(e) => setBudgetEth(e.target.value)}
                  placeholder="0.5"
                  className="vortex-input-box"
                />
              </div>

              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-gray-400 mb-2">Required Skills (Comma separated)</label>
                <input
                  type="text"
                  required
                  value={skills}
                  onChange={(e) => setSkills(e.target.value)}
                  placeholder="Solidity, React, Tailwind"
                  className="vortex-input-box"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-gray-400 mb-2">Deadline (Optional)</label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="vortex-input-box font-mono"
              />
            </div>
          </div>

          <div className="border-t border-[#30363d] pt-8">
            <div className="flex justify-between items-center mb-6">
              <div className="flex items-center gap-2">
                <Sliders className="w-5 h-5 text-[#00f2fe]" />
                <h3 className="text-lg font-bold">Escrow Milestones</h3>
              </div>
              <button
                type="button"
                onClick={addMilestone}
                className="btn-secondary"
                style={{ padding: '0.375rem 0.75rem', fontSize: '0.75rem' }}
              >
                <Plus className="w-3.5 h-3.5" /> Add Milestone
              </button>
            </div>

            <div className="space-y-4">
              {milestones.map((m, idx) => (
                <div key={idx} className="bg-[#0d1117] p-4 border border-[#30363d] rounded-2xl flex flex-col md:flex-row md:items-center gap-4">
                  <div className="flex-1">
                    <input
                      type="text"
                      required
                      value={m.description}
                      onChange={(e) => handleMilestoneChange(idx, 'description', e.target.value)}
                      placeholder={`Milestone #${idx + 1} description`}
                      className="w-full bg-transparent border-b border-[#30363d] focus:border-[#00f2fe] text-white py-1 transition outline-none text-sm font-sans"
                    />
                  </div>

                  <div className="w-full md:w-48 flex items-center gap-3">
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={m.paymentPercent}
                      onChange={(e) => handleMilestoneChange(idx, 'paymentPercent', e.target.value)}
                      className="flex-1"
                    />
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      aria-label={`Milestone ${idx + 1} percentage`}
                      value={m.paymentPercent}
                      onChange={(e) => handleMilestoneChange(idx, 'paymentPercent', e.target.value)}
                      className="w-16 bg-[#161b22] border border-[#30363d] rounded-lg px-2 py-1 text-sm font-mono text-right"
                    />
                    <span className="font-mono text-sm">%</span>
                  </div>

                  {milestones.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeMilestone(idx)}
                      className="p-1 text-gray-500 hover:text-red-400 transition ml-auto md:ml-0"
                      style={{ background: 'none' }}
                    >
                      <Trash className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-4 flex justify-between items-center text-xs font-mono text-gray-400 bg-[#0d1117] p-3 border border-[#30363d] rounded-xl">
              <span>Total Milestones: {milestones.length}</span>
              <span className={getPercentageSum() === 100 ? 'text-emerald-400' : 'text-amber-400'}>
                Allocated Sum: {getPercentageSum()}% / 100%
              </span>
            </div>
          </div>

          <div className="flex gap-4">
            <button
              type="submit"
              disabled={loading}
              className="btn-primary"
              style={{ flex: 1, padding: '1rem', justifyContent: 'center' }}
            >
              {loading ? 'Posting...' : 'Publish Gig'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/portal/client')}
              className="btn-secondary"
            >
              Cancel
            </button>
          </div>
        </form>
      </main>
    </div>
  );
};
