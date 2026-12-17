import 'server-only';

import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { adminFirestore } from '@/lib/firebase/admin';
import {
  SECRET_SANTA_ALLOCATION,
  SECRET_SANTA_BOXES,
  SECRET_SANTA_CAMPAIGN_ID,
  SECRET_SANTA_DEADLINE_ISO,
  SECRET_SANTA_DEADLINE_MS,
  SECRET_SANTA_HOLD_MS,
  secretSantaRemaining,
  secretSantaState,
  type SecretSantaBoxDefinition,
  type SecretSantaStatus,
} from '@/lib/campaigns/secretSanta';
import {
  seasonalCampaignRepository,
  type HoldResult,
  type SeasonalCampaignLedger,
} from '@/repositories/seasonalCampaignRepository';
import type { Package } from '@/types';

/**
 * Snack Quest Secret Santa 2026 (§ Christmas pre-order campaign).
 *
 * The campaign sells through the website checkout every other box uses:
 * same pricing from the package document, same M-Pesa STK push, same
 * callback, same order. What this adds is the one thing a normal box does
 * not have, a shared allocation of 50 paid orders and a deadline, and the
 * two package documents the campaign's boxes live in.
 */

export interface SecretSantaBox {
  definition: SecretSantaBoxDefinition;
  /** From the package document, which is what the checkout charges. */
  priceKes: number;
  name: string;
  imageUrl: string | null;
  isActive: boolean;
}

export const SECRET_SANTA_LIMITS = {
  allocation: SECRET_SANTA_ALLOCATION,
  deadlineMs: SECRET_SANTA_DEADLINE_MS,
  holdMs: SECRET_SANTA_HOLD_MS,
} as const;

/** Firestore's ALREADY_EXISTS, raised by `create()` when another request made the document first. */
const ALREADY_EXISTS = 6;

function packageDocumentFor(box: SecretSantaBoxDefinition, businessId: string): Record<string, unknown> {
  const now = FieldValue.serverTimestamp();
  return {
    businessId,
    name: box.name,
    description: box.description,
    priceKes: box.priceKes,
    isActive: true,
    imageUrl: null,
    campaignId: SECRET_SANTA_CAMPAIGN_ID,
    ...(box.featured ? { highlightLabel: 'Bigger surprise' } : {}),
    // The checkout's own expiry gate refuses the box after the deadline,
    // on top of the campaign's check, so the two cannot drift apart.
    offerExpiresAt: Timestamp.fromMillis(SECRET_SANTA_DEADLINE_MS),
    createdAt: now,
    updatedAt: now,
    createdBy: 'system:secret-santa',
    updatedBy: 'system:secret-santa',
    deletedAt: null,
  };
}

class SecretSantaService {
  /**
   * The two campaign boxes, creating their package documents the first
   * time they are needed.
   *
   * Created with `create()` at fixed ids, so two first visitors at once
   * make one document each, not two, and an admin's later edits (a photo,
   * a price, switching a box off) are never overwritten.
   */
  async ensureBoxes(businessId: string): Promise<SecretSantaBox[]> {
    const refs = SECRET_SANTA_BOXES.map((box) => adminFirestore.collection('packages').doc(box.packageId));
    let snapshots = await adminFirestore.getAll(...refs);

    const missing = SECRET_SANTA_BOXES.filter((_, index) => !snapshots[index].exists);
    if (missing.length > 0) {
      await Promise.all(
        missing.map(async (box) => {
          try {
            await adminFirestore.collection('packages').doc(box.packageId).create(packageDocumentFor(box, businessId));
          } catch (error) {
            if ((error as { code?: number }).code !== ALREADY_EXISTS) throw error;
          }
        }),
      );
      snapshots = await adminFirestore.getAll(...refs);
    }

    return SECRET_SANTA_BOXES.map((definition, index) => {
      const data = snapshots[index].data() as Package | undefined;
      const belongs = data?.businessId === businessId;
      return {
        definition,
        priceKes: belongs ? data!.priceKes : definition.priceKes,
        name: belongs ? data!.name : definition.name,
        imageUrl: belongs ? (data!.imageUrl ?? null) : null,
        isActive: belongs ? data!.isActive : false,
      };
    });
  }

  /**
   * What the page shows. `claimed` is paid boxes only: paid on the
   * website, plus paid boxes sold elsewhere and recorded in Admin. A
   * checkout still waiting on M-Pesa is never counted.
   */
  async getStatus(nowMs: number = Date.now()): Promise<SecretSantaStatus> {
    const ledger = await seasonalCampaignRepository.getLedger(SECRET_SANTA_CAMPAIGN_ID);
    return {
      campaignId: SECRET_SANTA_CAMPAIGN_ID,
      allocation: SECRET_SANTA_ALLOCATION,
      claimed: ledger.claimedCount,
      remaining: secretSantaRemaining(ledger.claimedCount),
      state: secretSantaState(ledger.claimedCount, nowMs),
      deadline: SECRET_SANTA_DEADLINE_ISO,
      serverTimeMs: nowMs,
    };
  }

  /** The breakdown behind the page's count, for Admin. */
  async getSalesSummary(nowMs: number = Date.now()): Promise<SecretSantaSalesSummary> {
    return salesSummary(await seasonalCampaignRepository.getLedger(SECRET_SANTA_CAMPAIGN_ID), nowMs);
  }

  /**
   * Records the total number of paid boxes sold outside the website.
   * Refused, with the most it can be, when it would take places website
   * customers have already paid for.
   */
  async setSoldElsewhere(
    count: number,
    actorId: string,
    nowMs: number = Date.now(),
  ): Promise<{ saved: true; summary: SecretSantaSalesSummary } | { saved: false; max: number }> {
    const result = await seasonalCampaignRepository.setSoldElsewhere(
      SECRET_SANTA_CAMPAIGN_ID,
      count,
      { allocation: SECRET_SANTA_ALLOCATION },
      actorId,
      nowMs,
    );
    if (!result.saved) return { saved: false, max: result.max };
    return { saved: true, summary: salesSummary(result.ledger, nowMs) };
  }

  /** Holds a place for a checkout about to send an M-Pesa prompt. Keyed by the paying phone. */
  holdPlace(phoneNumber: string, nowMs: number = Date.now()): Promise<HoldResult> {
    return seasonalCampaignRepository.acquireHold(SECRET_SANTA_CAMPAIGN_ID, phoneNumber, SECRET_SANTA_LIMITS, nowMs);
  }

  /** Hands a held place back: the payment failed, was cancelled, or the prompt never went out. */
  releasePlace(phoneNumber: string): Promise<void> {
    return seasonalCampaignRepository.releaseHold(SECRET_SANTA_CAMPAIGN_ID, phoneNumber);
  }
}

export interface SecretSantaSalesSummary {
  allocation: number;
  paidOnWebsite: number;
  soldElsewhere: number;
  /** `paidOnWebsite + soldElsewhere`: what the page counts as claimed. */
  claimed: number;
  remaining: number;
  /** Checkouts waiting on an M-Pesa prompt right now. Not counted as claimed. */
  payingNow: number;
  soldElsewhereUpdatedAtMs: number | null;
  soldElsewhereUpdatedBy: string | null;
}

function salesSummary(ledger: SeasonalCampaignLedger, nowMs: number): SecretSantaSalesSummary {
  return {
    allocation: SECRET_SANTA_ALLOCATION,
    paidOnWebsite: ledger.paidCount,
    soldElsewhere: ledger.soldElsewhere,
    claimed: ledger.claimedCount,
    remaining: secretSantaRemaining(ledger.claimedCount),
    payingNow: Object.values(ledger.holds).filter((hold) => hold.expiresAtMs > nowMs).length,
    soldElsewhereUpdatedAtMs: ledger.soldElsewhereUpdatedAtMs,
    soldElsewhereUpdatedBy: ledger.soldElsewhereUpdatedBy,
  };
}

/** What a refused hold tells the buyer. Written for them, not for a log. */
export function secretSantaRefusalMessage(reason: 'closed' | 'sold_out' | 'busy' | 'contended'): string {
  switch (reason) {
    case 'closed':
      return 'Secret Santa pre-orders closed on 21 December at 2:00 PM. Thank you for the love this Christmas.';
    case 'sold_out':
      return 'All 50 Christmas orders have been claimed. Thank you for the love this Christmas.';
    case 'busy':
      return 'The last boxes are being paid for right now. If any payment does not go through, its place opens again, so try again in a few minutes.';
    case 'contended':
      return 'Lots of people are ordering at this exact moment. Please try again in a few seconds.';
  }
}

export const secretSantaService = new SecretSantaService();
