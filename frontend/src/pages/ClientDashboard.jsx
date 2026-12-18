import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { VortexNavbar } from '../components/VortexNavbar';
import { useVortexWeb3 } from '../context/VortexWeb3Context';
import axios from 'axios';
import { ethers } from 'ethers';
import { Briefcase, DollarSign, Users, Award, Check, Ban, Wallet, Lock, RotateCcw } from 'lucide-react';
import { API_BASE, authHeaders, apiErrorMessage } from '../utils/api';
import { decodeContractError } from '../utils/errors';
import {
  NO_WALLET_MSG,
  DEAL_STATUS_LABELS,
  DEAL_STATUS_BADGES,
  MILESTONE_LABELS,
  milestoneBadge,
  filledGigLabel,
  toEthString,
  hasDealId,
} from '../utils/eth';
import { useMyGigs, useDealData, useDealStatuses } from '../utils/hooks';

const PENDING_PREFIX = 'vortex_pending_link_';

const loadPendingLinks = () => {
  const out = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PENDING_PREFIX)) {
        out[k.slice(PENDING_PREFIX.length)] = JSON.parse(localStorage.getItem(k));
      }
    }
  } catch (e) {
    console.error('Failed to read pending links', e);
  }
  return out;
};

export const ClientDashboard = () => {
  const [activeGig, setActiveGig] = useState(null);
  const [submittingWeb3, setSubmittingWeb3] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectBox, setShowRejectBox] = useState(null);
  const [ratingStars, setRatingStars] = useState(5);
  const [ratingLoading, setRatingLoading] = useState(false);
  const [pendingLinks, setPendingLinks] = useState(loadPendingLinks);
  const [reputations, setReputations] = useState({});

  const { contract, readContract } = useVortexWeb3();
  const reader = readContract || contract;

  const { gigs, loading, error: loadError, refresh } = useMyGigs('client');
  const { statuses, funds, refresh: refreshStatuses } = useDealStatuses(reader, gigs);
  const fundList = Object.values(funds);
  const sumWei = (key) => fundList.reduce((acc, f) => acc + f[key], 0n);
  const fmtEth = (wei) => Number(ethers.formatEther(wei)).toLocaleString('en-US', { maximumFractionDigits: 6 });
  const bigNum = { fontSize: '1.5rem', fontWeight: 800, marginTop: '0.25rem' };
  const activeDealId = activeGig && hasDealId(activeGig) ? activeGig.dealId : null;
  const workspace = useDealData(reader, activeDealId);
  const { milestones, deal } = workspace;

  useEffect(() => {
    if (!reader || gigs.length === 0) return undefined;
    let cancelled = false;
    (async () => {
      const found = {};
      for (const gig of gigs) {
        for (const app of gig.applicants || []) {
          if (found[app.walletAddress] !== undefined) continue;
          try {
            found[app.walletAddress] = Number(await reader.getReputationScore(app.walletAddress));
          } catch (e) {
            console.error(e);
          }
        }
      }
      if (!cancelled) setReputations((prev) => ({ ...prev, ...found }));
    })();
    return () => {
      cancelled = true;
    };
  }, [gigs, reader]);

  const savePending = (gigId, data) => {
    localStorage.setItem(PENDING_PREFIX + gigId, JSON.stringify(data));
    setPendingLinks((p) => ({ ...p, [gigId]: data }));
  };
  const clearPending = (gigId) => {
    localStorage.removeItem(PENDING_PREFIX + gigId);
    setPendingLinks((p) => {
      const next = { ...p };
      delete next[gigId];
      return next;
    });
  };

  const linkDeal = async (gigId, freelancerId, dealId) => {
    try {
      await axios.post(`${API_BASE}/gigs/${gigId}/hire`, { freelancerId, dealId: String(dealId) }, { headers: authHeaders() });
    } catch (err) {
      throw new Error(apiErrorMessage(err, 'Failed to link deal to gig.'), { cause: err });
    }
    clearPending(gigId);
  };

  const handleHire = async (gig, applicant) => {
    setError('');
    setSuccess('');

    if (!contract) {
      setError(NO_WALLET_MSG);
      return;
    }

    setSubmittingWeb3(true);
    let dealId;
    try {
      const descriptions = gig.milestones.map((m) => m.description);
      const percentages = gig.milestones.map((m) => m.paymentPercent);
      const budgetValue = ethers.parseEther(toEthString(gig.budgetEth));

      const tx = await contract.initiateDeal(applicant.walletAddress, descriptions, percentages, { value: budgetValue });
      setSuccess('Transaction sent! Waiting for block validation...');
      const receipt = await tx.wait();

      const event = receipt.logs
        .map((log) => {
          try {
            return contract.interface.parseLog(log);
          } catch {
            return null;
          }
        })
        .find((log) => log && log.name === 'DealInitiated');

      if (!event) {
        throw new Error(
          `The transaction was mined (tx ${tx.hash}) but the DealInitiated event could not be found, so the deal was not linked to the gig. Check the chain for the new deal id.`,
          { cause: receipt }
        );
      }
      dealId = event.args.dealId.toString();
    } catch (err) {
      console.error(err);
      setSuccess('');
      setError(err?.message?.startsWith('The transaction was mined') ? err.message : decodeContractError(err, 'Hiring transaction failed.'));
      setSubmittingWeb3(false);
      return;
    }

    const pending = { freelancerId: applicant.freelancerId, dealId };
    savePending(gig.id, pending);
    try {
      setSuccess(`Escrow transaction validated! Deal #${dealId} initialized on-chain. Linking to gig...`);
      await linkDeal(gig.id, applicant.freelancerId, dealId);
      setSuccess(`Freelancer successfully hired. Escrow deal #${dealId} linked to the gig.`);
      refresh();
    } catch (err) {
      setSuccess('');
      setError(`Escrow deal #${dealId} was created on-chain but linking it to the gig failed: ${err.message}`);
    } finally {
      setSubmittingWeb3(false);
    }
  };

  const handleRetryLink = async (gigId) => {
    const pending = pendingLinks[gigId];
    if (!pending) return;
    setError('');
    setSuccess('');
    setSubmittingWeb3(true);
    try {
      await linkDeal(gigId, pending.freelancerId, pending.dealId);
      setSuccess(`Escrow deal #${pending.dealId} linked to the gig.`);
      refresh();
    } catch (err) {
      setError(`Escrow deal #${pending.dealId} was created on-chain but linking it to the gig failed: ${err.message}`);
    } finally {
      setSubmittingWeb3(false);
    }
  };

  const handleOpenWorkspace = (gig) => {
    setError('');
    setSuccess('');
    setShowRejectBox(null);
    setRejectionReason('');
    setActiveGig(gig);
  };

  const afterWrite = () => {
    workspace.reload();
    refreshStatuses();
    refresh();
  };

  const handleApproveMilestone = async (milestoneIdx) => {
    setError('');
    setSuccess('');
    if (!contract) {
      setError(NO_WALLET_MSG);
      return;
    }
    setSubmittingWeb3(true);
    try {
      const tx = await contract.validateMilestone(activeGig.dealId, milestoneIdx);
      setSuccess('Releasing milestone funds... waiting for confirmation');
      await tx.wait();
      setSuccess('Milestone successfully validated. Funds released to freelancer!');
      afterWrite();
    } catch (err) {
      console.error(err);
      setSuccess('');
      setError(decodeContractError(err, 'Milestone validation failed.'));
    } finally {
      setSubmittingWeb3(false);
    }
  };

  const handleRejectMilestone = async (milestoneIdx) => {
    if (!rejectionReason.trim()) {
      setError('Please provide a rejection reason.');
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
      const tx = await contract.declineMilestone(activeGig.dealId, milestoneIdx, rejectionReason.trim());
      setSuccess('Declining milestone deliverable... waiting for confirmation');
      await tx.wait();
      const strikes = (milestones[milestoneIdx]?.rejectionsReceived ?? 0) + 1;
      setSuccess(
        strikes >= 2
          ? 'Deliverable declined (strike 2/2). The deal has moved to arbitration.'
          : 'Deliverable declined (strike 1/2). Freelancer has been notified.'
      );
      setShowRejectBox(null);
      setRejectionReason('');
      afterWrite();
    } catch (err) {
      console.error(err);
      setSuccess('');
      setError(decodeContractError(err, 'Rejection operation failed.'));
    } finally {
      setSubmittingWeb3(false);
    }
  };

  const handleRateFreelancer = async () => {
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
      setSuccess('Rating submitted successfully! Reputation score updated.');
      afterWrite();
    } catch (err) {
      console.error(err);
      setSuccess('');
      setError(decodeContractError(err, 'Failed to submit rating.'));
    } finally {
      setRatingLoading(false);
    }
  };

  const dealStatus = deal?.status;
  const canRate = dealStatus === 1 || dealStatus === 3;

  return (
    <div className="min-h-screen bg-[#0d1117] text-white flex flex-col font-sans">
      <VortexNavbar />

      <main className="max-w-6xl w-full mx-auto px-6 py-12 flex-1 flex flex-col md:flex-row gap-8">
        {/* Left column - Gigs List */}
        <div className="flex-1 space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-extrabold">Client Portal</h1>
              <p className="text-gray-400 text-sm">Manage your open postings and escrow progress.</p>
            </div>
            <Link to="/client/post-job" className="btn-primary">
              Post a Gig
            </Link>
          </div>

          {fundList.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="vortex-card">
                <p className="text-xs text-gray-400 flex items-center gap-1.5"><Wallet className="w-4 h-4" /> Total Paid</p>
                <p className="text-emerald-400" style={bigNum}>{fmtEth(sumWei('released'))} ETH</p>
                <p className="text-xs text-gray-500" style={{ marginTop: '0.25rem' }}>Released to freelancers</p>
              </div>
              <div className="vortex-card">
                <p className="text-xs text-gray-400 flex items-center gap-1.5"><Lock className="w-4 h-4" /> Locked in Escrow</p>
                <p style={{ ...bigNum, color: '#00f2fe' }}>{fmtEth(sumWei('locked'))} ETH</p>
                <p className="text-xs text-gray-500" style={{ marginTop: '0.25rem' }}>Waiting for milestone approval</p>
              </div>
              <div className="vortex-card">
                <p className="text-xs text-gray-400 flex items-center gap-1.5"><RotateCcw className="w-4 h-4" /> Refunded</p>
                <p style={bigNum}>{fmtEth(sumWei('refunded'))} ETH</p>
                <p className="text-xs text-gray-500" style={{ marginTop: '0.25rem' }}>Returned to you by arbitration</p>
              </div>
            </div>
          )}

          {(error || loadError) && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl text-sm font-mono flex justify-between items-center gap-4">
              <span>{error || loadError}</span>
              {!error && loadError && (
                <button onClick={refresh} className="btn-secondary" style={{ padding: '0.25rem 0.75rem', fontSize: '0.75rem' }}>
                  Retry
                </button>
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
              <h3 className="text-lg font-bold">No posted gigs</h3>
              <p className="text-gray-400 mt-1 text-sm">Get started by creating your first contract project.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {gigs.map((gig) => {
                const label = filledGigLabel(statuses[String(gig.dealId)]);
                const gf = gig.status === 'filled' ? funds[String(gig.dealId)] : null;
                const pending = pendingLinks[gig.id];
                return (
                  <div key={gig.id} className="vortex-card space-y-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="text-xl font-bold">{gig.title}</h3>
                        <span
                          className={`badge ${gig.status === 'open' ? 'badge-sky' : label.badge}`}
                          style={{ marginTop: '0.5rem' }}
                        >
                          {gig.status === 'open' ? 'Discover Board' : label.text}
                        </span>
                      </div>
                      <span className="badge badge-sky flex items-center gap-1.5" style={{ fontSize: '1rem', padding: '0.5rem 1rem' }}>
                        <DollarSign className="w-4 h-4" /> {gig.budgetEth} ETH
                      </span>
                    </div>

                    {pending && gig.status === 'open' && (
                      <div className="bg-amber-500/10 border border-amber-500/20 text-amber-300 p-3 rounded-xl text-xs space-y-2">
                        <p>
                          Escrow deal #{pending.dealId} was created on-chain but linking it to this gig has not completed.
                        </p>
                        <button
                          disabled={submittingWeb3}
                          onClick={() => handleRetryLink(gig.id)}
                          className="btn-primary"
                          style={{ padding: '0.4rem 0.9rem', fontSize: '0.75rem' }}
                        >
                          Retry linking deal #{pending.dealId}
                        </button>
                      </div>
                    )}

                    {gig.status === 'open' && (
                      <div className="bg-[#0d1117] p-4 border border-[#30363d] rounded-2xl">
                        <h4 className="text-xs font-mono text-gray-400 uppercase tracking-wider mb-4 flex items-center gap-1">
                          <Users className="w-4 h-4" /> Applicants ({gig.applicants.length})
                        </h4>
                        {gig.applicants.length === 0 ? (
                          <p className="text-xs text-gray-500">Waiting for freelancers to apply...</p>
                        ) : (
                          <div className="space-y-4 divide-y divide-[#30363d]">
                            {gig.applicants.map((app, index) => (
                              <div key={index} className={`pt-4 ${index === 0 ? 'pt-0' : ''}`}>
                                <div className="flex justify-between items-start gap-4">
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="font-bold text-sm">{app.name}</span>
                                      {reputations[app.walletAddress] !== undefined && (
                                        <span className="badge badge-emerald flex items-center gap-1 text-[10px] px-1.5 py-0.5">
                                          <Award className="w-3 h-3" />
                                          {reputations[app.walletAddress] === 0 ? 'New' : (reputations[app.walletAddress] / 10).toFixed(1)}
                                        </span>
                                      )}
                                    </div>
                                    <span className="block text-xs font-mono text-gray-400">{app.walletAddress}</span>
                                  </div>
                                  <button
                                    disabled={submittingWeb3 || !!pending}
                                    onClick={() => handleHire(gig, app)}
                                    className="btn-primary"
                                    style={{ padding: '0.5rem 1rem', fontSize: '0.75rem' }}
                                  >
                                    {submittingWeb3 ? 'Signing...' : 'Hire & Escrow'}
                                  </button>
                                </div>
                                <p className="text-xs text-gray-300 bg-[#161b22] p-3 rounded-lg border border-[#30363d] mt-2 italic">
                                  &quot;{app.coverLetter}&quot;
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {gf && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                        <div className="flex justify-between text-xs text-gray-400">
                          <span>Paid: <span className="text-emerald-400 font-bold">{fmtEth(gf.released)} ETH</span> of {fmtEth(gf.total)} ETH</span>
                          {gf.refunded > 0n && <span>Refunded: {fmtEth(gf.refunded)} ETH</span>}
                        </div>
                        <div style={{ width: '100%', height: '8px', background: '#30363d', borderRadius: '9999px', overflow: 'hidden' }}>
                          <div style={{ height: '100%', background: '#34d399', width: `${gf.total > 0n ? Number((gf.released * 100n) / gf.total) : 0}%` }}></div>
                        </div>
                      </div>
                    )}

                    {gig.status === 'filled' && (
                      <button
                        onClick={() => handleOpenWorkspace(gig)}
                        className="btn-secondary"
                        style={{ width: '100%', justifyContent: 'center' }}
                      >
                        Access Active Escrow Workspace
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right column - Escrow Workspace Details */}
        {activeGig && (
          <div className="w-full md:w-96 bg-[#161b22] border border-[#30363d] p-6 rounded-3xl self-start space-y-6 shadow-xl relative">
            <h2 className="text-2xl font-bold flex items-center gap-2">
              <Award className="w-6 h-6 text-[#00f2fe]" /> Escrow Progress
            </h2>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-gray-400 font-mono">ON-CHAIN DEAL: #{activeGig.dealId}</p>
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
                  const strikes = m.rejectionsReceived;
                  return (
                    <div key={idx} className="bg-[#0d1117] p-4 border border-[#30363d] rounded-2xl space-y-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="font-bold text-sm">M{idx + 1}: {m.description}</span>
                          <span className="block text-xs font-mono text-[#00f2fe]">{m.percentOfBudget}% of Escrow</span>
                        </div>
                        <span className={`badge ${milestoneBadge(mStatus)}`}>{MILESTONE_LABELS[mStatus] ?? 'Unknown'}</span>
                      </div>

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

                      {strikes > 0 && (
                        <p className="text-xs font-mono text-amber-400">Strikes: {strikes}/2</p>
                      )}

                      {mStatus === 1 && dealStatus === 0 && !submittingWeb3 && (
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleApproveMilestone(idx)}
                            className="btn-primary"
                            style={{ flex: 1, padding: '0.5rem', fontSize: '0.75rem', justifyContent: 'center' }}
                          >
                            <Check className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            onClick={() => setShowRejectBox(idx)}
                            className="btn-danger"
                            style={{ flex: 1, padding: '0.5rem', fontSize: '0.75rem', justifyContent: 'center' }}
                          >
                            <Ban className="w-3.5 h-3.5" /> Decline
                          </button>
                        </div>
                      )}

                      {showRejectBox === idx && mStatus === 1 && dealStatus === 0 && (
                        <div className="space-y-3 pt-3 border-t border-[#30363d]">
                          <p className="text-xs font-mono text-amber-400">Strike {strikes + 1}/2</p>
                          {strikes + 1 >= 2 && (
                            <p className="text-xs text-red-400">
                              Warning: this is the second decline for this milestone. Declining will send the deal to arbitration.
                            </p>
                          )}
                          <input
                            type="text"
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            placeholder="Decline message / required changes..."
                            className="vortex-input-box text-xs"
                          />
                          <button
                            disabled={submittingWeb3}
                            onClick={() => handleRejectMilestone(idx)}
                            className="btn-danger"
                            style={{ width: '100%', padding: '0.5rem', fontSize: '0.75rem', justifyContent: 'center' }}
                          >
                            Confirm Rejection
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Rating Trigger */}
            {deal && canRate && (
              <div className="border-t border-[#30363d] pt-6 space-y-4">
                <h4 className="text-sm font-bold flex items-center gap-1.5 text-emerald-400">
                  <Award className="w-5 h-5" /> {dealStatus === 1 ? 'Escrow Complete!' : 'Deal Settled'}
                </h4>
                {deal.clientRated ? (
                  <p className="text-sm text-emerald-400">★ You have successfully rated the freelancer for this deal.</p>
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
                      onClick={handleRateFreelancer}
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
