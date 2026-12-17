import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminFirestore } from '@/lib/firebase/admin';

const { initiateStkPushMock } = vi.hoisted(() => ({ initiateStkPushMock: vi.fn() }));

vi.mock('@/lib/integrations/daraja/darajaGateway', () => ({
  darajaGateway: { initiateStkPush: initiateStkPushMock, queryStkStatus: vi.fn() },
}));

import { ConversationService, WebCheckoutConflictError } from '@/services/conversationService';
import { featureFlagService } from '@/services/featureFlagService';
import { secretSantaService } from '@/services/secretSantaService';
import { PREORDERS_ONLY_FLAG, RegularOrdersPausedError, regularOrdersPaused } from '@/services/regularOrders';
import { packageRepository } from '@/repositories/packageRepository';
import { pickupStationRepository } from '@/repositories/pickupStationRepository';
import { getCurrentBusinessId } from '@/lib/business/currentBusinessId';
import { SECRET_SANTA_BOXES, SECRET_SANTA_DEADLINE_MS } from '@/lib/campaigns/secretSanta';
import { FakeWhatsAppGateway } from '../helpers/fakeWhatsAppGateway';

/**
 * Secret Santa pre-orders only (§ Christmas pre-order campaign): while
 * the switch is on, no regular box is sold on any customer channel, and
 * every customer who asks for one is pointed at the Secret Santa page.
 * Secret Santa boxes and orders staff place in Admin carry on.
 */

const BUSINESS_ID = getCurrentBusinessId();
const CAMPAIGN_RUNNING = new Date('2026-12-15T10:00:00+03:00');
const STAFF = { staffUid: 'staff-1', staffName: 'Kelvin' };

let regularBoxId: string;
let stationId: string;
let gateway: FakeWhatsAppGateway;

function service() {
  gateway = new FakeWhatsAppGateway();
  return new ConversationService(gateway, gateway);
}

function webOrder(overrides: Record<string, unknown> = {}) {
  return {
    packageId: regularBoxId,
    quantity: 1,
    customerName: 'Wanjiru Kamau',
    phone: '0712345678',
    county: 'Nairobi',
    deliveryMethod: 'pickup' as const,
    pickupStationId: stationId,
    ...overrides,
  };
}

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
});

afterAll(() => {
  vi.useRealTimers();
});

beforeEach(async () => {
  vi.clearAllMocks();
  vi.setSystemTime(CAMPAIGN_RUNNING);
  initiateStkPushMock.mockResolvedValue({ checkoutRequestId: 'ws_CO_1', merchantRequestId: 'm_1' });
  for (const collection of [
    'conversations',
    'conversationCheckoutSnapshots',
    'packages',
    'pickupStations',
    'paymentIntents',
    'seasonalCampaigns',
    'domainEvents',
  ]) {
    await adminFirestore.recursiveDelete(adminFirestore.collection(collection));
  }
  await adminFirestore.recursiveDelete(
    adminFirestore.collection('businesses').doc(BUSINESS_ID).collection('featureFlags'),
  );
  regularBoxId = await packageRepository.create(
    { businessId: BUSINESS_ID, name: 'Starter Box', description: 'd', priceKes: 2600, isActive: true, imageUrl: null },
    'test',
  );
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

describe('Secret Santa pre-orders only', () => {
  it('is on until someone switches it off, and only for the business Secret Santa sells for', async () => {
    expect(await regularOrdersPaused(BUSINESS_ID)).toBe(true);
    expect(await regularOrdersPaused('some-other-business')).toBe(false);

    await featureFlagService.setEnabled(BUSINESS_ID, PREORDERS_ONLY_FLAG, false, 'test');
    expect(await regularOrdersPaused(BUSINESS_ID)).toBe(false);
  });

  it('refuses a regular box at the website checkout with the pre-order link, and sends no M-Pesa prompt', async () => {
    const attempt = service().startWebCheckout(BUSINESS_ID, webOrder());
    await expect(attempt).rejects.toBeInstanceOf(WebCheckoutConflictError);
    await expect(service().startWebCheckout(BUSINESS_ID, webOrder())).rejects.toThrow(
      /only taking Secret Santa pre-orders.*\/secret-santa/,
    );
    expect(initiateStkPushMock).not.toHaveBeenCalled();
  });

  it('still sells Secret Santa boxes, and still takes orders staff place in Admin', async () => {
    await expect(
      service().startWebCheckout(
        BUSINESS_ID,
        webOrder({
          packageId: SECRET_SANTA_BOXES[0].packageId,
          gift: { recipientName: 'Auntie Njeri', recipientPhone: '0722000111', message: null },
          deliveryDate: '2026-12-22',
        }),
      ),
    ).resolves.toMatchObject({ checkoutSessionId: expect.any(String) });

    await expect(
      service().startWebCheckout(BUSINESS_ID, webOrder({ phone: '0712000999', initiatedBy: STAFF })),
    ).resolves.toMatchObject({ checkoutSessionId: expect.any(String) });
  });

  it('answers every WhatsApp message with the pre-order link instead of the box menu', async () => {
    const whatsapp = service();
    const first = await whatsapp.start(BUSINESS_ID, '254712345678', { text: 'Hi, I want to order' });
    expect(first.botReply).toMatch(/only taking Secret Santa pre-orders.*\/secret-santa/);
    const second = await whatsapp.start(BUSINESS_ID, '254712345678', { text: '1' });
    expect(second.botReply).toBe(first.botReply);
    expect(gateway.sent.map((message) => message.text)).toEqual([first.botReply, second.botReply]);
  });

  it('answers a WhatsApp catalogue order the same way, and refuses one through WhatChimp', async () => {
    const product = { id: regularBoxId, name: 'Starter Box', priceKes: 2600 };
    const result = await service().startFromCatalogSelection(BUSINESS_ID, '254712345678', product);
    expect(result.botReply).toMatch(/only taking Secret Santa pre-orders/);

    await expect(service().bridgeSelectProduct(BUSINESS_ID, '254712345679', product)).rejects.toBeInstanceOf(
      RegularOrdersPausedError,
    );
  });

  it('says only that orders are paused once Secret Santa has closed', async () => {
    vi.setSystemTime(new Date(SECRET_SANTA_DEADLINE_MS));
    const reply = await service().start(BUSINESS_ID, '254712345678', { text: 'Hi' });
    expect(reply.botReply).toBe('We’re not taking new orders right now. Thank you for your patience.');
  });

  it('takes regular orders again once switched off', async () => {
    await featureFlagService.setEnabled(BUSINESS_ID, PREORDERS_ONLY_FLAG, false, 'test');

    await expect(service().startWebCheckout(BUSINESS_ID, webOrder())).resolves.toMatchObject({
      checkoutSessionId: expect.any(String),
    });
    const welcome = await service().start(BUSINESS_ID, '254712000111', { text: 'Hi' });
    expect(welcome.botReply).not.toMatch(/Secret Santa/);
  });
});
