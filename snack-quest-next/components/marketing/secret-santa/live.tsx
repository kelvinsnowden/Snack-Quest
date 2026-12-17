'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Gift, Hourglass, Lock, Truck } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  SECRET_SANTA_CHECKOUT_PATH,
  SECRET_SANTA_DEADLINE_LABEL,
  SECRET_SANTA_DEADLINE_MS,
  secretSantaDeliveryPromise,
  timeLeftUntil,
  type TimeLeft,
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
 * What is left of the 50, as a gauge that starts full and empties as
 * orders are paid for. A bar of what has been claimed would sit empty at
 * launch, which reads as "nobody wants this"; the stock left is the
 * same true figure, and the one a buyer acts on.
 */
export function StockBar({ className }: { className?: string }) {
  const { remaining, allocation } = useSecretSanta();
  const percent = Math.min(100, (remaining / allocation) * 100);

  return (
    <div
      role="progressbar"
      aria-label="Christmas orders left"
      aria-valuemin={0}
      aria-valuemax={allocation}
      aria-valuenow={remaining}
      aria-valuetext={`${remaining} of ${allocation} orders left`}
      className={cn('relative h-2.5 w-full overflow-hidden rounded-full bg-white/15', className)}
    >
      <div
        className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-santa-orange via-santa-glow to-santa-lime transition-[width] duration-700 ease-out"
        // A sliver stays visible while any are left, so one last order never looks like none.
        style={{ width: `${remaining > 0 ? Math.max(percent, 2) : 0}%` }}
      >
        <span className="animate-santa-sheen absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/60 to-transparent" />
      </div>
    </div>
  );
}

/**
 * The hero's availability card. It leads with what is left; the number
 * paid for joins once there is one, rather than a bare 0 on launch day.
 * Once the deadline has closed the campaign, "12 of 50 left" would offer
 * what can no longer be bought, so the card steps aside for the
 * countdown card's closing message.
 */
export function AvailabilityCard({ className }: { className?: string }) {
  const { claimed, remaining, allocation, state } = useSecretSanta();
  if (state === 'closed') return null;
  return (
    <div className={cn('rounded-3xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm', className)}>
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-santa-lime">
        {state === 'sold_out' ? `All ${allocation} orders claimed` : `Only ${allocation} Christmas orders`}
      </p>
      <p className="mt-3 flex flex-wrap items-baseline gap-x-2">
        <span className="font-display text-[2.5rem] leading-none tabular-nums text-santa-lime">{remaining}</span>
        <span className="text-sm font-bold text-santa-cream/80">of {allocation} left</span>
        {claimed > 0 ? (
          <span className="ml-auto text-sm font-bold text-santa-glow">{claimed} paid for</span>
        ) : null}
      </p>
      <StockBar className="mt-3" />
    </div>
  );
}

/**
 * The hero's countdown card. Hidden once all 50 are claimed: a clock
 * running down to a deadline that no longer matters only confuses.
 */
export function CountdownCard({ className }: { className?: string }) {
  const { state, nowMs } = useSecretSanta();
  if (state === 'sold_out') return null;
  // Past the deadline the countdown is a closing message, which carries its own date.
  if (timeLeftUntil(SECRET_SANTA_DEADLINE_MS, nowMs).done) return <Countdown className={className} />;
  return (
    <div className={cn('rounded-3xl border border-white/15 p-4', className)}>
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-santa-glow">Pre-orders close in</p>
      <Countdown className="mt-3" />
      <p className="mt-2 text-xs text-santa-cream/70">{SECRET_SANTA_DEADLINE_LABEL}</p>
    </div>
  );
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

/** "4 days, 2 hours", down to "12 minutes" on the last afternoon. */
function closesInLabel(left: TimeLeft): string {
  if (left.days > 0) return `${plural(left.days, 'day')}, ${plural(left.hours, 'hour')}`;
  if (left.hours > 0) return `${plural(left.hours, 'hour')}, ${plural(left.minutes, 'minute')}`;
  return left.minutes > 0 ? plural(left.minutes, 'minute') : 'less than a minute';
}

/**
 * The deadline and what is left, in one line under the hero's buttons,
 * for phones: there the full countdown sits below the photograph, a
 * screen away from the button it is meant to hurry.
 */
export function HeroUrgency({ className }: { className?: string }) {
  const { state, nowMs, remaining, allocation } = useSecretSanta();
  const left = timeLeftUntil(SECRET_SANTA_DEADLINE_MS, nowMs);
  if (state !== 'open' || left.done) return null;
  return (
    <p className={className}>
      <Hourglass aria-hidden="true" className="size-5 shrink-0 text-santa-lime" />
      <span>
        Closes in {closesInLabel(left)} ·{' '}
        <span className="text-santa-lime">
          {remaining} of {allocation} left
        </span>
      </span>
    </p>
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
  const { remaining, allocation, state } = useSecretSanta();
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
          <span className="font-display text-lg text-santa-lime">{remaining}</span> of {allocation} left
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
