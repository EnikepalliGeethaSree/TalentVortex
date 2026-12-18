import { useState } from 'react';
import { formatEther } from 'ethers';
import { VortexNavbar } from '../components/VortexNavbar';
import { useVortexWeb3 } from '../context/VortexWeb3Context';
import { Briefcase, DollarSign, Award, Send, AlertTriangle, MessageSquare, Wallet } from 'lucide-react';
import { decodeContractError } from '../utils/errors';
import {
  NO_WALLET_MSG,
  DEAL_STATUS_LABELS,
  DEAL_STATUS_BADGES,
  MILESTONE_LABELS,
  milestoneBadge,
  filledGigLabel,
  hasDealId,
} from '../utils/eth';
import { useMyGigs, useDealData, useDealStatuses } from '../utils/hooks';

export const FreelancerDashboard = () => {
  const [activeGig, setActiveGig] = useState(null);
  const [cids, setCids] = useState({});
  const [submittingWeb3, setSubmittingWeb3] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [ratingStars, setRatingStars] = useState(5);
  const [ratingLoading, setRatingLoading] = useState(false);

  const { contract, readContract } = useVortexWeb3();
  const reader = readContract || contract;

  const { gigs, loading, error: loadError, refresh } = useMyGigs('freelancer');
  const { statuses, funds, refresh: refreshStatuses } = useDealStatuses(reader, gigs);
  const fundList = Object.values(funds);
  const sumWei = (key) => fundList.reduce((acc, f) => acc + f[key], 0n);
  const totalEarnedWei = sumWei('released');
  const totalPendingWei = sumWei('locked');
  const fmtEth = (wei) => Number(formatEther(wei)).toLocaleString('en-US', { maximumFractionDigits: 6 });
  const completedCount = Object.values(statuses).filter((s) => s === 1 || s === 3).length;
  const activeDealId = activeGig && hasDealId(activeGig) ? activeGig.dealId : null;
  const workspace = useDealData(reader, activeDealId);
  const { milestones, deal } = workspace;
  const dealStatus = deal?.status;

  const handleOpenWorkspace = (gig) => {
    setError('');
    setSuccess('');
    setCids({});
    setActiveGig(gig);
  };

  const afterWrite = () => {
    workspace.reload();
    refreshStatuses();
    refresh();
  };

  const setCid = (idx, value) => setCids((c) => ({ ...c, [idx]: value }));

  const generateMockCid = (idx) => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = 'Qm';
    for (let i = 0; i < 44; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setCid(idx, result);
  };

  const handleSubmitMilestone = async (milestoneIdx) => {
    const cid = (cids[milestoneIdx] || '').trim();
    if (!cid) {
      setError('Please provide or generate an IPFS Deliverable CID.');
      return;
    }
    setError('');
    setSuccess('');
    if (!contract) {
      setError(NO_WALLET_MSG);
      return;
    }

    setSubmittingWeb3(true);
    try {
      const tx = await contract.reportDeliverable(activeGig.dealId, milestoneIdx, cid);
      setSuccess('Transaction submitted. Awaiting block confirmation...');
      await tx.wait();
      setSuccess('Deliverable successfully registered on the blockchain escrow!');
      setCid(milestoneIdx, '');
      afterWrite();
    } catch (err) {
      console.error(err);
      setSuccess('');
      setError(decodeContractError(err, 'Deliverable submission failed.'));
    } finally {
      setSubmittingWeb3(false);
    }
  };

  const handleRaiseDispute = async () => {
    setError('');
    setSuccess('');
    if (!contract) {
      setError(NO_WALLET_MSG);
      return;
    }
    setSubmittingWeb3(true);
    try {
      const tx = await contract.raiseArbitration(activeGig.dealId);
      setSuccess('Submitting dispute request... waiting for block confirmation');
      await tx.wait();
      setSuccess('Arbitration initialized. Platform administrator has been notified.');
      afterWrite();
    } catch (err) {
      console.error(err);
      setSuccess('');
      setError(decodeContractError(err, 'Arbitration request failed.'));
    } finally {
      setSubmittingWeb3(false);
    }
  };

  const handleRateClient = async () => {
    setError('');
    setSuccess('');
    if (!contract) {
      setError(NO_WALLET_MSG);
      return;
    }
    setRatingLoading(true);
    try {
      const tx = await contract.rateParticipant(activeGig.dealId, ratingStars);
      setSuccess('Submitting rating to the blockchain...');
      await tx.wait();
      setSuccess('Rating submitted successfully! Client reputation score updated.');
      afterWrite();
    } catch (err) {
      console.error(err);
      setSuccess('');
      setError(decodeContractError(err, 'Failed to submit rating.'));
    } finally {
      setRatingLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0d1117] text-white flex flex-col font-sans">
      <VortexNavbar />

      <main className="max-w-6xl w-full mx-auto px-6 py-12 flex-1 flex flex-col md:flex-row gap-8">
        {/* Left column - Hired Gigs */}
        <div className="flex-1 space-y-6">
          <div>
            <h1 className="text-3xl font-extrabold">Freelancer Portal</h1>
            <p className="text-gray-400 text-sm">Track your active contracts, submit work, and view client responses.</p>
          </div>

          {gigs.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="vortex-card">
                <p className="text-xs text-gray-400 flex items-center gap-1.5"><Wallet className="w-4 h-4" /> Total Earned</p>
                <p className="text-emerald-400" style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: '0.25rem' }}>{fmtEth(totalEarnedWei)} ETH</p>
                <p className="text-xs text-gray-500" style={{ marginTop: '0.25rem' }}>Paid to your wallet from escrow</p>
              </div>
              <div className="vortex-card">
                <p className="text-xs text-gray-400 flex items-center gap-1.5"><DollarSign className="w-4 h-4" /> Still in Escrow</p>
                <p style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: '0.25rem', color: '#00f2fe' }}>{fmtEth(totalPendingWei)} ETH</p>
                <p className="text-xs text-gray-500" style={{ marginTop: '0.25rem' }}>Released as milestones are approved</p>
              </div>
              <div className="vortex-card">
                <p className="text-xs text-gray-400 flex items-center gap-1.5"><Briefcase className="w-4 h-4" /> Contracts</p>
                <p style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: '0.25rem' }}>{completedCount} / {gigs.length}</p>
                <p className="text-xs text-gray-500" style={{ marginTop: '0.25rem' }}>Finished / total hired gigs</p>
              </div>
            </div>
          )}

          {(error || loadError) && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl text-sm font-mono flex justify-between items-center gap-4">
              <span>{error || loadError}</span>
              {!error && loadError && (
                <button onClick={refresh} className="btn-secondary" style={{ padding: '0.25rem 0.75rem', fontSize: '0.75rem' }}>Retry</button>
              )}
            </div>
          )}

          {success && (
            <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 p-4 rounded-xl text-sm font-mono">
              {success}
            </div>
          )}

          {loading ? (
            <div className="flex justify-center items-center py-20">
              <div className="w-8 h-8 border-4 border-[#00f2fe] border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : gigs.length === 0 ? (
            <div className="text-center py-20 bg-[#161b22] border border-[#30363d] rounded-3xl">
              <Briefcase className="w-12 h-12 text-gray-600 mx-auto mb-4" />
              <h3 className="text-lg font-bold">No active gigs</h3>
              <p className="text-gray-400 mt-1 text-sm">Explore open postings on the Discover page to apply.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {gigs.map(gig => {
                const label = filledGigLabel(statuses[String(gig.dealId)]);
                const gf = funds[String(gig.dealId)];
                return (
                <div key={gig.id} className="vortex-card space-y-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="text-xl font-bold">{gig.title}</h3>
                      <span className={`badge ${label.badge}`} style={{ marginTop: '0.5rem' }}>
                        {label.text}
                      </span>
                    </div>
                    <span className="badge badge-sky flex items-center gap-1.5" style={{ fontSize: '1rem', padding: '0.5rem 1rem' }}>
                      <DollarSign className="w-4 h-4" /> {gig.budgetEth} ETH
                    </span>
                  </div>

                  {gf && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      <div className="flex justify-between text-xs text-gray-400">
                        <span>Earned: <span className="text-emerald-400 font-bold">{fmtEth(gf.released)} ETH</span> of {fmtEth(gf.total)} ETH</span>
                        {gf.refunded > 0n && <span>Refunded to client: {fmtEth(gf.refunded)} ETH</span>}
                      </div>
                      <div style={{ width: '100%', height: '8px', background: '#30363d', borderRadius: '9999px', overflow: 'hidden' }}>
                        <div style={{ height: '100%', background: '#34d399', width: `${gf.total > 0n ? Number((gf.released * 100n) / gf.total) : 0}%` }}></div>
                      </div>
                    </div>
                  )}

                  <button
                    onClick={() => handleOpenWorkspace(gig)}
                    className="btn-secondary"
                    style={{ width: '100%', justifyContent: 'center' }}
                  >
                    Open Escrow Workspace
                  </button>
                </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right column - Escrow Progress Workspace */}
        {activeGig && (
          <div className="w-full md:w-96 bg-[#161b22] border border-[#30363d] p-6 rounded-3xl self-start space-y-6 shadow-xl relative">
            <h2 className="text-2xl font-bold flex items-center gap-2">
              <Award className="w-6 h-6 text-[#00f2fe]" /> Escrow Workspace
            </h2>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-gray-400 font-mono">ON-CHAIN DEALID: #{activeGig.dealId}</p>
              {deal && (
                <span className={`badge ${DEAL_STATUS_BADGES[deal.status]}`}>{DEAL_STATUS_LABELS[deal.status]}</span>
              )}
            </div>

            {dealStatus === 2 && (
              <div className="bg-purple-500/10 border border-purple-500/20 text-purple-300 p-3 rounded-xl text-xs">
                This deal is in arbitration; the platform admin will settle the locked funds.
              </div>
            )}
            {dealStatus === 3 && (
              <div className="bg-gray-500/10 border border-gray-500/20 text-gray-300 p-3 rounded-xl text-xs">
                This deal was settled by the platform admin.
              </div>
            )}

            <div className="space-y-4">
              {hasDealId(activeGig) === false ? (
                <p className="text-xs text-gray-500">This gig has no on-chain deal linked yet.</p>
              ) : workspace.error ? (
                <div className="text-xs text-red-400 space-y-2">
                  <p>{workspace.error}</p>
                  <button onClick={workspace.reload} className="btn-secondary" style={{ padding: '0.25rem 0.75rem', fontSize: '0.75rem' }}>
                    Retry
                  </button>
                </div>
              ) : workspace.loading ? (
                <p className="text-xs text-gray-500">Loading live milestone configurations...</p>
              ) : (
                milestones.map((m, idx) => {
                  const mStatus = m.status;
                  return (
                    <div key={idx} className="bg-[#0d1117] p-4 border border-[#30363d] rounded-2xl space-y-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="font-bold text-sm">M{idx + 1}: {m.description}</span>
                          <span className="block text-xs font-mono text-[#00f2fe]">{m.percentOfBudget}% of Escrow</span>
                        </div>
                        <span className={`badge ${milestoneBadge(mStatus)}`}>{MILESTONE_LABELS[mStatus] ?? 'Unknown'}</span>
                      </div>

                      {mStatus === 3 && m.rejectionMessage && (
                        <div className="bg-red-500/5 border border-red-500/10 text-red-400 p-3 rounded-xl text-xs space-y-1">
                          <span className="font-bold block flex items-center gap-1">
                            <MessageSquare className="w-3.5 h-3.5" /> Decline Reason:
                          </span>
                          <p className="italic">"{m.rejectionMessage}"</p>
                          <span className="block text-xxs font-mono text-gray-400 mt-1">Rejections received: {m.rejectionsReceived}/2</span>
                        </div>
                      )}

                      {m.ipfsDeliverableCID && (
                        <div className="text-xs">
                          <span className="text-gray-400 font-mono">CID:</span>{' '}
                          <a
                            href={`https://ipfs.io/ipfs/${m.ipfsDeliverableCID}`}
                            target="_blank"
                            rel="noreferrer"
                            className="glow-teal-text font-mono break-all"
                          >
                            {m.ipfsDeliverableCID}
                          </a>
                        </div>
                      )}

                      {(mStatus === 0 || mStatus === 3) && dealStatus === 0 && !submittingWeb3 && (
                        <div className="space-y-3 pt-2">
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={cids[idx] || ''}
                              onChange={(e) => setCid(idx, e.target.value)}
                              placeholder="Enter deliverable IPFS CID"
                              className="vortex-input-box text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => generateMockCid(idx)}
                              className="btn-secondary"
                              style={{ padding: '0.25rem 0.5rem', fontSize: '10px' }}
                            >
                              Mock CID
                            </button>
                          </div>
                          <button
                            onClick={() => handleSubmitMilestone(idx)}
                            className="btn-primary"
                            style={{ width: '100%', padding: '0.5rem', fontSize: '0.75rem', justifyContent: 'center' }}
                          >
                            <Send className="w-3 h-3" /> Submit Milestone Deliverable
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Dispute Trigger */}
            {dealStatus === 0 && milestones.some(m => m.status === 3) && (
              <div className="border-t border-[#30363d] pt-6 space-y-3">
                <div className="flex items-center gap-1.5 text-amber-400 text-sm font-bold">
                  <AlertTriangle className="w-5 h-5" /> Request Platform Arbitration
                </div>
                <p className="text-xs text-gray-400">
                  Negotiations stalled? Set this deal into arbitration. The system administrator will examine delivered materials and resolve locked funds.
                </p>
                <button
                  disabled={submittingWeb3}
                  onClick={handleRaiseDispute}
                  className="btn-danger"
                  style={{ width: '100%', padding: '0.75rem', fontSize: '0.75rem', justifyContent: 'center' }}
                >
                  {submittingWeb3 ? 'Requesting...' : 'Raise Formal Dispute'}
                </button>
              </div>
            )}

            {/* Rating Trigger */}
            {deal && (dealStatus === 1 || dealStatus === 3) && (
              <div className="border-t border-[#30363d] pt-6 space-y-4">
                <h4 className="text-sm font-bold flex items-center gap-1.5 text-emerald-400">
                  <Award className="w-5 h-5" /> {dealStatus === 1 ? 'Escrow Complete!' : 'Deal Settled'}
                </h4>
                {deal.freelancerRated ? (
                  <p className="text-sm text-emerald-400">★ You have successfully rated the client for this deal.</p>
                ) : (
                  <>
                    <p className="text-xs text-gray-400">Rate your collaboration experience to lock in reputation points:</p>
                    <div className="flex gap-2 justify-center">
                      {[1, 2, 3, 4, 5].map((stars) => (
                        <button
                          key={stars}
                          onClick={() => setRatingStars(stars)}
                          className={`text-xl transition ${stars <= ratingStars ? 'text-amber-400' : 'text-gray-600'}`}
                          style={{ background: 'none' }}
                        >
                          ★
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={handleRateClient}
                      disabled={ratingLoading}
                      className="btn-primary"
                      style={{ width: '100%', justifyContent: 'center' }}
                    >
                      {ratingLoading ? 'Submitting...' : 'Submit Feedback'}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
