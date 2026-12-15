'use client';

import { useCallback, useId, useSyncExternalStore } from 'react';
import { cn } from '@/lib/utils';
import { SECRET_SANTA_MESSAGE_MAX_LENGTH } from '@/lib/campaigns/secretSanta';

/**
 * The buyer's note for the box (§ Christmas pre-order campaign): the
 * checkout's message field, with its live counter and 200-character limit.
 *
 * The note is kept in this tab's session storage, so a buyer who reloads
 * or steps back does not have to write it twice. Wrapped in try/catch
 * everywhere: a private window or blocked storage only means the checkout
 * starts with an empty note.
 */

export const GIFT_MESSAGE_PLACEHOLDER = 'Write a little something for someone special...';
const DRAFT_KEY = 'sq.secret-santa.gift-message';

const listeners = new Set<() => void>();
/** Where the note lives when the browser refuses session storage. */
let memoryDraft = '';

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readDraft(): string {
  try {
    return window.sessionStorage.getItem(DRAFT_KEY) ?? memoryDraft;
  } catch {
    return memoryDraft;
  }
}

/**
 * The note as shared state: every field and preview in the checkout reads
 * and writes the same draft, which survives a reload.
 */
export function useMessageDraft(): [string, (next: string) => void] {
  const value = useSyncExternalStore(subscribe, readDraft, () => '');
  const update = useCallback((next: string) => {
    const bounded = next.slice(0, SECRET_SANTA_MESSAGE_MAX_LENGTH);
    memoryDraft = bounded;
    try {
      window.sessionStorage.setItem(DRAFT_KEY, bounded);
    } catch {
      // Storage unavailable: the note lives in memory for this page only.
    }
    listeners.forEach((listener) => listener());
  }, []);
  return [value.slice(0, SECRET_SANTA_MESSAGE_MAX_LENGTH), update];
}

/** The message field itself: label, live counter, hard 200-character limit. */
export function GiftMessageField({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (next: string) => void;
  className?: string;
}) {
  const id = useId();
  const countId = `${id}-count`;
  const left = SECRET_SANTA_MESSAGE_MAX_LENGTH - value.length;
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-extrabold uppercase tracking-[0.14em]">
        Your message, their surprise <span aria-hidden="true">❤️</span>
        <span className="ml-2 font-semibold normal-case tracking-normal opacity-70">(optional)</span>
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value.slice(0, SECRET_SANTA_MESSAGE_MAX_LENGTH))}
        maxLength={SECRET_SANTA_MESSAGE_MAX_LENGTH}
        rows={4}
        placeholder={GIFT_MESSAGE_PLACEHOLDER}
        aria-describedby={countId}
        className="mt-2 block w-full resize-none rounded-2xl border-2 border-santa-kraft/40 bg-white px-4 py-3 text-base text-santa-charcoal placeholder:text-santa-charcoal/40 focus:border-santa-purple focus:outline-none focus:ring-4 focus:ring-santa-purple/20"
      />
      <p
        id={countId}
        aria-live="polite"
        className={cn('mt-1.5 text-right text-sm font-semibold tabular-nums', left <= 20 ? 'text-santa-orange-strong' : 'opacity-70')}
      >
        {value.length}/{SECRET_SANTA_MESSAGE_MAX_LENGTH}
      </p>
    </div>
  );
}
