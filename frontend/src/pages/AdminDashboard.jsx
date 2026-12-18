import { useState, useEffect } from 'react';
import { VortexNavbar } from '../components/VortexNavbar';
import { useVortexWeb3 } from '../context/VortexWeb3Context';
import { ethers } from 'ethers';
import { ShieldCheck, Scale, Award, Check, AlertTriangle } from 'lucide-react';
import { decodeContractError } from '../utils/errors';
import {
  NO_WALLET_MSG,
  DEAL_STATUS_LABELS,
  DEAL_STATUS_BADGES,
  MILESTONE_LABELS,
  milestoneBadge,
  normalizeDeal,
  normalizeMilestone,
  splitWei,
  tryParseEther,
} from '../utils/eth';

const fmt = (wei) => ethers.formatEther(wei);

export const AdminDashboard = () => {
  const [dealId, setDealId] = useState('');
  const [freelancerPayout, setFreelancerPayout] = useState('');
  const [clientRefund, setClientRefund] = useState('');
  const [dealDetails, setDealDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [disputes, setDisputes] = useState({ loading: true, items: [], error: '' });
  const [disputeTick, setDisputeTick] = useState(0);

  const { contract, readContract } = useVortexWeb3();
  const reader = readContract || contract;

  // Open disputes: scan every deal and keep those in Arbitrating (2).
  useEffect(() => {
    if (!reader) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const count = Number(await reader.dealCount());
        const items = [];
        for (let id = 1; id <= count; id++) {
          const d = await reader.deals(id);
          if (Number(d.status) === 2) items.push(normalizeDeal(d));
        }
        if (!cancelled) setDisputes({ loading: false, items, error: '' });
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setDisputes({ loading: false, items: [], error: decodeContractError(err, 'Failed to load open disputes.') });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reader, disputeTick]);

  // Loads a deal into the inspector. Never touches the success/error messages.
  const refreshDeal = async (idStr) => {
    if (!reader) throw new Error('Blockchain connection unavailable. Is the local node running on :8545?');
    const id = BigInt(idStr);
    const count = await reader.dealCount();
    if (id < 1n || id > count) throw new Error(`Deal #${idStr} does not exist (deal count is ${count}).`);
    const [rawDeal, rawMilestones] = await Promise.all([reader.deals(id), reader.getDealMilestones(id)]);
    const deal = normalizeDeal(rawDeal);
    setDealDetails({ ...deal, milestones: Array.from(rawMilestones).map(normalizeMilestone) });
    const split = splitWei(deal.locked);
    setFreelancerPayout(fmt(split.freelancer));
    setClientRefund(fmt(split.client));
  };

  const fetchDealDetails = async (idOverride) => {
    const idStr = String(idOverride ?? dealId).trim();
    if (!/^\d+$/.test(idStr)) {
      setError('Enter a valid numeric Deal ID.');
      return;
    }
    setError('');
    setSuccess('');
    setLoadingDetails(true);
    try {
      await refreshDeal(idStr);
    } catch (err) {
      console.error(err);
      setError(err?.message?.startsWith('Deal #') || err?.message?.startsWith('Blockchain') ? err.message : decodeContractError(err, 'Failed to fetch deal details. Verify the Deal ID.'));
      setDealDetails(null);
    } finally {
      setLoadingDetails(false);
    }
  };

  const openDispute = (id) => {
    setDealId(String(id));
    fetchDealDetails(id);
  };

  const locked = dealDetails ? dealDetails.locked : 0n;

  const onFreelancerChange = (value) => {
    setFreelancerPayout(value);
    const f = tryParseEther(value);
    if (f !== null && f <= locked) setClientRefund(fmt(locked - f));
  };
  const onClientChange = (value) => {
    setClientRefund(value);
    const c = tryParseEther(value);
    if (c !== null && c <= locked) setFreelancerPayout(fmt(locked - c));
  };

  const payoutWei = tryParseEther(freelancerPayout);
  const refundWei = tryParseEther(clientRefund);
  let splitProblem = '';
  if (payoutWei === null || refundWei === null) {
    splitProblem = 'Amounts must be non-negative decimal ETH values with at most 18 decimals.';
  } else if (payoutWei + refundWei !== locked) {
    splitProblem = `Payout + refund (${fmt(payoutWei + refundWei)} ETH) must equal the locked funds (${fmt(locked)} ETH) exactly.`;
  }

  const handleResolveDispute = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!contract) {
      setError(NO_WALLET_MSG);
      return;
    }
    if (splitProblem) {
      setError(splitProblem);
      return;
    }

    setResolving(true);
    try {
      const tx = await contract.settleArbitration(BigInt(dealDetails.dealId), payoutWei, refundWei);
      setSuccess('Settle transaction submitted... waiting for confirmation');
      await tx.wait();
      setSuccess(
        `Deal #${dealDetails.dealId} arbitrated: ${fmt(payoutWei)} ETH paid to the freelancer, ${fmt(refundWei)} ETH refunded to the client.`
      );
      setDisputeTick((t) => t + 1);
      try {
        await refreshDeal(dealDetails.dealId);
      } catch (refreshErr) {
        console.error(refreshErr);
      }
    } catch (err) {
      console.error(err);
      setSuccess('');
      setError(decodeContractError(err, 'Arbitration settlement failed.'));
    } finally {
      setResolving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0d1117] text-white flex flex-col font-sans">
      <VortexNavbar />

      <main className="max-w-4xl w-full mx-auto px-6 py-12 flex-1 flex flex-col md:flex-row gap-8">
        {/* Left column - Select and Resolve */}
        <div className="flex-1 space-y-6">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-8 h-8 text-[#7f00ff]" />
            <div>
              <h1 className="text-3xl font-extrabold">Arbitration Desk</h1>
              <p className="text-gray-400 text-sm">Resolve disputes and distribute locked escrow funds.</p>
            </div>
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl text-sm font-mono">
              {error}
            </div>
          )}

          {success && (
            <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 p-4 rounded-xl text-sm font-mono">
              {success}
            </div>
          )}

          <div className="vortex-card space-y-4">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-purple-400" /> Open Disputes
            </h3>
            {disputes.loading ? (
              <p className="text-xs text-gray-500">Scanning on-chain deals...</p>
            ) : disputes.error ? (
              <div className="text-xs text-red-400 space-y-2">
                <p>{disputes.error}</p>
                <button
                  onClick={() => {
                    setDisputes((d) => ({ ...d, loading: true, error: '' }));
                    setDisputeTick((t) => t + 1);
                  }}
                  className="btn-secondary"
                  style={{ padding: '0.25rem 0.75rem', fontSize: '0.75rem' }}
                >
                  Retry
                </button>
              </div>
            ) : disputes.items.length === 0 ? (
              <p className="text-xs text-gray-500">No deals are currently awaiting arbitration.</p>
            ) : (
              <ul className="space-y-2">
                {disputes.items.map((d) => (
                  <li key={d.dealId}>
                    <button
                      onClick={() => openDispute(d.dealId)}
                      className="w-full text-left bg-[#0d1117] border border-[#30363d] hover:border-purple-500 rounded-xl p-3 text-xs font-mono flex justify-between items-center gap-2"
                    >
                      <span>Deal #{d.dealId}</span>
                      <span className="text-gray-400">Locked: {fmt(d.locked)} ETH</span>
                      <span className="badge badge-purple">Arbitrating</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="vortex-card space-y-4">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Scale className="w-5 h-5 text-[#00f2fe]" /> Search Deal ID
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                value={dealId}
                onChange={(e) => setDealId(e.target.value)}
                placeholder="Enter Deal ID"
                className="vortex-input-box"
              />
              <button onClick={() => fetchDealDetails()} disabled={loadingDetails} className="btn-secondary">
                {loadingDetails ? 'Loading...' : 'Fetch'}
              </button>
            </div>
          </div>

          {dealDetails && dealDetails.status === 2 && (
            <form onSubmit={handleResolveDispute} className="vortex-card space-y-6">
              <h3 className="text-lg font-bold text-purple-400">Escrow Dispersion Rulings</h3>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-gray-400 mb-2">Freelancer Payout (ETH)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={freelancerPayout}
                    onChange={(e) => onFreelancerChange(e.target.value)}
                    className="vortex-input-box"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-gray-400 mb-2">Client Refund (ETH)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={clientRefund}
                    onChange={(e) => onClientChange(e.target.value)}
                    className="vortex-input-box"
                  />
                </div>
              </div>

              <div className="text-xs font-mono text-gray-400 bg-[#0d1117] p-3 border border-[#30363d] rounded-xl flex justify-between gap-2">
                <span>
                  Dispersion Total: {payoutWei !== null && refundWei !== null ? fmt(payoutWei + refundWei) : '—'} ETH
                </span>
                <span>Locked Funds: {fmt(locked)} ETH</span>
              </div>

              {splitProblem && <p className="text-xs text-amber-400">{splitProblem}</p>}

              <button
                type="submit"
                disabled={resolving || !!splitProblem}
                className="btn-purple"
                style={{ width: '100%', padding: '1rem', justifyContent: 'center' }}
              >
                <Check className="w-5 h-5" /> {resolving ? 'Dispersing...' : 'Settle & Disperse Funds'}
              </button>
            </form>
          )}
        </div>

        {/* Right column - Deal Inspection */}
        {dealDetails && (
          <div className="w-full md:w-80 bg-[#161b22] border border-[#30363d] p-6 rounded-3xl self-start space-y-4 shadow-xl">
            <h3 className="text-xl font-bold flex items-center gap-2">
              <Award className="w-5 h-5 text-[#00f2fe]" /> Deal #{dealDetails.dealId}
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <span className="text-gray-400 font-mono block">Status:</span>
                <span className={`badge ${DEAL_STATUS_BADGES[dealDetails.status]}`} style={{ marginTop: '0.25rem' }}>
                  {DEAL_STATUS_LABELS[dealDetails.status]}
                </span>
              </div>
              <div>
                <span className="text-gray-400 font-mono block">Client Wallet:</span>
                <span className="font-mono break-all">{dealDetails.client}</span>
              </div>
              <div>
                <span className="text-gray-400 font-mono block">Freelancer Wallet:</span>
                <span className="font-mono break-all">{dealDetails.freelancer}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#30363d]">
                <div>
                  <span className="text-gray-400 font-mono block">Budget:</span>
                  <span className="font-mono text-sm text-[#00f2fe]">{fmt(dealDetails.totalFunds)} ETH</span>
                </div>
                <div>
                  <span className="text-gray-400 font-mono block">Released:</span>
                  <span className="font-mono text-sm text-emerald-400">{fmt(dealDetails.fundsReleased)} ETH</span>
                </div>
                <div>
                  <span className="text-gray-400 font-mono block">Refunded:</span>
                  <span className="font-mono text-sm text-amber-400">{fmt(dealDetails.fundsRefunded)} ETH</span>
                </div>
                <div>
                  <span className="text-gray-400 font-mono block">Locked:</span>
                  <span className="font-mono text-sm text-purple-400">{fmt(dealDetails.locked)} ETH</span>
                </div>
              </div>

              <div className="pt-2 border-t border-[#30363d] space-y-2">
                <span className="text-gray-400 font-mono block">Milestones:</span>
                {dealDetails.milestones.map((m, idx) => (
                  <div key={idx} className="bg-[#0d1117] border border-[#30363d] rounded-xl p-3 space-y-1">
                    <div className="flex justify-between items-start gap-2">
                      <span className="font-bold">M{idx + 1}: {m.description}</span>
                      <span className={`badge ${milestoneBadge(m.status)}`}>{MILESTONE_LABELS[m.status] ?? 'Unknown'}</span>
                    </div>
                    <span className="block font-mono text-[#00f2fe]">{m.percentOfBudget}%</span>
                    {m.ipfsDeliverableCID && (
                      <div>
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
                    {m.rejectionMessage && (
                      <p className="italic text-red-400">
                        Rejection ({m.rejectionsReceived}/2): &quot;{m.rejectionMessage}&quot;
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
