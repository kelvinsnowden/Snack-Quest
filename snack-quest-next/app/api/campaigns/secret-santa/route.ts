import { secretSantaService } from '@/services/secretSantaService';

/**
 * `GET /api/campaigns/secret-santa` (§ Christmas pre-order campaign): how
 * many of the 50 Secret Santa places are paid for, how many remain, and
 * whether the campaign still takes orders. What the landing page polls so
 * its counter moves when someone else's payment lands.
 *
 * Public by design. It carries counts only, no names, phones or orders,
 * and "claimed" is paid boxes and nothing else (paid on the website, or
 * sold and paid for elsewhere and recorded in Admin): a checkout still
 * waiting on M-Pesa holds a place but is never shown as claimed.
 *
 * Cached at the edge for a few seconds so a busy page is a handful of
 * database reads a minute, not one per visitor per poll.
 */
export async function GET(): Promise<Response> {
  const status = await secretSantaService.getStatus();
  return Response.json(status, {
    headers: { 'Cache-Control': 'public, max-age=0, s-maxage=5, stale-while-revalidate=25' },
  });
}
