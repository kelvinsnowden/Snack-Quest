import { secretSantaStatus } from '@/lib/campaigns/secretSanta';

/**
 * `GET /api/campaigns/secret-santa` (§ Christmas pre-order campaign): the
 * availability the Secret Santa page shows ("23 out of 50 available") and
 * whether the campaign still takes orders.
 *
 * Reads nothing. The figures are the fixed `SECRET_SANTA_AVAILABILITY`,
 * not a count of orders, and the state only turns at the deadline, so
 * the answer is the same for everyone and safe to cache at the edge.
 *
 * `allocation`, `claimed` and `remaining` repeat the same fixed figures
 * in the shape pages opened before this change still poll for, so a tab
 * left open across the deploy keeps showing "23 of 50" instead of a
 * blank. Nothing current reads them.
 */
// `async` though nothing is awaited: the security audit's route inventory
// (lib/audit/routeInventory.ts) finds handlers by `export async function`.
export async function GET(): Promise<Response> {
  const status = secretSantaStatus(Date.now());
  return Response.json(
    {
      ...status,
      allocation: status.total,
      remaining: status.available,
      claimed: status.total - status.available,
    },
    { headers: { 'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600' } },
  );
}
