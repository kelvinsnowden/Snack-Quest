import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminFirestore } from '@/lib/firebase/admin';

const { initiateStkPushMock, queryStkStatusMock } = vi.hoisted(() => ({
  initiateStkPushMock: vi.fn(),
  queryStkStatusMock: vi.fn(),
}));

vi.mock('@/lib/integrations/daraja/darajaGateway', () => ({
  darajaGateway: { initiateStkPush: initiateStkPushMock, queryStkStatus: queryStkStatusMock },
}));

import {
  ConversationService,
  WebCheckoutConflictError,
  WebCheckoutValidationError,
} from '@/services/conversationService';
import { conversationRepository } from '@/repositories/conversationRepository';
import { packageRepository } from '@/repositories/packageRepository';
import { pickupStationRepository } from '@/repositories/pickupStationRepository';
import { paymentIntentRepository } from '@/repositories/paymentIntentRepository';
import { referralLinkRepository } from '@/repositories/referralLinkRepository';
import { seasonalCampaignRepository } from '@/repositories/seasonalCampaignRepository';
import { secretSantaService, SECRET_SANTA_LIMITS } from '@/services/secretSantaService';
import {
  SECRET_SANTA_ALLOCATION,
  SECRET_SANTA_BOXES,
  SECRET_SANTA_CAMPAIGN_ID,
  SECRET_SANTA_DEADLINE_MS,
  SECRET_SANTA_DELIVERY_PROMISE,
  SECRET_SANTA_HOLD_MS,
  secretSantaDeliveryDaysOpen,
  secretSantaDeliveryPromise,
  secretSantaState,
  timeLeftUntil,
} from '@/lib/campaigns/secretSanta';
import { formatDeliveryLabel } from '@/lib/delivery/format';
import { FakeWhatsAppGateway } from '../helpers/fakeWhatsAppGateway';

/**
 * Snack Quest Secret Santa 2026 (§ Christmas pre-order campaign), against
 * the real emulator with only Daraja's HTTP call faked.
 *
 * What these prove is what the campaign promises the people buying from
 * it: 50 places and never 51, one paid order is exactly one claimed place,
 * a payment that fails or is cancelled claims nothing and gives its place
 * back, and nothing is sold after 2 PM on 21 December.
 */

const BUSINESS_ID = 'biz-secret-santa-test';
const DISCOVERY = SECRET_SANTA_BOXES[0];
const ULTIMATE = SECRET_SANTA_BOXES[1];
/** A week before the deadline, so these tests mean the same thing after Christmas. */
const CAMPAIGN_RUNNING = new Date('2026-12-15T10:00:00+03:00');

let stationId: string;

function service() {
  const gateway = new FakeWhatsAppGateway();
  return new ConversationService(gateway, gateway);
}

function phone(n: number): string {
  return `07${String(10_000_000 + n).padStart(8, '0')}`;
}

function checkoutInput(overrides: Record<string, unknown> = {}) {
  return {
    packageId: DISCOVERY.packageId,
    quantity: 1,
    customerName: 'Wanjiru Kamau',
    phone: '0712345678',
    county: 'Nairobi',
    deliveryMethod: 'pickup' as const,
    pickupStationId: stationId,
    gift: { recipientName: 'Auntie Njeri', recipientPhone: '0722000111', message: 'Merry Christmas!' },
    deliveryDate: '2026-12-22',
    ...overrides,
  };
}

async function paymentFor(checkoutSessionId: string) {
  const conversation = await conversationRepository.findById(checkoutSessionId);
  const intents = await paymentIntentRepository.listByStatus(BUSINESS_ID, ['processing']);
  const intent = intents.find((candidate) => candidate.data.conversationId === checkoutSessionId)!;
  return {
    intentId: intent.id,
    conversationId: checkoutSessionId,
    snapshotId: conversation!.conversationCheckoutSnapshotId!,
  };
}

async function seedPaidLedger(paidCount: number) {
  const paid = Object.fromEntries(
    Array.from({ length: paidCount }, (_, i) => [
      `snapshot-${i}`,
      { orderId: `order-${i}`, packageId: DISCOVERY.packageId, paidAtMs: 0, holderKey: `2547000${i}` },
    ]),
  );
  await adminFirestore
    .collection('seasonalCampaigns')
    .doc(SECRET_SANTA_CAMPAIGN_ID)
    .set({ campaignId: SECRET_SANTA_CAMPAIGN_ID, paid, paidCount, holds: {} });
}

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(CAMPAIGN_RUNNING);
});

afterAll(() => {
  vi.useRealTimers();
});

beforeEach(async () => {
  vi.clearAllMocks();
  vi.setSystemTime(CAMPAIGN_RUNNING);
  let push = 0;
  initiateStkPushMock.mockImplementation(async () => {
    push += 1;
    return { checkoutRequestId: `ws_CO_santa_${push}`, merchantRequestId: `merchant_${push}` };
  });
  for (const collection of [
    'conversations',
    'conversationCheckoutSnapshots',
    'packages',
    'pickupStations',
    'paymentIntents',
    'orders',
    'orderItems',
    'referralLinks',
    'seasonalCampaigns',
    'domainEvents',
    'webhookEvents',
    'customerWallets',
  ]) {
    await adminFirestore.recursiveDelete(adminFirestore.collection(collection));
  }
  stationId = await pickupStationRepository.create(
    {
      businessId: BUSINESS_ID,
      courier: 'fargo',
      name: 'Kasarani Pickup Station',
      latitude: 0,
      longitude: 0,
      description: 'Next to the mall',
      county: 'Nairobi',
      town: 'Kasarani',
      zone: 'Upcountry',
      shippingOrigin: 'Nairobi',
      packageCategory: 'small',
      deliveryFeeKes: 300,
      isActive: true,
      searchTokens: ['kasarani', 'nairobi'],
    },
    'test',
  );
  await secretSantaService.ensureBoxes(BUSINESS_ID);
});

describe('the campaign clock', () => {
  it('ends at 2:00 PM East Africa Time on 21 December 2026, which is 11:00 UTC', () => {
    expect(new Date(SECRET_SANTA_DEADLINE_MS).toISOString()).toBe('2026-12-21T11:00:00.000Z');
  });

  it('counts down in whole days, hours, minutes and seconds, and stops at zero', () => {
    const now = Date.parse('2026-12-20T12:59:30+03:00');
    expect(timeLeftUntil(SECRET_SANTA_DEADLINE_MS, now)).toEqual({
      days: 1,
      hours: 1,
      minutes: 0,
      seconds: 30,
      done: false,
    });
    expect(timeLeftUntil(SECRET_SANTA_DEADLINE_MS, SECRET_SANTA_DEADLINE_MS + 5_000)).toEqual({
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      done: true,
    });
  });

  it('is closed after the deadline even with places left, and sold out at 50 paid', () => {
    expect(secretSantaState(10, SECRET_SANTA_DEADLINE_MS - 1)).toBe('open');
    expect(secretSantaState(10, SECRET_SANTA_DEADLINE_MS)).toBe('closed');
    expect(secretSantaState(SECRET_SANTA_ALLOCATION, SECRET_SANTA_DEADLINE_MS - 1)).toBe('sold_out');
  });

  it('offers 21 December for delivery only until that day begins in Nairobi', () => {
    const dates = (iso: string) => secretSantaDeliveryDaysOpen(Date.parse(iso)).map((day) => day.date);
    expect(dates('2026-12-20T23:59:59+03:00')).toEqual(['2026-12-21', '2026-12-22']);
    // Midnight in Nairobi is still 20 December in UTC: the day must follow Kenya, not the server.
    expect(dates('2026-12-21T00:00:00+03:00')).toEqual(['2026-12-22']);
    expect(dates('2026-12-21T13:59:59+03:00')).toEqual(['2026-12-22']);

    expect(secretSantaDeliveryPromise(Date.parse('2026-12-15T10:00:00+03:00'))).toBe(SECRET_SANTA_DELIVERY_PROMISE);
    expect(secretSantaDeliveryPromise(Date.parse('2026-12-21T09:00:00+03:00'))).toBe(
      'Order today for delivery on Tuesday 22 December.',
    );
  });
});

describe('the two boxes', () => {
  it('are created once at their launch prices, and kept out of the normal box list', async () => {
    // A second visitor arriving at the same moment makes nothing twice.
    await Promise.all([secretSantaService.ensureBoxes(BUSINESS_ID), secretSantaService.ensureBoxes(BUSINESS_ID)]);

    const discovery = await packageRepository.findById(BUSINESS_ID, DISCOVERY.packageId);
    const ultimate = await packageRepository.findById(BUSINESS_ID, ULTIMATE.packageId);
    expect(discovery).toMatchObject({ priceKes: 3500, isActive: true, campaignId: SECRET_SANTA_CAMPAIGN_ID });
    expect(ultimate).toMatchObject({ priceKes: 5000, isActive: true, campaignId: SECRET_SANTA_CAMPAIGN_ID });

    const listed = await packageRepository.listActive(BUSINESS_ID);
    expect(listed.map((pkg) => pkg.id)).not.toContain(DISCOVERY.packageId);
    expect(listed.map((pkg) => pkg.id)).not.toContain(ULTIMATE.packageId);
  });

  it('never overwrites an admin’s later change to a box', async () => {
    await packageRepository.update(ULTIMATE.packageId, { imageUrl: 'https://example.com/ultimate.jpg' }, 'admin');
    const boxes = await secretSantaService.ensureBoxes(BUSINESS_ID);
    expect(boxes.find((box) => box.definition.key === 'ultimate')?.imageUrl).toBe('https://example.com/ultimate.jpg');
  });
});

describe('checking out a Secret Santa box', () => {
  it('charges the box’s own price plus delivery, and nothing the browser sent', async () => {
    const result = await service().startWebCheckout(
      BUSINESS_ID,
      // A price in the request is not a field the checkout reads.
      { ...checkoutInput({ packageId: ULTIMATE.packageId }), priceKes: 1, totalKes: 1 } as never,
    );

    expect(result.pricing).toMatchObject({ unitPriceKes: 5000, deliveryFeeKes: 300, totalKes: 5300 });
    expect(initiateStkPushMock).toHaveBeenCalledWith(expect.objectContaining({ amountKes: 5300 }));
  });

  it('takes no automatic referral discount off the campaign price', async () => {
    await referralLinkRepository.create(
      {
        businessId: BUSINESS_ID,
        ownerId: 'creator-1',
        code: 'SAVE500',
        discountKes: 500,
        commissionKes: 300,
        isActive: true,
        clickCount: 0,
        conversionCount: 0,
      },
      'test',
    );
    const result = await service().startWebCheckout(BUSINESS_ID, checkoutInput({ referralCode: 'SAVE500' }));
    expect(result.pricing).toMatchObject({ unitPriceKes: 3500, discountKes: 0, totalKes: 3800 });
  });

  it('holds a place while M-Pesa is pending, and shows nothing as claimed yet', async () => {
    await service().startWebCheckout(BUSINESS_ID, checkoutInput());

    const ledger = await seasonalCampaignRepository.getLedger(SECRET_SANTA_CAMPAIGN_ID);
    expect(Object.keys(ledger.holds)).toEqual(['254712345678']);
    expect(await secretSantaService.getStatus()).toMatchObject({ claimed: 0, remaining: 50, state: 'open' });
  });

  it('is one box per order, with no discount code and no pay-on-delivery', async () => {
    await expect(service().startWebCheckout(BUSINESS_ID, checkoutInput({ quantity: 2 }))).rejects.toBeInstanceOf(
      WebCheckoutValidationError,
    );
    await expect(
      service().startWebCheckout(BUSINESS_ID, checkoutInput({ discountCode: 'XMAS' })),
    ).rejects.toThrow("Discount codes can't be used");
    expect(initiateStkPushMock).not.toHaveBeenCalled();
  });

  it('keeps the gift note, up to 200 characters, and refuses a longer one', async () => {
    await expect(
      service().startWebCheckout(
        BUSINESS_ID,
        checkoutInput({ gift: { recipientName: 'Baba', recipientPhone: '0722000111', message: 'x'.repeat(201) } }),
      ),
    ).rejects.toThrow('200 characters');

    const note = 'y'.repeat(200);
    const result = await service().startWebCheckout(
      BUSINESS_ID,
      checkoutInput({ gift: { recipientName: 'Baba', recipientPhone: '0722000111', message: note } }),
    );
    const payment = await paymentFor(result.checkoutSessionId);
    await service().handlePaymentResult({
      status: 'succeeded',
      ...payment,
      amountKes: result.pricing.totalKes,
      mpesaReceiptNumber: 'SANTA00001',
    });
    const orders = await adminFirestore.collection('orders').where('businessId', '==', BUSINESS_ID).get();
    expect(orders.docs[0].data().gift).toEqual({ recipientName: 'Baba', recipientPhone: '254722000111', message: note });
  });

  it('needs one of the two delivery days, and puts the chosen day on the order and its shipment', async () => {
    await expect(service().startWebCheckout(BUSINESS_ID, checkoutInput({ deliveryDate: undefined }))).rejects.toThrow(
      'Choose a delivery day: Monday 21 December or Tuesday 22 December.',
    );
    // Christmas Eve is not one of the days on offer, whatever the browser sends.
    await expect(
      service().startWebCheckout(BUSINESS_ID, checkoutInput({ deliveryDate: '2026-12-24' })),
    ).rejects.toBeInstanceOf(WebCheckoutValidationError);
    expect(initiateStkPushMock).not.toHaveBeenCalled();

    const result = await service().startWebCheckout(BUSINESS_ID, checkoutInput({ deliveryDate: '2026-12-21' }));
    await service().handlePaymentResult({
      status: 'succeeded',
      ...(await paymentFor(result.checkoutSessionId)),
      amountKes: result.pricing.totalKes,
      mpesaReceiptNumber: 'SANTA00009',
    });

    const orders = await adminFirestore.collection('orders').where('businessId', '==', BUSINESS_ID).get();
    const delivery = orders.docs[0].data().delivery;
    expect(delivery.scheduledDate).toBe('2026-12-21');
    // What the team booking the courier sees, in the new-order alert and the deliveries queue.
    expect(formatDeliveryLabel(delivery)).toContain('deliver on Monday 21 December');
    const shipments = await adminFirestore.collection('shipments').where('orderId', '==', orders.docs[0].id).get();
    expect(shipments.docs[0].data().scheduledDate).toBe('2026-12-21');
  });

  it('still takes 21 December up to midnight before it, then only 22 December', async () => {
    vi.setSystemTime(new Date('2026-12-20T23:59:00+03:00'));
    const lastMinute = await service().startWebCheckout(BUSINESS_ID, checkoutInput({ deliveryDate: '2026-12-21' }));
    expect(lastMinute.checkoutSessionId).toBeTruthy();

    // An order placed on the morning of the 21st can no longer arrive the same day.
    vi.setSystemTime(new Date('2026-12-21T09:00:00+03:00'));
    initiateStkPushMock.mockClear();
    await expect(
      service().startWebCheckout(BUSINESS_ID, checkoutInput({ phone: '0711000222', deliveryDate: '2026-12-21' })),
    ).rejects.toThrow('Monday 21 December is no longer available for new orders. Choose Tuesday 22 December.');
    await expect(
      service().startWebCheckout(BUSINESS_ID, checkoutInput({ phone: '0711000222', deliveryDate: undefined })),
    ).rejects.toThrow('Choose a delivery day: Tuesday 22 December.');
    expect(initiateStkPushMock).not.toHaveBeenCalled();

    const morning = await service().startWebCheckout(
      BUSINESS_ID,
      checkoutInput({ phone: '0711000222', deliveryDate: '2026-12-22' }),
    );
    expect(morning.checkoutSessionId).toBeTruthy();
  });
});

describe('the 50-order allocation', () => {
  it('counts one paid order as exactly one claimed place, once, however often success is reported', async () => {
    const result = await service().startWebCheckout(BUSINESS_ID, checkoutInput());
    const succeeded = {
      status: 'succeeded' as const,
      ...(await paymentFor(result.checkoutSessionId)),
      amountKes: result.pricing.totalKes,
      mpesaReceiptNumber: 'SANTA00002',
    };

    await service().handlePaymentResult(succeeded);
    // A late callback, or the recovery sweep, believing the same thing again.
    await service().handlePaymentResult({ ...succeeded, mpesaReceiptNumber: 'SANTA00003' });

    const status = await secretSantaService.getStatus();
    expect(status).toMatchObject({ claimed: 1, remaining: 49, state: 'open' });
    const ledger = await seasonalCampaignRepository.getLedger(SECRET_SANTA_CAMPAIGN_ID);
    expect(ledger.holds).toEqual({});
    const orders = await adminFirestore.collection('orders').where('businessId', '==', BUSINESS_ID).get();
    expect(orders.size).toBe(1);
  });

  it('claims nothing for a failed or cancelled payment, and gives the place back', async () => {
    const result = await service().startWebCheckout(BUSINESS_ID, checkoutInput());
    await service().handlePaymentResult({
      status: 'failed',
      ...(await paymentFor(result.checkoutSessionId)),
      reason: 'Request cancelled by user',
    } as never);

    const ledger = await seasonalCampaignRepository.getLedger(SECRET_SANTA_CAMPAIGN_ID);
    expect(ledger.paidCount).toBe(0);
    expect(ledger.holds).toEqual({});
    expect((await secretSantaService.getStatus()).claimed).toBe(0);
  });

  it('never lets simultaneous checkouts take more places than are left', async () => {
    await seedPaidLedger(SECRET_SANTA_ALLOCATION - 2);

    const attempts = await Promise.allSettled(
      Array.from({ length: 6 }, (_, i) =>
        service().startWebCheckout(BUSINESS_ID, checkoutInput({ phone: phone(i + 1) })),
      ),
    );

    const started = attempts.filter((attempt) => attempt.status === 'fulfilled');
    const refused = attempts.filter((attempt) => attempt.status === 'rejected');
    expect(started).toHaveLength(2);
    expect(initiateStkPushMock).toHaveBeenCalledTimes(2);
    for (const attempt of refused) {
      expect((attempt as PromiseRejectedResult).reason).toBeInstanceOf(WebCheckoutConflictError);
    }
  });

  it('never holds more places than are left when twice as many people try at once', async () => {
    await seedPaidLedger(SECRET_SANTA_ALLOCATION - 10);

    const results = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        seasonalCampaignRepository.acquireHold(SECRET_SANTA_CAMPAIGN_ID, `25470000${i}`, SECRET_SANTA_LIMITS),
      ),
    );
    const held = results.filter((result) => result.held).length;
    expect(held).toBeLessThanOrEqual(10);
    // Anyone turned away was told to try again, never shown an error.
    for (const result of results.filter((candidate) => !candidate.held)) {
      expect(['busy', 'contended']).toContain((result as { reason: string }).reason);
    }
    expect(Object.keys((await seasonalCampaignRepository.getLedger(SECRET_SANTA_CAMPAIGN_ID)).holds)).toHaveLength(held);

    // Anyone turned away only by the crowd gets a place on retry: up to the last one, and not one more.
    for (let i = 0; i < 20; i += 1) {
      await seasonalCampaignRepository.acquireHold(SECRET_SANTA_CAMPAIGN_ID, `25470000${i}`, SECRET_SANTA_LIMITS);
    }
    expect(Object.keys((await seasonalCampaignRepository.getLedger(SECRET_SANTA_CAMPAIGN_ID)).holds)).toHaveLength(10);
  }, 120_000);

  it('lets a phone retry without taking a second place, and frees places nobody paid for', async () => {
    const now = Date.now();
    await seasonalCampaignRepository.acquireHold(SECRET_SANTA_CAMPAIGN_ID, 'a', SECRET_SANTA_LIMITS, now);
    await seasonalCampaignRepository.acquireHold(SECRET_SANTA_CAMPAIGN_ID, 'a', SECRET_SANTA_LIMITS, now + 1000);
    expect(Object.keys((await seasonalCampaignRepository.getLedger(SECRET_SANTA_CAMPAIGN_ID)).holds)).toEqual(['a']);

    await seedPaidLedger(SECRET_SANTA_ALLOCATION - 1);
    await seasonalCampaignRepository.acquireHold(SECRET_SANTA_CAMPAIGN_ID, 'b', SECRET_SANTA_LIMITS, now);
    const blocked = await seasonalCampaignRepository.acquireHold(SECRET_SANTA_CAMPAIGN_ID, 'c', SECRET_SANTA_LIMITS, now);
    expect(blocked).toMatchObject({ held: false, reason: 'busy' });

    // b never answered its prompt: once the hold lapses the place is free again.
    const later = await seasonalCampaignRepository.acquireHold(
      SECRET_SANTA_CAMPAIGN_ID,
      'c',
      SECRET_SANTA_LIMITS,
      now + SECRET_SANTA_HOLD_MS + 1,
    );
    expect(later.held).toBe(true);
  });

  it('closes the moment the 50th order is paid', async () => {
    await seedPaidLedger(SECRET_SANTA_ALLOCATION);

    await expect(service().startWebCheckout(BUSINESS_ID, checkoutInput())).rejects.toThrow(
      'All 50 Christmas orders have been claimed',
    );
    expect(await secretSantaService.getStatus()).toMatchObject({ claimed: 50, remaining: 0, state: 'sold_out' });
    expect(initiateStkPushMock).not.toHaveBeenCalled();
  });

  it('takes no order after 2:00 PM on 21 December', async () => {
    vi.setSystemTime(new Date(SECRET_SANTA_DEADLINE_MS));

    await expect(service().startWebCheckout(BUSINESS_ID, checkoutInput())).rejects.toThrow();
    expect(initiateStkPushMock).not.toHaveBeenCalled();
    expect((await secretSantaService.getStatus()).state).toBe('closed');
  });
});

describe('boxes sold outside the website', () => {
  it('come off the places left, as a total that saving twice never doubles', async () => {
    await secretSantaService.setSoldElsewhere(13, 'staff-1');
    await secretSantaService.setSoldElsewhere(13, 'staff-1');

    expect(await secretSantaService.getStatus()).toMatchObject({ claimed: 13, remaining: 37, state: 'open' });
    expect(await secretSantaService.getSalesSummary()).toMatchObject({
      paidOnWebsite: 0,
      soldElsewhere: 13,
      claimed: 13,
      remaining: 37,
      soldElsewhereUpdatedBy: 'staff-1',
    });

    // A mistake is fixed by typing the right total.
    await secretSantaService.setSoldElsewhere(4, 'staff-1');
    expect((await secretSantaService.getStatus()).remaining).toBe(46);
  });

  it('are kept when a checkout holds a place and when a website order is paid', async () => {
    await secretSantaService.setSoldElsewhere(5, 'staff-1');
    const result = await service().startWebCheckout(BUSINESS_ID, checkoutInput());
    expect((await seasonalCampaignRepository.getLedger(SECRET_SANTA_CAMPAIGN_ID)).soldElsewhere).toBe(5);

    await service().handlePaymentResult({
      status: 'succeeded' as const,
      ...(await paymentFor(result.checkoutSessionId)),
      amountKes: result.pricing.totalKes,
      mpesaReceiptNumber: 'SANTA00010',
    });

    expect(await secretSantaService.getStatus()).toMatchObject({ claimed: 6, remaining: 44 });
    expect(await secretSantaService.getSalesSummary()).toMatchObject({ paidOnWebsite: 1, soldElsewhere: 5 });
  });

  it('close the campaign when they and website orders fill all 50', async () => {
    await seedPaidLedger(SECRET_SANTA_ALLOCATION - 3);
    await secretSantaService.setSoldElsewhere(3, 'staff-1');

    expect(await secretSantaService.getStatus()).toMatchObject({ claimed: 50, remaining: 0, state: 'sold_out' });
    await expect(service().startWebCheckout(BUSINESS_ID, checkoutInput())).rejects.toThrow(
      'All 50 Christmas orders have been claimed',
    );
    expect(initiateStkPushMock).not.toHaveBeenCalled();
  });

  it('cannot take a place a website customer has paid for, and must be a whole number', async () => {
    await seedPaidLedger(SECRET_SANTA_ALLOCATION - 2);

    expect(await secretSantaService.setSoldElsewhere(3, 'staff-1')).toEqual({ saved: false, max: 2 });
    expect((await secretSantaService.getStatus()).claimed).toBe(SECRET_SANTA_ALLOCATION - 2);
    await expect(secretSantaService.setSoldElsewhere(-1, 'staff-1')).rejects.toThrow(RangeError);
    await expect(secretSantaService.setSoldElsewhere(1.5, 'staff-1')).rejects.toThrow(RangeError);
  });

  it('leave room only for checkouts that fit, so the last places cannot be held twice', async () => {
    await seedPaidLedger(SECRET_SANTA_ALLOCATION - 3);
    await secretSantaService.setSoldElsewhere(2, 'staff-1');

    const first = await seasonalCampaignRepository.acquireHold(SECRET_SANTA_CAMPAIGN_ID, 'x', SECRET_SANTA_LIMITS);
    const second = await seasonalCampaignRepository.acquireHold(SECRET_SANTA_CAMPAIGN_ID, 'y', SECRET_SANTA_LIMITS);
    expect(first.held).toBe(true);
    expect(second).toMatchObject({ held: false, reason: 'busy' });
  });
});
