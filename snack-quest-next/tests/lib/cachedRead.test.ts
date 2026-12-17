import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Timestamp } from 'firebase-admin/firestore';

/*
 * A stand-in for the Next.js data cache that really caches: entries are
 * kept as JSON, as the real one keeps them, keyed by the key parts plus
 * the arguments, and `revalidateTag` drops every entry under that tag.
 * It replaces the pass-through mock in tests/setup/nextCache.ts for this
 * file only.
 */
const dataCache = vi.hoisted(() => new Map<string, { json: string; tags: string[] }>());

vi.mock('next/cache', () => ({
  unstable_cache:
    <Args extends unknown[], Result>(
      load: (...args: Args) => Promise<Result>,
      keyParts: string[],
      options: { tags?: string[] },
    ) =>
    async (...args: Args): Promise<Result> => {
      const key = JSON.stringify([...keyParts, ...args]);
      const hit = dataCache.get(key);
      if (hit) return JSON.parse(hit.json) as Result;
      const result = await load(...args);
      dataCache.set(key, { json: JSON.stringify(result), tags: options.tags ?? [] });
      return result;
    },
  revalidateTag: vi.fn((tag: string) => {
    for (const [key, entry] of dataCache) {
      if (entry.tags.includes(tag)) dataCache.delete(key);
    }
  }),
}));

const { findRescueOfferMock } = vi.hoisted(() => ({ findRescueOfferMock: vi.fn() }));
vi.mock('@/repositories/packageRepository', () => ({
  packageRepository: { findRescueOffer: findRescueOfferMock },
}));

import { revalidateTag } from 'next/cache';
import { cachedRead, invalidateCachedReads } from '@/lib/cache/cachedRead';
import { decodeFromCache, encodeForCache } from '@/lib/cache/firestoreCacheCodec';
import { CACHE_TAGS } from '@/lib/cache/tags';
import { getRescueOffer } from '@/lib/marketing/cachedCatalog';

/**
 * Cached Firestore reads (§ Firestore read budget): a public page view
 * reads nothing while the cached copy is fresh, an admin save clears
 * exactly the data it changed, and a cached copy has the same types as a
 * fresh read.
 */

beforeEach(() => {
  dataCache.clear();
  vi.clearAllMocks();
});

describe('cachedRead', () => {
  it('reads Firestore once, then serves every later visitor from the cache', async () => {
    const load = vi.fn(async (businessId: string) => [{ id: 'faq-1', businessId }]);
    const getFaqs = cachedRead(load, ['test-faqs'], { tags: [CACHE_TAGS.faqs] });

    expect(await getFaqs('biz-1')).toEqual([{ id: 'faq-1', businessId: 'biz-1' }]);
    expect(await getFaqs('biz-1')).toEqual([{ id: 'faq-1', businessId: 'biz-1' }]);
    expect(await getFaqs('biz-1')).toEqual([{ id: 'faq-1', businessId: 'biz-1' }]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('keeps a separate copy for each set of arguments', async () => {
    const load = vi.fn(async (businessId: string, packageId: string) => ({ businessId, packageId }));
    const getPackage = cachedRead(load, ['test-package'], { tags: [CACHE_TAGS.packages] });

    expect(await getPackage('biz-1', 'box-a')).toEqual({ businessId: 'biz-1', packageId: 'box-a' });
    expect(await getPackage('biz-1', 'box-b')).toEqual({ businessId: 'biz-1', packageId: 'box-b' });
    expect(await getPackage('biz-1', 'box-a')).toEqual({ businessId: 'biz-1', packageId: 'box-a' });
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('reads again after an admin save clears its tag, and only that tag', async () => {
    let question = 'How do I pay?';
    const loadFaqs = vi.fn(async () => [{ question }]);
    const loadBoxes = vi.fn(async () => [{ name: 'Discovery' }]);
    const getFaqs = cachedRead(loadFaqs, ['test-faqs'], { tags: [CACHE_TAGS.faqs] });
    const getBoxes = cachedRead(loadBoxes, ['test-boxes'], { tags: [CACHE_TAGS.packages] });
    await getFaqs();
    await getBoxes();

    question = 'How do I pay with M-Pesa?';
    invalidateCachedReads(CACHE_TAGS.faqs);

    expect(revalidateTag).toHaveBeenCalledWith('faqs', { expire: 0 });
    expect(await getFaqs()).toEqual([{ question: 'How do I pay with M-Pesa?' }]);
    expect(loadFaqs).toHaveBeenCalledTimes(2);
    // An edit to the FAQs leaves the cached boxes alone.
    await getBoxes();
    expect(loadBoxes).toHaveBeenCalledTimes(1);
  });

  it('gives back real Firestore Timestamps from the cache, as a fresh read does', async () => {
    const createdAt = Timestamp.fromMillis(Date.parse('2026-12-01T09:30:00.123Z'));
    const load = vi.fn(async () => ({ id: 'box', data: { createdAt, history: [{ at: createdAt }], deletedAt: null } }));
    const getBox = cachedRead(load, ['test-box'], { tags: [CACHE_TAGS.packages] });

    const fresh = await getBox();
    const cached = await getBox();

    expect(load).toHaveBeenCalledTimes(1);
    for (const copy of [fresh, cached]) {
      expect(copy.data.createdAt).toBeInstanceOf(Timestamp);
      expect(copy.data.createdAt.toMillis()).toBe(createdAt.toMillis());
      expect(copy.data.history[0].at).toBeInstanceOf(Timestamp);
      expect(copy.data.deletedAt).toBeNull();
    }
  });
});

describe('firestoreCacheCodec', () => {
  it('round-trips Timestamps to the nanosecond and leaves everything else as it was', () => {
    const value = {
      at: new Timestamp(1_766_000_000, 123_456_789),
      list: [1, 'two', null, { nested: new Timestamp(5, 6) }],
      flag: true,
      // Shaped a little like an encoded Timestamp, but not one.
      lookalike: { __firestoreTimestamp: 'not a pair' },
    };

    const decoded = decodeFromCache<typeof value>(JSON.parse(JSON.stringify(encodeForCache(value))));

    expect(decoded.at).toBeInstanceOf(Timestamp);
    expect(decoded.at.isEqual(value.at)).toBe(true);
    expect((decoded.list[3] as { nested: Timestamp }).nested.isEqual(new Timestamp(5, 6))).toBe(true);
    expect(decoded.list.slice(0, 3)).toEqual([1, 'two', null]);
    expect(decoded.flag).toBe(true);
    expect(decoded.lookalike).toEqual({ __firestoreTimestamp: 'not a pair' });
  });
});

describe('getRescueOffer', () => {
  it('stops offering a cached offer the moment it expires, without waiting for the cache', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-12-17T10:00:00Z'));
      findRescueOfferMock.mockResolvedValue({
        id: 'rescue',
        data: { isActive: true, offerExpiresAt: Timestamp.fromMillis(Date.parse('2026-12-17T10:05:00Z')) },
      });

      expect(await getRescueOffer('biz-1')).toMatchObject({ id: 'rescue' });

      vi.setSystemTime(new Date('2026-12-17T10:06:00Z'));
      expect(await getRescueOffer('biz-1')).toBeNull();
      // Still the one cached read: the expiry was checked against the clock, not re-read.
      expect(findRescueOfferMock).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
