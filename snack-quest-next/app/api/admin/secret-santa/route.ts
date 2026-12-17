import { verifyStaffSessionFromRequest } from '@/lib/auth/session';
import type { StaffSession } from '@/services/staffAuthService';
import { hasPermission, forbiddenForPermission } from '@/lib/auth/permissions';
import { recordAuditLog } from '@/lib/audit/recordAuditLog';
import { getCurrentBusinessId } from '@/lib/business/currentBusinessId';
import { SECRET_SANTA_CAMPAIGN_ID } from '@/lib/campaigns/secretSanta';
import { secretSantaService } from '@/services/secretSantaService';

/**
 * The Secret Santa counts behind the landing page, and the number of
 * paid boxes sold outside the website (§ Christmas pre-order campaign).
 *
 * Only staff of the business the campaign sells for: the campaign has a
 * single allocation, so another tenant's staff must not move it.
 */
function otherBusiness(session: StaffSession): Response | null {
  return session.businessId === getCurrentBusinessId()
    ? null
    : Response.json({ error: 'Secret Santa belongs to another business.' }, { status: 403 });
}

export async function GET(request: Request): Promise<Response> {
  const session = await verifyStaffSessionFromRequest(request);
  if (!session) return Response.json({ error: 'unauthorized' }, { status: 401 });
  if (!hasPermission(session, 'marketing.campaigns.manage')) {
    return forbiddenForPermission('marketing.campaigns.manage');
  }
  const refused = otherBusiness(session);
  if (refused) return refused;
  return Response.json({ summary: await secretSantaService.getSalesSummary() });
}

/** Sets the total of paid boxes sold elsewhere. A total, not an increment: sending it twice changes nothing. */
export async function PATCH(request: Request): Promise<Response> {
  const session = await verifyStaffSessionFromRequest(request);
  if (!session) return Response.json({ error: 'unauthorized' }, { status: 401 });
  if (!hasPermission(session, 'marketing.campaigns.manage')) {
    return forbiddenForPermission('marketing.campaigns.manage');
  }
  const refused = otherBusiness(session);
  if (refused) return refused;

  let body: { soldElsewhere?: unknown };
  try {
    body = (await request.json()) as { soldElsewhere?: unknown };
  } catch {
    return Response.json({ error: 'invalid JSON body' }, { status: 400 });
  }
  const count = body.soldElsewhere;
  if (typeof count !== 'number' || !Number.isInteger(count) || count < 0) {
    return Response.json({ error: 'Enter a whole number, 0 or more.' }, { status: 400 });
  }

  const before = await secretSantaService.getSalesSummary();
  const result = await secretSantaService.setSoldElsewhere(count, session.uid);
  if (!result.saved) {
    return Response.json(
      {
        error:
          result.max === 0
            ? 'Every place is already paid for on the website, so there is no room to record more.'
            : `That is more than the places left. Website customers have paid for ${before.paidOnWebsite}, so at most ${result.max} can have sold elsewhere.`,
        max: result.max,
      },
      { status: 409 },
    );
  }

  await recordAuditLog(request, {
    businessId: session.businessId,
    actorId: session.uid,
    action: 'secretSanta.soldElsewhere.set',
    entityType: 'seasonalCampaign',
    entityId: SECRET_SANTA_CAMPAIGN_ID,
    before: { soldElsewhere: before.soldElsewhere },
    after: { soldElsewhere: count },
  });

  return Response.json({ summary: result.summary });
}
