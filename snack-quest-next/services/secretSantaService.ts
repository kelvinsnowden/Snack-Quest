import 'server-only';

import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { adminFirestore } from '@/lib/firebase/admin';
import {
  SECRET_SANTA_AVAILABILITY,
  SECRET_SANTA_BOXES,
  SECRET_SANTA_CAMPAIGN_ID,
  SECRET_SANTA_DEADLINE_MS,
  SECRET_SANTA_HOLD_MS,
  secretSantaStatus,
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
 * callback, same order. What this adds is a deadline, the fixed
 * availability the page shows, the two package documents the campaign's
 * boxes live in, and a sales record for Admin.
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
   * What the page shows: the fixed availability and whether the deadline
   * has passed. Reads nothing, so it costs nothing per page view.
   */
  getStatus(nowMs: number = Date.now()): SecretSantaStatus {
    return secretSantaStatus(nowMs);
  }

  /** What has actually sold, for Admin. Never shown on the public page. */
  async getSalesSummary(nowMs: number = Date.now()): Promise<SecretSantaSalesSummary> {
    return salesSummary(await seasonalCampaignRepository.getLedger(SECRET_SANTA_CAMPAIGN_ID), nowMs);
  }

  /** Records the total number of paid boxes sold outside the website. Any whole number. */
  async setSoldElsewhere(count: number, actorId: string, nowMs: number = Date.now()): Promise<SecretSantaSalesSummary> {
    const ledger = await seasonalCampaignRepository.setSoldElsewhere(SECRET_SANTA_CAMPAIGN_ID, count, actorId, nowMs);
    return salesSummary(ledger, nowMs);
  }

  /**
   * Notes a checkout about to send an M-Pesa prompt, keyed by the paying
   * phone, for Admin's "paying right now". Refused only after the deadline.
   */
  holdPlace(phoneNumber: string, nowMs: number = Date.now()): Promise<HoldResult> {
    return seasonalCampaignRepository.acquireHold(SECRET_SANTA_CAMPAIGN_ID, phoneNumber, SECRET_SANTA_LIMITS, nowMs);
  }

  /** Drops a checkout from "paying right now": the payment failed, was cancelled, or the prompt never went out. */
  releasePlace(phoneNumber: string): Promise<void> {
    return seasonalCampaignRepository.releaseHold(SECRET_SANTA_CAMPAIGN_ID, phoneNumber);
  }
}

export interface SecretSantaSalesSummary {
  paidOnWebsite: number;
  soldElsewhere: number;
  /** `paidOnWebsite + soldElsewhere`. */
  totalSold: number;
  /** Checkouts waiting on an M-Pesa prompt right now. Not counted as sold. */
  payingNow: number;
  /** The fixed figures the public page shows, whatever has sold: `SECRET_SANTA_AVAILABILITY`. */
  shown: { available: number; total: number };
  soldElsewhereUpdatedAtMs: number | null;
  soldElsewhereUpdatedBy: string | null;
}

function salesSummary(ledger: SeasonalCampaignLedger, nowMs: number): SecretSantaSalesSummary {
  return {
    paidOnWebsite: ledger.paidCount,
    soldElsewhere: ledger.soldElsewhere,
    totalSold: ledger.totalSold,
    payingNow: Object.values(ledger.holds).filter((hold) => hold.expiresAtMs > nowMs).length,
    shown: { available: SECRET_SANTA_AVAILABILITY.available, total: SECRET_SANTA_AVAILABILITY.total },
    soldElsewhereUpdatedAtMs: ledger.soldElsewhereUpdatedAtMs,
    soldElsewhereUpdatedBy: ledger.soldElsewhereUpdatedBy,
  };
}

/** What a refused checkout tells the buyer. Written for them, not for a log. The deadline is the only refusal. */
export function secretSantaRefusalMessage(reason: 'closed'): string {
  switch (reason) {
    case 'closed':
      return 'Secret Santa pre-orders closed on 21 December at 2:00 PM. Thank you for the love this Christmas.';
  }
}

export const secretSantaService = new SecretSantaService();
