import 'server-only';

import { FieldValue, type DocumentReference, type Transaction } from 'firebase-admin/firestore';
import { adminFirestore } from '@/lib/firebase/admin';

/**
 * The allocation ledger of a limited seasonal campaign (§ Christmas
 * pre-order campaign), one document per campaign.
 *
 * One document on purpose. Every decision that could push the campaign
 * past its allocation (a checkout taking a place, a payment turning a
 * place into an order) reads and writes this same document inside a
 * Firestore transaction, so two of them can never both see the 50th
 * place as free. Firestore serialises transactions on a document; a
 * count spread over many documents would need a query to be serialised
 * the same way, and that is the part that is easy to get subtly wrong.
 *
 * Two maps, both small by construction:
 *
 * - `paid`, keyed by checkout snapshot id: one entry per paid order. The
 *   claimed count is its size, nothing else, so a payment can only ever
 *   add exactly one, and a second success signal for the same checkout
 *   finds its entry already there and adds nothing.
 * - `holds`, keyed by the paying phone number: places held by checkouts
 *   waiting on an M-Pesa prompt. They are never shown as claimed. A
 *   failed or cancelled payment removes its hold at once; one nobody
 *   answers lapses at `expiresAtMs`. Lapsed holds are dropped on every
 *   write, so the map only ever holds live checkouts.
 *
 * And one number: `soldElsewhere`, boxes the owner sold and was paid for
 * outside the website (WhatsApp, Instagram, in person) and recorded in
 * Admin. They come out of the same allocation, so the claimed count is
 * `paid` plus `soldElsewhere`, and every check below uses that sum.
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
  /** `paidCount + soldElsewhere`: the places actually taken. */
  claimedCount: number;
}

export interface CampaignLimits {
  allocation: number;
  deadlineMs: number;
  holdMs: number;
}

export type SoldElsewhereResult =
  | { saved: true; ledger: SeasonalCampaignLedger }
  /** More than the places not already paid for on the website. */
  | { saved: false; reason: 'over_allocation'; max: number };

export type HoldResult =
  | { held: true; paidCount: number }
  | {
      held: false;
      /**
       * `closed`: past the deadline. `sold_out`: every place is paid for.
       * `busy`: the remaining places are held by checkouts still waiting
       * on M-Pesa, any of which may yet fail and free its place.
       * `contended`: so many checkouts arrived at the same instant that
       * this one could not get its turn; nothing was decided against it.
       */
      reason: 'closed' | 'sold_out' | 'busy' | 'contended';
      paidCount: number;
    };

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
    claimedCount: paidCount + soldElsewhere,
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
   * Takes, or renews, the place a checkout needs before an M-Pesa prompt
   * is sent. Refused when the deadline has passed, when every place is
   * claimed, or when claimed places and other live checkouts already fill
   * the allocation.
   *
   * A phone that already holds a place renews its own hold rather than
   * taking a second one, so retrying a failed prompt never counts twice.
   */
  async acquireHold(
    campaignId: string,
    holderKey: string,
    limits: CampaignLimits,
    nowMs: number = Date.now(),
  ): Promise<HoldResult> {
    const ref = ledgerRef(campaignId);
    try {
      return await this.acquireHoldOnce(ref, campaignId, holderKey, limits, nowMs);
    } catch (error) {
      // Firestore's ABORTED after its own retries: too many checkouts
      // on this one document at once. An honest "try again", never an
      // error page, and never a place taken.
      if ((error as { code?: number }).code === ABORTED) {
        const ledger = await this.getLedger(campaignId);
        return { held: false, reason: 'contended', paidCount: ledger.paidCount };
      }
      throw error;
    }
  }

  private acquireHoldOnce(
    ref: DocumentReference,
    campaignId: string,
    holderKey: string,
    limits: CampaignLimits,
    nowMs: number,
  ): Promise<HoldResult> {
    return adminFirestore.runTransaction(async (tx) => {
      const ledger = readLedger(campaignId, (await tx.get(ref)).data());
      const holds = liveHolds(ledger.holds, nowMs);

      if (nowMs >= limits.deadlineMs) {
        return { held: false, reason: 'closed', paidCount: ledger.paidCount };
      }
      if (ledger.claimedCount >= limits.allocation) {
        return { held: false, reason: 'sold_out', paidCount: ledger.paidCount };
      }
      const othersHolding = Object.keys(holds).filter((key) => key !== holderKey).length;
      if (ledger.claimedCount + othersHolding >= limits.allocation) {
        return { held: false, reason: 'busy', paidCount: ledger.paidCount };
      }

      holds[holderKey] = { heldAtMs: nowMs, expiresAtMs: nowMs + limits.holdMs };
      writeLedger(tx, ref, { ...ledger, holds });
      return { held: true, paidCount: ledger.paidCount } as const;
    }, { maxAttempts: 10 });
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
   *
   * At most the places not already paid for on the website: a box sold
   * on WhatsApp cannot take a place a website customer has paid for.
   * Live checkouts are not protected the same way, because the sales
   * being recorded have already happened; a held checkout that then pays
   * is flagged as oversold, like one whose hold lapsed.
   */
  async setSoldElsewhere(
    campaignId: string,
    count: number,
    limits: Pick<CampaignLimits, 'allocation'>,
    actorId: string,
    nowMs: number = Date.now(),
  ): Promise<SoldElsewhereResult> {
    if (!Number.isInteger(count) || count < 0) {
      throw new RangeError('The number sold elsewhere must be a whole number, 0 or more.');
    }
    const ref = ledgerRef(campaignId);
    return adminFirestore.runTransaction(async (tx) => {
      const ledger = readLedger(campaignId, (await tx.get(ref)).data());
      const max = Math.max(0, limits.allocation - ledger.paidCount);
      if (count > max) {
        return { saved: false, reason: 'over_allocation', max } as const;
      }
      const next: SeasonalCampaignLedger = {
        ...ledger,
        holds: liveHolds(ledger.holds, nowMs),
        soldElsewhere: count,
        soldElsewhereUpdatedAtMs: nowMs,
        soldElsewhereUpdatedBy: actorId,
        claimedCount: ledger.paidCount + count,
      };
      writeLedger(tx, ref, next);
      return { saved: true, ledger: next } as const;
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
 * The write half: one paid order becomes exactly one claimed place, in
 * the same transaction that creates the order, so the count and the
 * orders cannot disagree.
 *
 * `oversold` is true only when every place was already claimed when
 * this payment arrived (its hold lapsed and someone else took the place,
 * or boxes sold elsewhere were recorded while it was paying). The money
 * is real and the order is kept; the flag is there so a person is told
 * to honour or refund it.
 */
export function recordPaidInTransaction(
  tx: Transaction,
  read: PendingCampaignRead,
  entry: { snapshotId: string; orderId: string; packageId: string; holderKey: string },
  limits: Pick<CampaignLimits, 'allocation'>,
  nowMs: number = Date.now(),
): { counted: boolean; oversold: boolean; paidCount: number; claimedCount: number } {
  const { ledger, ref } = read;
  if (entry.snapshotId in ledger.paid) {
    return { counted: false, oversold: false, paidCount: ledger.paidCount, claimedCount: ledger.claimedCount };
  }
  const oversold = ledger.claimedCount >= limits.allocation;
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
  return { counted: true, oversold, paidCount, claimedCount: paidCount + ledger.soldElsewhere };
}

export const seasonalCampaignRepository = new SeasonalCampaignRepository();
