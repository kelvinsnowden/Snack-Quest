'use client';

import { useCallback, useId, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SECRET_SANTA_MESSAGE_MAX_LENGTH } from '@/lib/campaigns/secretSanta';
import { Bauble } from './decor';

/**
 * The Christmas card that goes in the box (§ Christmas pre-order campaign):
 * the preview a buyer watches fill in as they type, on the landing page
 * and again in the checkout.
 *
 * The note is carried from the landing page into the checkout in this tab's
 * session storage, so a buyer who writes it first does not have to write it
 * twice. Wrapped in try/catch everywhere: a private window or blocked
 * storage only means the checkout starts with an empty note.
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
 * The note as shared state: the landing page's composer and the checkout
 * read and write the same draft, which survives moving between them.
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

export function GiftCardPreview({
  message,
  recipientName,
  senderName,
  className,
}: {
  message: string;
  recipientName?: string;
  senderName?: string;
  className?: string;
}) {
  const trimmed = message.trim();
  return (
    <figure
      aria-label="Preview of the gift card"
      className={cn(
        'relative isolate overflow-hidden rounded-[1.75rem] bg-santa-cream p-6 text-santa-charcoal shadow-santa-card ring-1 ring-santa-kraft/30 sm:p-8',
        className,
      )}
    >
      {/* Ribbon across the corner, and the bow where it crosses. */}
      <div aria-hidden="true" className="absolute -right-10 top-6 h-7 w-44 rotate-45 bg-santa-purple" />
      <div aria-hidden="true" className="absolute -right-16 top-14 h-7 w-44 rotate-45 bg-santa-lime/80" />
      <Bauble tone="orange" className="absolute -left-1 -top-1 h-14 w-11 rotate-[-12deg]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-3 rounded-[1.25rem] border border-dashed border-santa-kraft/50" />

      <p className="relative pl-10 text-[0.7rem] font-extrabold uppercase tracking-[0.22em] text-santa-purple">
        Merry Christmas
      </p>
      {recipientName?.trim() ? (
        <p className="relative mt-4 font-signature text-lg italic">Dear {recipientName.trim()},</p>
      ) : null}
      <blockquote
        className={cn(
          'relative mt-3 min-h-[6.5rem] whitespace-pre-line break-words pr-10 font-signature text-xl leading-relaxed sm:pr-14 sm:text-2xl',
          trimmed ? 'text-santa-charcoal' : 'text-santa-charcoal/40',
        )}
      >
        {trimmed || GIFT_MESSAGE_PLACEHOLDER}
      </blockquote>
      <figcaption className="relative mt-5 flex items-end justify-between gap-3">
        <span className="font-signature text-base italic text-santa-charcoal/70">
          {senderName?.trim() ? `With love, ${senderName.trim()}` : 'With love'}
        </span>
        <span className="text-[0.65rem] font-extrabold uppercase tracking-[0.18em] text-santa-orange">
          Snack Quest Secret Santa
        </span>
      </figcaption>
    </figure>
  );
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

/** The landing page's "Make it extra special" composer. */
export function GiftMessageComposer({ checkoutHref, open }: { checkoutHref: string; open: boolean }) {
  const [message, update] = useMessageDraft();

  return (
    <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-12">
      <div className="order-2 lg:order-1">
        <GiftMessageField value={message} onChange={update} />
        {open ? (
          <Link
            href={checkoutHref}
            className="mt-4 inline-flex items-center gap-2 text-base font-extrabold text-santa-purple underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-santa-purple/30"
          >
            {message.trim() ? 'Send it with a box' : 'Choose their box'}
            <ArrowRight aria-hidden="true" className="size-5" />
          </Link>
        ) : null}
      </div>
      <GiftCardPreview message={message} className="order-1 rotate-[-1.5deg] lg:order-2" />
    </div>
  );
}
