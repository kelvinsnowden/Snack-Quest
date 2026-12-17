'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  SECRET_SANTA_DEADLINE_MS,
  secretSantaState,
  type SecretSantaState,
  type SecretSantaStatus,
} from '@/lib/campaigns/secretSanta';

/**
 * The campaign's figures for every component on the page (§ Christmas
 * pre-order campaign): the availability the server rendered and one
 * clock, shared, so the hero, the stock bar and the final call can never
 * show two different numbers.
 *
 * Nothing is polled. The availability is the fixed
 * `SECRET_SANTA_AVAILABILITY`, so there is no newer figure to fetch, and
 * the only thing that changes is open to closed at the deadline, which
 * the clock below works out on its own.
 *
 * The clock is the visitor's own, corrected only when it is plainly wrong
 * (more than a minute off the server's), so a phone set to the wrong day
 * still counts down to the real deadline.
 */

const CLOCK_TRUST_MS = 60_000;

interface SecretSantaLive {
  /** The "23" in "23 out of 50 available". */
  available: number;
  /** The "50". */
  total: number;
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

  const value = useMemo<SecretSantaLive>(
    () => ({
      available: initial.available,
      total: initial.total,
      state: secretSantaState(nowMs),
      nowMs,
    }),
    [initial.available, initial.total, nowMs],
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
