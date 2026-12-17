/**
 * Snack Quest Secret Santa 2026 (§ Christmas pre-order campaign).
 *
 * The fixed facts of the campaign, in one place both the server and the
 * browser read: the 50-order allocation, the deadline, and the two boxes.
 * Plain constants and pure functions only, so the landing page's client
 * components can import this without pulling server code into the bundle.
 *
 * The deadline is an absolute instant, written with its UTC offset, never
 * a local "21 December" a visitor's phone would interpret in its own time
 * zone. Every countdown, every checkout and every order reads this one
 * value, so a visitor in Nairobi, London or on a phone with the wrong
 * clock setting is counting down to the same moment the server enforces.
 */

export const SECRET_SANTA_CAMPAIGN_ID = 'secret-santa-2026';

/** Paid orders the campaign takes before it closes. */
export const SECRET_SANTA_ALLOCATION = 50;

/** Monday 21 December 2026, 2:00 PM East Africa Time (UTC+3). */
export const SECRET_SANTA_DEADLINE_ISO = '2026-12-21T14:00:00+03:00';
export const SECRET_SANTA_DEADLINE_MS = Date.parse(SECRET_SANTA_DEADLINE_ISO);
export const SECRET_SANTA_DEADLINE_LABEL = 'Monday, 21 December 2026, at 2:00 PM EAT';

/**
 * How long a started checkout keeps its place while the customer answers
 * the M-Pesa prompt.
 *
 * A place is held, not claimed: it never shows as "claimed" and is handed
 * back the moment Safaricom reports a failed or cancelled payment. The hold
 * exists so 50 people paying at the same moment cannot become 53 paid
 * orders. It outlasts the four minutes after which the checkout lets a
 * customer retry (`STK_ATTEMPT_ABANDON_AFTER_MS`), so a payment that is
 * answered late, or whose callback arrives late, still finds its place.
 */
export const SECRET_SANTA_HOLD_MS = 15 * 60 * 1000;

/**
 * The days a Secret Santa box can be delivered on. The buyer picks one at
 * checkout, it is saved on the order's delivery (`scheduledDate`), and the
 * server refuses any other date. Door and pickup alike.
 */
export const SECRET_SANTA_DELIVERY_DAYS = [
  { date: '2026-12-21', label: 'Monday 21 December', short: 'Mon 21 Dec' },
  { date: '2026-12-22', label: 'Tuesday 22 December', short: 'Tue 22 Dec' },
] as const;

export type SecretSantaDeliveryDate = (typeof SECRET_SANTA_DELIVERY_DAYS)[number]['date'];

/** The campaign's landing page. */
export const SECRET_SANTA_PATH = '/secret-santa';

/**
 * Where every "pre-order" button leads. Kept here, not in a client
 * component file: a plain value imported from a 'use client' module into
 * a server component arrives as a client reference, not as the string.
 */
export const SECRET_SANTA_CHECKOUT_PATH = `${SECRET_SANTA_PATH}/checkout`;

/**
 * Where a shopper looking for a regular box is sent while only Secret
 * Santa pre-orders are taken. `from=order` tells the page to say why.
 */
export const SECRET_SANTA_PREORDER_HREF = `${SECRET_SANTA_PATH}?from=order`;

/** The line the page and checkout use to promise the delivery days. */
export const SECRET_SANTA_DELIVERY_PROMISE = 'Delivered on 21 or 22 December. You pick the day.';

/**
 * The delivery days a new order can still pick. A day stops being offered
 * at midnight East Africa Time as it begins: nothing is delivered the day
 * it is ordered, so an order on the morning of 21 December arrives on the
 * 22nd.
 */
export function secretSantaDeliveryDaysOpen(nowMs: number) {
  return SECRET_SANTA_DELIVERY_DAYS.filter((day) => nowMs < Date.parse(`${day.date}T00:00:00+03:00`));
}

/** What the page promises about delivery right now; empty once no day is left. */
export function secretSantaDeliveryPromise(nowMs: number): string {
  const open = secretSantaDeliveryDaysOpen(nowMs);
  if (open.length === SECRET_SANTA_DELIVERY_DAYS.length) {
    return SECRET_SANTA_DELIVERY_PROMISE;
  }
  return open.length > 0 ? `Order today for delivery on ${open.map((day) => day.label).join(' or ')}.` : '';
}

export type SecretSantaBoxKey = 'discovery' | 'ultimate';

export interface SecretSantaBoxDefinition {
  key: SecretSantaBoxKey;
  /** Fixed document id in `packages`, so orders and the allocation agree on which boxes count. */
  packageId: string;
  name: string;
  /** The launch price. The package document is what the checkout charges. */
  priceKes: number;
  headline: string;
  description: string;
  cta: string;
  featured: boolean;
}

export const SECRET_SANTA_BOXES: readonly SecretSantaBoxDefinition[] = [
  {
    key: 'discovery',
    packageId: 'secret-santa-2026-discovery',
    name: 'The Discovery Box',
    priceKes: 3500,
    headline: 'A little Asian adventure.',
    description: 'A fun collection of exciting Asian snacks for someone who loves discovering new flavours.',
    cta: 'Gift the Discovery Box',
    featured: false,
  },
  {
    key: 'ultimate',
    packageId: 'secret-santa-2026-ultimate',
    name: 'The Ultimate Box',
    priceKes: 5000,
    headline: 'A bigger Christmas surprise.',
    description:
      'An even more exciting Asian snack discovery experience, with more treats and more surprises.',
    cta: 'Gift the Ultimate Box',
    featured: true,
  },
] as const;

export function secretSantaBoxForPackage(packageId: string): SecretSantaBoxDefinition | null {
  return SECRET_SANTA_BOXES.find((box) => box.packageId === packageId) ?? null;
}

export function isSecretSantaPackage(packageId: string): boolean {
  return secretSantaBoxForPackage(packageId) !== null;
}

export function secretSantaBoxByKey(key: string): SecretSantaBoxDefinition | null {
  return SECRET_SANTA_BOXES.find((box) => box.key === key) ?? null;
}

export type SecretSantaState = 'open' | 'sold_out' | 'closed';

/**
 * Whether the campaign takes orders. The deadline wins over the count:
 * after 2 PM on the 21st the campaign is closed even with places left.
 */
export function secretSantaState(claimedCount: number, nowMs: number): SecretSantaState {
  if (nowMs >= SECRET_SANTA_DEADLINE_MS) return 'closed';
  if (claimedCount >= SECRET_SANTA_ALLOCATION) return 'sold_out';
  return 'open';
}

export function secretSantaRemaining(claimedCount: number): number {
  return Math.max(0, SECRET_SANTA_ALLOCATION - claimedCount);
}

export interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  /** True once the deadline has passed; every part is then 0. */
  done: boolean;
}

/** Whole days, hours, minutes and seconds from `nowMs` to `deadlineMs`, never negative. */
export function timeLeftUntil(deadlineMs: number, nowMs: number): TimeLeft {
  const remainingMs = deadlineMs - nowMs;
  if (!(remainingMs > 0)) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, done: true };
  }
  const totalSeconds = Math.floor(remainingMs / 1000);
  return {
    days: Math.floor(totalSeconds / 86_400),
    hours: Math.floor((totalSeconds % 86_400) / 3_600),
    minutes: Math.floor((totalSeconds % 3_600) / 60),
    seconds: totalSeconds % 60,
    done: false,
  };
}

/** What the public status endpoint returns and the page polls. */
export interface SecretSantaStatus {
  campaignId: string;
  allocation: number;
  claimed: number;
  remaining: number;
  state: SecretSantaState;
  deadline: string;
  /** Server time the figures were read at, so a client can correct a wrong phone clock. */
  serverTimeMs: number;
}

/** Max characters on the gift card, the same cap the order record enforces. */
export { GIFT_MESSAGE_MAX_LENGTH as SECRET_SANTA_MESSAGE_MAX_LENGTH } from '@/types/gift';

/** "KSh 3,500", the way the campaign writes prices. Grouped by hand so server and browser render identical text. */
export function formatKsh(amount: number): string {
  const whole = Math.round(amount);
  const grouped = String(Math.abs(whole)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `KSh ${whole < 0 ? '-' : ''}${grouped}`;
}
