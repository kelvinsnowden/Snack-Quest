'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  SECRET_SANTA_ALLOCATION,
  SECRET_SANTA_DEADLINE_MS,
  secretSantaRemaining,
  secretSantaState,
  type SecretSantaState,
  type SecretSantaStatus,
} from '@/lib/campaigns/secretSanta';

/**
 * The campaign's live figures for every component on the page
 * (§ Christmas pre-order campaign): one poll of the status endpoint and
 * one clock, shared, so the hero, the allocation section and the final
 * call can never show two different numbers.
 *
 * The clock is the visitor's own, corrected only when it is plainly wrong
 * (more than a minute off the server's), so a phone set to the wrong day
 * still counts down to the real deadline.
 */

const POLL_MS = 30_000;
const CLOCK_TRUST_MS = 60_000;

interface SecretSantaLive {
  allocation: number;
  claimed: number;
  remaining: number;
  state: SecretSantaState;
  /** The current time on the campaign's clock, updated every second. */
  nowMs: number;
}

const SecretSantaContext = createContext<SecretSantaLive | null>(null);

export function SecretSantaStatusProvider({
  initial,
  children,
}: {
  initial: SecretSantaStatus;
  children: React.ReactNode;
}) {
  const [claimed, setClaimed] = useState(initial.claimed);
  // The first render, on the server and again while hydrating, uses the
  // server's time so both produce the same markup; the real clock takes
  // over in the effect below.
  const [nowMs, setNowMs] = useState(initial.serverTimeMs);

  useEffect(() => {
    const skew = initial.serverTimeMs - Date.now();
    const offset = Math.abs(skew) > CLOCK_TRUST_MS ? skew : 0;
    const tick = () => setNowMs(Date.now() + offset);
    tick();
    let interval: ReturnType<typeof setInterval> | undefined;
    // Aligned to the second, so every block turns over together.
    const align = setTimeout(() => {
      tick();
      interval = setInterval(tick, 1000);
    }, 1000 - ((Date.now() + offset) % 1000));
    return () => {
      clearTimeout(align);
      if (interval) clearInterval(interval);
    };
  }, [initial.serverTimeMs]);

  useEffect(() => {
    let cancelled = false;
    async function refresh() {
      try {
        const response = await fetch('/api/campaigns/secret-santa', { cache: 'no-store' });
        if (!response.ok) return;
        const next = (await response.json()) as SecretSantaStatus;
        // Claims only ever go up; a cached response older than what is on
        // screen must not move the counter backwards.
        if (!cancelled) setClaimed((current) => Math.max(current, next.claimed));
      } catch {
        // The figures on screen stay as they were; the next poll tries again.
      }
    }
    const interval = setInterval(refresh, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const value = useMemo<SecretSantaLive>(
    () => ({
      allocation: SECRET_SANTA_ALLOCATION,
      claimed,
      remaining: secretSantaRemaining(claimed),
      state: secretSantaState(claimed, nowMs),
      nowMs,
    }),
    [claimed, nowMs],
  );

  return <SecretSantaContext.Provider value={value}>{children}</SecretSantaContext.Provider>;
}

export function useSecretSanta(): SecretSantaLive {
  const value = useContext(SecretSantaContext);
  if (!value) {
    throw new Error('useSecretSanta must be used inside SecretSantaStatusProvider');
  }
  return value;
}

export { SECRET_SANTA_DEADLINE_MS };
