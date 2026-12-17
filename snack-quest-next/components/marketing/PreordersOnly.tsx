'use client';

import { createContext, useContext, type ReactNode } from 'react';

/**
 * Secret Santa pre-orders only (§ Christmas pre-order campaign).
 *
 * Whether regular orders are paused, read once per page by the
 * marketing layout and handed to the buy buttons, so every "Buy now"
 * becomes a way to pre-order instead of a dead end. Only what the page
 * shows: the server refuses a regular order on its own either way.
 */
const PreordersOnlyContext = createContext(false);

export function PreordersOnlyProvider({ value, children }: { value: boolean; children: ReactNode }) {
  return <PreordersOnlyContext.Provider value={value}>{children}</PreordersOnlyContext.Provider>;
}

export function usePreordersOnly(): boolean {
  return useContext(PreordersOnlyContext);
}
