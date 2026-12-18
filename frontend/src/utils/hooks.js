import { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { API_BASE, apiErrorMessage, fetchCurrentUser } from './api';
import { decodeContractError } from './errors';
import { normalizeDeal, normalizeMilestone, hasDealId } from './eth';

/** Current user from /auth/me (wallet lookup fallback). */
export function useCurrentUser() {
  const [state, setState] = useState({ done: false, user: null, error: '' });
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const user = await fetchCurrentUser();
        if (!cancelled) setState({ done: true, user, error: '' });
      } catch (err) {
        if (!cancelled) setState({ done: true, user: null, error: apiErrorMessage(err, 'Could not identify current user.') });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return { user: state.user, userError: state.error, userLoading: !state.done };
}

/** Gigs belonging to the current user (role: 'client' | 'freelancer'). */
export function useMyGigs(role) {
  const [tick, setTick] = useState(0);
  const [state, setState] = useState({ initial: true, gigs: [], error: '', user: null });
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const user = await fetchCurrentUser();
        const res = await axios.get(`${API_BASE}/gigs/all`);
        const mine = res.data.filter((g) =>
          role === 'client' ? g.clientId === user.id : g.hiredFreelancerId === user.id
        );
        if (!cancelled) setState({ initial: false, gigs: mine, error: '', user });
      } catch (err) {
        if (!cancelled) {
          setState((s) => ({ ...s, initial: false, error: apiErrorMessage(err, 'Failed to load your workspace.') }));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [role, tick]);
  const refresh = useCallback(() => setTick((t) => t + 1), []);
  return { gigs: state.gigs, user: state.user, error: state.error, loading: state.initial, refresh };
}

/**
 * Loads deal + milestones for dealId with the read-only contract. Resets when dealId changes,
 * re-loads when the reader becomes available or reload() is called.
 */
export function useDealData(reader, dealId) {
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState(null);
  const key = dealId === null || dealId === undefined ? null : String(dealId);

  useEffect(() => {
    if (key === null || !reader) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const [ms, d] = await Promise.all([reader.getDealMilestones(key), reader.deals(key)]);
        if (!cancelled) {
          setResult({ key, milestones: Array.from(ms).map(normalizeMilestone), deal: normalizeDeal(d), error: '' });
        }
      } catch (err) {
        if (!cancelled) {
          setResult({ key, milestones: [], deal: null, error: decodeContractError(err, 'Failed to load on-chain deal data.') });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reader, key, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const current = result && result.key === key ? result : null;
  let error = current?.error || '';
  if (key !== null && !reader) error = 'Blockchain connection unavailable. Is the local node running on :8545?';
  return {
    milestones: current?.milestones ?? [],
    deal: current?.deal ?? null,
    error,
    loading: key !== null && !current && !!reader,
    reload,
  };
}

/** Map of dealId -> on-chain DealStatus for the filled gigs. */
export function useDealStatuses(reader, gigs) {
  const [statuses, setStatuses] = useState({});
  const [funds, setFunds] = useState({});
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!reader) return undefined;
    const ids = gigs.filter((g) => g.status === 'filled' && hasDealId(g)).map((g) => String(g.dealId));
    if (ids.length === 0) return undefined;
    let cancelled = false;
    (async () => {
      const found = {};
      const foundFunds = {};
      for (const id of ids) {
        try {
          const d = await reader.deals(id);
          found[id] = Number(d.status);
          const refunded = d.fundsRefunded ?? 0n;
          let locked = d.totalFunds - d.fundsReleased - refunded;
          if (locked < 0n) locked = 0n;
          foundFunds[id] = { total: d.totalFunds, released: d.fundsReleased, refunded, locked };
        } catch (err) {
          console.error('Failed to read deal status', id, err);
        }
      }
      if (!cancelled) {
        setStatuses((prev) => ({ ...prev, ...found }));
        setFunds((prev) => ({ ...prev, ...foundFunds }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reader, gigs, tick]);
  const refresh = useCallback(() => setTick((t) => t + 1), []);
  return { statuses, funds, refresh };
}
