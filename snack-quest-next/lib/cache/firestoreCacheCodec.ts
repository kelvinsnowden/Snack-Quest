import { Timestamp } from 'firebase-admin/firestore';

/**
 * Lets Firestore documents through the Next.js data cache unchanged
 * (§ Firestore read budget).
 *
 * The data cache stores JSON. A Firestore `Timestamp` survives that as a
 * bare `{ _seconds, _nanoseconds }` object with no `toMillis()`, so code
 * that reads a cached package's `offerExpiresAt` the way it reads a
 * fresh one would break only once the copy came from the cache. These
 * two functions turn each Timestamp into a tagged pair on the way in and
 * back into a real Timestamp on the way out, so a cached read returns
 * exactly the types an uncached one does.
 */

const TIMESTAMP_KEY = '__firestoreTimestamp';

type EncodedTimestamp = { [TIMESTAMP_KEY]: [seconds: number, nanoseconds: number] };

function isEncodedTimestamp(value: object): value is EncodedTimestamp {
  const pair = (value as Record<string, unknown>)[TIMESTAMP_KEY];
  return Array.isArray(pair) && pair.length === 2 && Object.keys(value).length === 1;
}

/** `value` with every Firestore Timestamp, however deep, replaced by a JSON-safe tagged pair. */
export function encodeForCache(value: unknown): unknown {
  if (value instanceof Timestamp) {
    return { [TIMESTAMP_KEY]: [value.seconds, value.nanoseconds] };
  }
  if (value instanceof Date) {
    // What the data cache's own JSON would make of it; spreading a Date's
    // (empty) own keys would make an empty object.
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.map(encodeForCache);
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, encodeForCache(entry)]));
  }
  return value;
}

/** The reverse of `encodeForCache`: tagged pairs back into Firestore Timestamps. */
export function decodeFromCache<T>(value: unknown): T {
  return decode(value) as T;
}

function decode(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(decode);
  }
  if (value !== null && typeof value === 'object') {
    if (isEncodedTimestamp(value)) {
      const [seconds, nanoseconds] = value[TIMESTAMP_KEY];
      return new Timestamp(seconds, nanoseconds);
    }
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, decode(entry)]));
  }
  return value;
}
