import 'server-only';

import { cache } from 'react';
import { getCurrentBusinessId } from '@/lib/business/currentBusinessId';
import { SECRET_SANTA_PATH } from '@/lib/campaigns/secretSanta';
import { getSiteUrl } from '@/lib/seo/siteUrl';
import { featureFlagService } from '@/services/featureFlagService';
import { secretSantaService } from '@/services/secretSantaService';

/**
 * Secret Santa pre-orders only (§ Christmas pre-order campaign).
 *
 * While the `secret_santa_preorders_only` flag is on, regular boxes are
 * not sold: the website sends shoppers to the Secret Santa page, and
 * WhatsApp answers with its link instead of taking an order. Secret
 * Santa boxes, and orders staff place in Admin, are never affected.
 *
 * Only for the business the campaign sells for: another business has
 * no Secret Santa page to send anyone to.
 */

export const PREORDERS_ONLY_FLAG = 'secret_santa_preorders_only';

/** A regular order refused while only Secret Santa pre-orders are taken. The message is written for the customer. */
export class RegularOrdersPausedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RegularOrdersPausedError';
  }
}

export async function regularOrdersPaused(businessId: string): Promise<boolean> {
  if (businessId !== getCurrentBusinessId()) return false;
  return featureFlagService.isEnabled(businessId, PREORDERS_ONLY_FLAG);
}

/** The same answer once per request, for pages that ask from more than one place. */
export const regularOrdersPausedForRequest = cache(regularOrdersPaused);

/**
 * What a customer asking for a regular box is told. Points to Secret
 * Santa only while it still takes orders; after it closes or sells out
 * there is nowhere to send them, so it says only that orders are paused.
 */
export async function regularOrdersPausedMessage(nowMs: number = Date.now()): Promise<string> {
  const status = await secretSantaService.getStatus(nowMs);
  if (status.state !== 'open') {
    return 'We’re not taking new orders right now. Thank you for your patience.';
  }
  return (
    'We’re only taking Secret Santa pre-orders right now 🎄 ' +
    `Pre-order a Christmas mystery box here: ${getSiteUrl()}${SECRET_SANTA_PATH}`
  );
}
