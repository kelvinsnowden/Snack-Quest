import { afterEach, describe, expect, it, vi } from 'vitest';
import { Firestore } from 'firebase-admin/firestore';
import { GET } from '@/app/api/campaigns/secret-santa/route';
import { SECRET_SANTA_DEADLINE_MS } from '@/lib/campaigns/secretSanta';

/**
 * `GET /api/campaigns/secret-santa` (§ Christmas pre-order campaign):
 * the fixed "23 out of 50 available", with no Firestore read behind it.
 */

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('GET /api/campaigns/secret-santa', () => {
  it('answers 23 out of 50 available without reading Firestore, and lets the edge cache it', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-17T12:00:00+03:00'));
    // On the class, because `adminFirestore` is a lazy proxy over the real instance.
    const collection = vi.spyOn(Firestore.prototype, 'collection');
    const getAll = vi.spyOn(Firestore.prototype, 'getAll');

    const response = await GET();
    const body = await response.json();

    expect(body).toMatchObject({ available: 23, total: 50, state: 'open' });
    // The fields tabs opened before this change still poll for, with the same figures.
    expect(body).toMatchObject({ allocation: 50, remaining: 23, claimed: 27 });
    expect(collection).not.toHaveBeenCalled();
    expect(getAll).not.toHaveBeenCalled();
    expect(response.headers.get('Cache-Control')).toContain('s-maxage=');
  });

  it('says closed from 2:00 PM on 21 December, and never sold out', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(SECRET_SANTA_DEADLINE_MS - 1));
    expect((await (await GET()).json()).state).toBe('open');

    vi.setSystemTime(new Date(SECRET_SANTA_DEADLINE_MS));
    expect(await (await GET()).json()).toMatchObject({ state: 'closed', available: 23, total: 50 });
  });
});
