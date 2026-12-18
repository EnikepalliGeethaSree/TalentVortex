import { Interface } from 'ethers';
import { CONTRACT_ABI } from './contract';

const iface = new Interface(CONTRACT_ABI);

const FRIENDLY = {
  NotAdmin: 'Only the platform admin can do this. Switch your wallet to the Admin account.',
  NotClient: 'Only the client of this deal can do this. Switch your wallet to the Client account.',
  NotFreelancer: 'Only the hired freelancer can do this. Switch your wallet to the Freelancer account.',
  NotParticipant: 'Only the client or freelancer of this deal can do this.',
  InvalidDealState: 'This action is not allowed in the deal\'s current state (it may be completed, in arbitration, or settled).',
  InvalidMilestoneState: 'This milestone is not in a state that allows this action.',
  InvalidMilestoneIndex: 'Invalid milestone.',
  PercentagesMustSumTo100: 'Milestone percentages must add up to exactly 100%.',
  InsufficientFunding: 'Amounts do not match: the payout and refund must add up exactly to the locked funds (and a deal needs a non-zero budget).',
  RejectionThresholdNotMet: 'A dispute can only be raised after a milestone has been rejected.',
  RatingOutOfRange: 'Rating must be between 1 and 5 stars.',
  AlreadyRated: 'You have already rated this deal.',
  PaymentTransferFailed: 'The ETH transfer failed.',
  InvalidFreelancer: 'Invalid freelancer address.',
  TooManyMilestones: 'Too many milestones.',
};

const findRevertData = (err, depth = 0) => {
  if (!err || depth > 6) return null;
  if (typeof err === 'string') return /^0x[0-9a-fA-F]{8}/.test(err) ? err : null;
  if (typeof err !== 'object') return null;
  if (typeof err.data === 'string' && /^0x[0-9a-fA-F]{8}/.test(err.data)) return err.data;
  for (const key of ['data', 'error', 'info', 'cause', 'originalError', 'payload']) {
    const found = findRevertData(err[key], depth + 1);
    if (found) return found;
  }
  return null;
};

/**
 * Turns any ethers / MetaMask / contract error into a short human-readable message.
 * Usage: catch (err) { setError(decodeContractError(err, 'Fallback message')); }
 */
export function decodeContractError(err, fallback = 'Transaction failed.') {
  if (!err) return fallback;

  if (err.code === 'ACTION_REJECTED' || err.code === 4001 || err.info?.error?.code === 4001) {
    return 'Transaction rejected in MetaMask.';
  }

  let name = err.revert?.name;
  if (!name) {
    const data = findRevertData(err);
    if (data) {
      try { name = iface.parseError(data)?.name; } catch { /* unknown selector */ }
    }
  }
  if (name) return FRIENDLY[name] ? `${FRIENDLY[name]} (${name})` : `Contract reverted: ${name}`;

  const msg = err.shortMessage || err.reason || err.message || '';
  if (/nonce too (high|low)/i.test(msg) || /nonce has already been used/i.test(msg)) {
    return 'Nonce mismatch: the local blockchain was restarted. In MetaMask go to Settings → Advanced → Clear activity tab data, then retry.';
  }
  if (/insufficient funds/i.test(msg)) return 'Insufficient ETH in the connected wallet.';
  if (/could not detect network|failed to fetch|ECONNREFUSED/i.test(msg)) {
    return 'Cannot reach the local blockchain at 127.0.0.1:8545. Is `npx hardhat node` running?';
  }
  return msg || fallback;
}
