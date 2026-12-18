import 'server-only';

import { FieldValue, type DocumentReference, type Transaction } from 'firebase-admin/firestore';
import { adminFirestore } from '@/lib/firebase/admin';

/**
 * The sales ledger of a seasonal campaign (§ Christmas pre-order
 * campaign), one document per campaign, read by Admin only.
 *
 * It decides nothing. The public page shows a fixed availability
 * (`SECRET_SANTA_AVAILABILITY`), never this document, and no count here
 * can refuse an order: the campaign has no sold-out, only a deadline.
 * What it keeps is the record Admin's Secret Santa page shows.
 *
 * Two maps, both small by construction:
 *
 * - `paid`, keyed by checkout snapshot id: one entry per paid order,
 *   written in the same transaction that creates the order, so a second
 *   success signal for the same checkout finds its entry already there
 *   and adds nothing.
 * - `holds`, keyed by the paying phone number: checkouts waiting on an
 *   M-Pesa prompt, which Admin lists as "paying right now". A failed or
 *   cancelled payment removes its hold at once; one nobody answers lapses
 *   at `expiresAtMs`. Lapsed holds are dropped on every write, so the map
 *   only ever holds live checkouts.
 *
 * And one number: `soldElsewhere`, boxes the owner sold and was paid for
 * outside the website (WhatsApp, Instagram, in person) and recorded in
 * Admin.
 */

const COLLECTION = 'seasonalCampaigns';

/** gRPC ABORTED: a transaction that lost to others on the same document more times than it retries. */
const ABORTED = 10;

export interface CampaignHold {
  heldAtMs: number;
  expiresAtMs: number;
}

export interface CampaignPaidEntry {
  orderId: string;
  packageId: string;
  paidAtMs: number;
  /** The phone that paid, so the hold it came from can be found and cleared. */
  holderKey: string;
}

export interface SeasonalCampaignLedger {
  campaignId: string;
  /** Paid orders on the website: the size of `paid`. */
  paidCount: number;
  paid: Record<string, CampaignPaidEntry>;
  holds: Record<string, CampaignHold>;
  /** Paid boxes sold outside the website, as recorded in Admin. */
  soldElsewhere: number;
  soldElsewhereUpdatedAtMs: number | null;
  soldElsewhereUpdatedBy: string | null;
  /** `paidCount + soldElsewhere`: every box sold so far. */
  totalSold: number;
}

export interface CampaignLimits {
  deadlineMs: number;
  holdMs: number;
}

/**
 * `closed` is the only refusal: past the deadline. No count refuses a
 * checkout, and a hold that loses a race for the ledger is let through
 * unrecorded rather than turning a customer away.
 */
export type HoldResult = { held: true } | { held: false; reason: 'closed' };

function ledgerRef(campaignId: string): DocumentReference {
  return adminFirestore.collection(COLLECTION).doc(campaignId);
}

/** A count read back from the document: a whole number, never negative. */
function wholeCount(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : 0;
}

function readLedger(campaignId: string, data: FirebaseFirestore.DocumentData | undefined): SeasonalCampaignLedger {
  const paid = (data?.paid as Record<string, CampaignPaidEntry> | undefined) ?? {};
  const paidCount = Object.keys(paid).length;
  const soldElsewhere = wholeCount(data?.soldElsewhere);
  return {
    campaignId,
    paid,
    paidCount,
    holds: (data?.holds as Record<string, CampaignHold> | undefined) ?? {},
    soldElsewhere,
    soldElsewhereUpdatedAtMs: typeof data?.soldElsewhereUpdatedAtMs === 'number' ? data.soldElsewhereUpdatedAtMs : null,
    soldElsewhereUpdatedBy: typeof data?.soldElsewhereUpdatedBy === 'string' ? data.soldElsewhereUpdatedBy : null,
    totalSold: paidCount + soldElsewhere,
  };
}

function liveHolds(holds: Record<string, CampaignHold>, nowMs: number): Record<string, CampaignHold> {
  return Object.fromEntries(Object.entries(holds).filter(([, hold]) => hold.expiresAtMs > nowMs));
}

function writeLedger(tx: Transaction, ref: DocumentReference, ledger: SeasonalCampaignLedger): void {
  // The whole document, not a merge: the maps are rewritten as one value
  // so a dropped hold is actually gone rather than left behind by a merge.
  // Which is also why every field is listed here: one left out is wiped.
  tx.set(ref, {
    campaignId: ledger.campaignId,
    paid: ledger.paid,
    paidCount: Object.keys(ledger.paid).length,
    holds: ledger.holds,
    soldElsewhere: ledger.soldElsewhere,
    soldElsewhereUpdatedAtMs: ledger.soldElsewhereUpdatedAtMs,
    soldElsewhereUpdatedBy: ledger.soldElsewhereUpdatedBy,
    updatedAt: FieldValue.serverTimestamp(),
  });
}

/** What `recordPaidInTransaction` needs read before the transaction's first write. */
export interface PendingCampaignRead {
  ref: DocumentReference;
  ledger: SeasonalCampaignLedger;
}

class SeasonalCampaignRepository {
  async getLedger(campaignId: string): Promise<SeasonalCampaignLedger> {
    const snapshot = await ledgerRef(campaignId).get();
    return readLedger(campaignId, snapshot.data());
  }

  /**
   * Notes a checkout about to send an M-Pesa prompt, for Admin's "paying
   * right now". Refused only once the deadline has passed: no count of
   * sales or other checkouts ever turns a customer away.
   *
   * A phone that is already listed renews its own entry rather than
   * adding a second one, so retrying a failed prompt never counts twice.
   */
  async acquireHold(
    campaignId: string,
    holderKey: string,
    limits: CampaignLimits,
    nowMs: number = Date.now(),
  ): Promise<HoldResult> {
    if (nowMs >= limits.deadlineMs) {
      return { held: false, reason: 'closed' };
    }
    const ref = ledgerRef(campaignId);
    try {
      await adminFirestore.runTransaction(async (tx) => {
        const ledger = readLedger(campaignId, (await tx.get(ref)).data());
        const holds = liveHolds(ledger.holds, nowMs);
        holds[holderKey] = { heldAtMs: nowMs, expiresAtMs: nowMs + limits.holdMs };
        writeLedger(tx, ref, { ...ledger, holds });
      }, { maxAttempts: 10 });
    } catch (error) {
      // Firestore's ABORTED after its own retries: too many checkouts on
      // this one document at once. The entry is only bookkeeping, so the
      // checkout goes ahead without it rather than being refused.
      if ((error as { code?: number }).code !== ABORTED) throw error;
    }
    return { held: true };
  }

  /** Gives a held place back, for a payment that failed, was cancelled or never went out. */
  async releaseHold(campaignId: string, holderKey: string, nowMs: number = Date.now()): Promise<void> {
    const ref = ledgerRef(campaignId);
    await adminFirestore.runTransaction(async (tx) => {
      const snapshot = await tx.get(ref);
      if (!snapshot.exists) return;
      const ledger = readLedger(campaignId, snapshot.data());
      if (!(holderKey in ledger.holds)) return;
      const holds = liveHolds(ledger.holds, nowMs);
      delete holds[holderKey];
      writeLedger(tx, ref, { ...ledger, holds });
    });
  }

  /**
   * Records how many paid boxes were sold outside the website. Replaces
   * the number rather than adding to it, so typing the same total twice
   * never counts twice, and a mistake is fixed by typing the right one.
   * Any whole number: the campaign has no cap to keep it under.
   */
  async setSoldElsewhere(
    campaignId: string,
    count: number,
    actorId: string,
    nowMs: number = Date.now(),
  ): Promise<SeasonalCampaignLedger> {
    if (!Number.isInteger(count) || count < 0) {
      throw new RangeError('The number sold elsewhere must be a whole number, 0 or more.');
    }
    const ref = ledgerRef(campaignId);
    return adminFirestore.runTransaction(async (tx) => {
      const ledger = readLedger(campaignId, (await tx.get(ref)).data());
      const next: SeasonalCampaignLedger = {
        ...ledger,
        holds: liveHolds(ledger.holds, nowMs),
        soldElsewhere: count,
        soldElsewhereUpdatedAtMs: nowMs,
        soldElsewhereUpdatedBy: actorId,
        totalSold: ledger.paidCount + count,
      };
      writeLedger(tx, ref, next);
      return next;
    });
  }
}

/**
 * The read half of counting a paid order, for the order-creation
 * transaction, which has to do every read before its first write.
 */
export async function readCampaignForPaidInTransaction(
  tx: Transaction,
  campaignId: string,
): Promise<PendingCampaignRead> {
  const ref = ledgerRef(campaignId);
  const snapshot = await tx.get(ref);
  return { ref, ledger: readLedger(campaignId, snapshot.data()) };
}

/**
 * The write half: one paid order is recorded exactly once, in the same
 * transaction that creates the order, so Admin's count and the orders
 * cannot disagree. Every payment counts; there is no allocation for one
 * to exceed.
 */
export function recordPaidInTransaction(
  tx: Transaction,
  read: PendingCampaignRead,
  entry: { snapshotId: string; orderId: string; packageId: string; holderKey: string },
  nowMs: number = Date.now(),
): { counted: boolean; paidCount: number; totalSold: number } {
  const { ledger, ref } = read;
  if (entry.snapshotId in ledger.paid) {
    return { counted: false, paidCount: ledger.paidCount, totalSold: ledger.totalSold };
  }
  const holds = liveHolds(ledger.holds, nowMs);
  delete holds[entry.holderKey];
  const paid = {
    ...ledger.paid,
    [entry.snapshotId]: {
      orderId: entry.orderId,
      packageId: entry.packageId,
      paidAtMs: nowMs,
      holderKey: entry.holderKey,
    },
  };
  writeLedger(tx, ref, { ...ledger, paid, holds });
  const paidCount = Object.keys(paid).length;
  return { counted: true, paidCount, totalSold: paidCount + ledger.soldElsewhere };
}

export const seasonalCampaignRepository = new SeasonalCampaignRepository();
