import { parseEther } from 'ethers';

export const NO_WALLET_MSG =
  'No wallet connected — click Connect Wallet or pick a Simulation role in the navbar';

export const DEAL_STATUS = { ACTIVE: 0, COMPLETED: 1, ARBITRATING: 2, TERMINATED: 3 };
export const DEAL_STATUS_LABELS = ['Active', 'Completed', 'Arbitrating', 'Terminated'];
export const DEAL_STATUS_BADGES = ['badge-sky', 'badge-emerald', 'badge-purple', 'badge-gray'];

/**
 * Convert a JS number / numeric string into a plain decimal string (no exponent)
 * with at most 18 fractional digits, safe to hand to ethers.parseEther.
 */
export const toEthString = (n) => {
  const s = typeof n === 'string' ? n.trim() : String(n);
  if (/^\d+(\.\d+)?$/.test(s)) {
    const [i, f = ''] = s.split('.');
    return f.length > 18 ? `${i}.${f.slice(0, 18)}` : s;
  }
  const num = Number(s);
  if (s === '' || !Number.isFinite(num)) throw new Error(`Invalid ETH amount: ${s}`);
  return num.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 18 });
};

/** Parse a user-typed ETH amount to wei (BigInt); returns null when invalid. */
export const tryParseEther = (value) => {
  const s = String(value ?? '').trim();
  if (!/^\d+(\.\d{1,18})?$|^\.\d{1,18}$/.test(s)) return null;
  try {
    return parseEther(s.startsWith('.') ? `0${s}` : s);
  } catch {
    return null;
  }
};

/** Exact 50/50 split in wei: freelancer gets floor(locked / 2), client the remainder. */
export const splitWei = (locked) => {
  const freelancer = locked / 2n;
  return { freelancer, client: locked - freelancer };
};

export const normalizeDeal = (d) => {
  let refunded;
  try {
    refunded = d.fundsRefunded ?? 0n;
  } catch {
    refunded = 0n;
  }
  const totalFunds = d.totalFunds;
  const fundsReleased = d.fundsReleased;
  const status = Number(d.status);
  // Once settled/completed nothing remains locked.
  let locked = totalFunds - fundsReleased - refunded;
  if (locked < 0n) locked = 0n;
  return {
    dealId: d.dealId.toString(),
    client: d.client,
    freelancer: d.freelancer,
    totalFunds,
    fundsReleased,
    fundsRefunded: refunded,
    locked,
    milestoneCount: Number(d.milestoneCount),
    status,
    clientRated: Boolean(d.clientRated),
    freelancerRated: Boolean(d.freelancerRated),
  };
};

export const normalizeMilestone = (m) => ({
  description: m.description,
  percentOfBudget: Number(m.percentOfBudget),
  ipfsDeliverableCID: m.ipfsDeliverableCID,
  rejectionMessage: m.rejectionMessage,
  rejectionsReceived: Number(m.rejectionsReceived),
  status: Number(m.status),
});

export const MILESTONE_LABELS = ['Pending', 'Submitted', 'Approved', 'Rejected', 'Arbitrating'];
export const milestoneBadge = (s) =>
  s === 2 ? 'badge-emerald' : s === 1 ? 'badge-amber' : s === 3 ? 'badge-red' : s === 4 ? 'badge-purple' : 'badge-gray';

/** Gig card label for a filled gig given on-chain deal status (undefined while loading). */
export const filledGigLabel = (dealStatus) => {
  if (dealStatus === 1) return { text: 'Completed', badge: 'badge-emerald' };
  if (dealStatus === 2) return { text: 'In Arbitration', badge: 'badge-purple' };
  if (dealStatus === 3) return { text: 'Settled', badge: 'badge-gray' };
  return { text: 'Escrow Live', badge: 'badge-emerald' };
};

export const hasDealId = (gig) => gig && gig.dealId !== null && gig.dealId !== undefined && gig.dealId !== '';
