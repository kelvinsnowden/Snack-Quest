import type { DeliveryDetails } from '@/types';

/**
 * The one place a `DeliveryDetails` object becomes a human-readable
 * line — used by admin notifications, the order's stored address
 * label, and anywhere else that previously had its own ad hoc
 * ternary. Pure, no I/O, so it's usable from both the state machine's
 * message builders and the Services.
 */
export function formatDeliveryLabel(delivery: DeliveryDetails): string {
  const day = delivery.scheduledDate ? `, deliver on ${formatScheduledDate(delivery.scheduledDate)}` : '';
  if (delivery.method === 'pickup') {
    return delivery.pickupStationName
      ? `${delivery.pickupStationName}, ${delivery.county} (Fargo Courier pickup)${day}`
      : `${delivery.county} — Fargo Courier pickup point${day}`;
  }
  const parts = [delivery.addressText, delivery.estate, delivery.landmark].filter(Boolean);
  return `${parts.join(', ')} (door delivery, ${delivery.county})${day}`;
}

/**
 * "Monday 21 December" from a YYYY-MM-DD delivery day (§ Christmas
 * pre-order campaign). Read as a calendar date in UTC, so no server or
 * browser time zone can move it to the day before.
 */
export function formatScheduledDate(date: string, style: 'long' | 'short' = 'long'): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    return date;
  }
  return new Intl.DateTimeFormat('en-GB', {
    weekday: style,
    day: 'numeric',
    month: style,
    timeZone: 'UTC',
  }).format(parsed);
}
