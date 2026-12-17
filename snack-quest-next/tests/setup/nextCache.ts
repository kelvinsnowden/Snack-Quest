import { vi } from 'vitest';

/*
 * `unstable_cache` and `revalidateTag` only work inside a Next.js
 * request, where Next.js provides its data cache. Under vitest there is
 * no request, and both throw an invariant error.
 *
 * Here `unstable_cache` calls straight through, so every test reads
 * Firestore exactly as it did before reads were cached (a test that
 * writes and then reads sees its own write). The result still goes
 * through JSON, as the real data cache stores it, so a value that
 * would not survive the cache fails here too.
 *
 * `revalidateTag` is a spy, so tests can check which cache tags an
 * admin action clears. `tests/lib/cachedRead.test.ts` replaces this
 * mock with one that really caches, to test caching itself.
 */
vi.mock('next/cache', async (importOriginal) => {
  const actual = await importOriginal<typeof import('next/cache')>();
  return {
    ...actual,
    unstable_cache:
      <Args extends unknown[], Result>(load: (...args: Args) => Promise<Result>) =>
      async (...args: Args): Promise<Result> => {
        const result = await load(...args);
        return result === undefined ? result : (JSON.parse(JSON.stringify(result)) as Result);
      },
    revalidateTag: vi.fn(),
    revalidatePath: vi.fn(),
    updateTag: vi.fn(),
  };
});
