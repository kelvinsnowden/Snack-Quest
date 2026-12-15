'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Gift, Lock, Truck } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  SECRET_SANTA_CHECKOUT_PATH,
  SECRET_SANTA_DEADLINE_LABEL,
  SECRET_SANTA_DEADLINE_MS,
  secretSantaDeliveryPromise,
  timeLeftUntil,
} from '@/lib/campaigns/secretSanta';
import { useSecretSanta } from './SecretSantaStatusProvider';
import { santaPrimaryCta } from './decor';

/**
 * The parts of the Secret Santa page that move (§ Christmas pre-order
 * campaign): the countdown, the order counter and the buttons that close
 * when the campaign does. Every one reads the same live figures from
 * `SecretSantaStatusProvider`.
 */

const CHECKOUT_PATH = SECRET_SANTA_CHECKOUT_PATH;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * DAYS | HOURS | MINUTES | SECONDS to the fixed deadline. At zero it
 * stops and says the pre-orders have closed, and stays closed after a
 * refresh, because the deadline is a fixed instant, not a timer started
 * when this visitor arrived.
 */
export function Countdown({ size = 'md', className }: { size?: 'md' | 'lg'; className?: string }) {
  const { nowMs } = useSecretSanta();
  const left = timeLeftUntil(SECRET_SANTA_DEADLINE_MS, nowMs);

  if (left.done) {
    return (
      <p
        role="status"
        className={cn('rounded-2xl bg-white/10 px-5 py-4 text-center font-bold text-santa-cream', className)}
      >
        Secret Santa pre-orders closed on {SECRET_SANTA_DEADLINE_LABEL}.
      </p>
    );
  }

  const blocks: [string, number][] = [
    ['Days', left.days],
    ['Hours', left.hours],
    ['Minutes', left.minutes],
    ['Seconds', left.seconds],
  ];
  const spoken = `${left.days} days, ${left.hours} hours, ${left.minutes} minutes and ${left.seconds} seconds until pre-orders close`;

  return (
    <div role="timer" aria-label={spoken} className={cn('grid grid-cols-4', size === 'lg' ? 'gap-3 sm:gap-4' : 'gap-2', className)}>
      {blocks.map(([label, value], index) => (
        <div
          key={label}
          aria-hidden="true"
          className={cn(
            'relative flex flex-col items-center overflow-hidden rounded-2xl border border-white/15 bg-white/10 backdrop-blur-sm',
            size === 'lg' ? 'px-2 py-4 sm:py-6' : 'px-1 py-2.5',
            index === 3 && 'border-santa-lime/40',
          )}
        >
          <span
            key={value}
            className={cn(
              'animate-santa-tick font-display tabular-nums leading-none text-santa-cream',
              size === 'lg' ? 'text-[2.5rem] sm:text-[4rem]' : 'text-[1.75rem]',
              index === 3 && 'text-santa-lime',
            )}
          >
            {pad(value)}
          </span>
          <span
            className={cn(
              'mt-1.5 font-extrabold uppercase tracking-[0.14em] text-santa-cream/70',
              size === 'lg' ? 'text-[0.7rem] sm:text-xs' : 'text-[0.625rem]',
            )}
          >
            {label}
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * Animates from zero to the real figure once the bar is on screen. The
 * animation only ever arrives at the true count; it never shows a number
 * the database does not hold.
 */
function useRevealed<T extends Element>(): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T | null>(null);
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, revealed];
}

export function AllocationBar({ tall = false, className }: { tall?: boolean; className?: string }) {
  const { claimed, allocation } = useSecretSanta();
  const [ref, revealed] = useRevealed<HTMLDivElement>();
  const percent = Math.min(100, (claimed / allocation) * 100);

  return (
    <div
      ref={ref}
      role="progressbar"
      aria-label="Christmas orders claimed"
      aria-valuemin={0}
      aria-valuemax={allocation}
      aria-valuenow={claimed}
      aria-valuetext={`${claimed} of ${allocation} claimed`}
      className={cn('relative w-full overflow-hidden rounded-full bg-white/15', tall ? 'h-6' : 'h-2.5', className)}
    >
      <div
        className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-santa-orange via-santa-glow to-santa-lime transition-[width] duration-[1400ms] ease-out"
        style={{ width: revealed ? `${Math.max(percent, claimed > 0 ? 2 : 0)}%` : '0%' }}
      >
        <span className="animate-santa-sheen absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/60 to-transparent" />
      </div>
    </div>
  );
}

/** The hero's compact availability card: total, paid, remaining. */
export function AvailabilityCard({ className }: { className?: string }) {
  const { claimed, remaining, allocation, state } = useSecretSanta();
  return (
    <div className={cn('rounded-3xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm', className)}>
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-santa-lime">
        {state === 'sold_out' ? `All ${allocation} orders claimed` : `Only ${allocation} orders available`}
      </p>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div>
          <dd className="font-display text-2xl leading-none text-santa-cream">{allocation}</dd>
          <dt className="mt-1 text-[0.65rem] font-bold uppercase tracking-wider text-santa-cream/70">Total</dt>
        </div>
        <div>
          <dd className="font-display text-2xl leading-none text-santa-glow">{claimed}</dd>
          <dt className="mt-1 text-[0.65rem] font-bold uppercase tracking-wider text-santa-cream/70">Paid &amp; claimed</dt>
        </div>
        <div>
          <dd className="font-display text-2xl leading-none text-santa-lime">{remaining}</dd>
          <dt className="mt-1 text-[0.65rem] font-bold uppercase tracking-wider text-santa-cream/70">Remaining</dt>
        </div>
      </dl>
      <AllocationBar className="mt-3" />
    </div>
  );
}

/**
 * The page's main call to action. While the campaign is open it goes to
 * the checkout; once the 50 are claimed or the deadline passes it becomes
 * a plain statement of that, not a button that leads to a refusal.
 */
export function PreorderLink({
  label = 'Pre-order your gift',
  href = CHECKOUT_PATH,
  className,
}: {
  label?: string;
  href?: string;
  className?: string;
}) {
  const { state, allocation } = useSecretSanta();
  if (state !== 'open') {
    return (
      <p className={cn(santaPrimaryCta, 'cursor-default bg-santa-charcoal/70 shadow-none hover:translate-y-0 hover:bg-santa-charcoal/70', className)}>
        <Lock aria-hidden="true" />
        {state === 'sold_out' ? `All ${allocation} orders claimed` : 'Pre-orders closed'}
      </p>
    );
  }
  return (
    <Link href={href} className={cn(santaPrimaryCta, className)}>
      <Gift aria-hidden="true" />
      {label}
    </Link>
  );
}

/**
 * The delivery promise, as true at this moment: both days until 21
 * December begins, then only the 22nd. Hidden once pre-orders close,
 * when there is nothing left to promise a new visitor.
 */
export function DeliveryPromise({ className, withIcon = false }: { className?: string; withIcon?: boolean }) {
  const { state, nowMs } = useSecretSanta();
  const promise = secretSantaDeliveryPromise(nowMs);
  if (state !== 'open' || !promise) return null;
  return (
    <p className={className}>
      {withIcon ? <Truck aria-hidden="true" className="size-5 shrink-0 text-santa-lime" /> : null}
      {promise}
    </p>
  );
}

/** Content that only holds while orders are open, such as how many are left. */
export function WhileOpen({ children }: { children: React.ReactNode }) {
  const { state } = useSecretSanta();
  return state === 'open' ? children : null;
}

/** The closing message, said once the campaign stops taking orders. */
export function ClosedNotice({ className }: { className?: string }) {
  const { state, allocation } = useSecretSanta();
  if (state === 'open') return null;
  return (
    <p role="status" className={cn('font-display text-2xl leading-tight text-santa-lime sm:text-3xl', className)}>
      {state === 'sold_out'
        ? `All ${allocation} Christmas orders have been claimed.`
        : 'Secret Santa pre-orders have closed.'}
    </p>
  );
}

/**
 * A bar pinned to the bottom of a phone screen once the hero's own button
 * has scrolled away, so the next step is always one tap away.
 */
export function StickyPreorderBar() {
  const { remaining, state } = useSecretSanta();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const hero = document.getElementById('secret-santa-hero');
    const finalCall = document.getElementById('secret-santa-final');
    if (!hero || typeof IntersectionObserver === 'undefined') return;
    let heroVisible = true;
    let footerVisible = false;
    const update = () => setVisible(!heroVisible && !footerVisible);
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === hero) heroVisible = entry.isIntersecting;
        if (entry.target === finalCall) footerVisible = entry.isIntersecting;
      }
      update();
    });
    observer.observe(hero);
    if (finalCall) observer.observe(finalCall);
    return () => observer.disconnect();
  }, []);

  if (state !== 'open') return null;

  return (
    <div
      className={cn(
        'fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-santa-night/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur transition-transform duration-200 ease-out md:hidden',
        visible ? 'translate-y-0' : 'pointer-events-none translate-y-full',
      )}
      aria-hidden={!visible}
    >
      <div className="flex items-center gap-3">
        <p className="min-w-0 flex-1 text-sm leading-tight text-santa-cream">
          <span className="font-display text-lg text-santa-lime">{remaining}</span> of 50 left
          <span className="block text-xs text-santa-cream/70">Closes 21 Dec, 2 PM</span>
        </p>
        <Link href={CHECKOUT_PATH} tabIndex={visible ? 0 : -1} className={cn(santaPrimaryCta, 'min-h-11 px-5 text-sm')}>
          Pre-order
          <ArrowRight aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

/** A box card's button: live, so a card on an open page closes with the campaign. */
export function BoxCtaLink({ href, label, active, className }: { href: string; label: string; active: boolean; className?: string }) {
  const { state } = useSecretSanta();
  if (state !== 'open' || !active) {
    return (
      <p className={cn('rounded-full bg-santa-charcoal/10 px-6 py-3 text-center text-sm font-bold uppercase tracking-wide opacity-80', className)}>
        {state === 'open' ? 'Not available right now' : state === 'sold_out' ? 'All orders claimed' : 'Pre-orders closed'}
      </p>
    );
  }
  return (
    <Link href={href} className={cn(santaPrimaryCta, 'w-full', className)}>
      <Gift aria-hidden="true" />
      {label}
    </Link>
  );
}
