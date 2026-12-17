import { verifyStaffSessionFromRequest } from '@/lib/auth/session';
import {
  businessSettingsService,
  BusinessNotFoundError,
  BusinessSettingsValidationError,
  type BusinessSettingsPatch,
} from '@/services/businessSettingsService';
import { recordAuditLog } from '@/lib/audit/recordAuditLog';
import { hasPermission, forbiddenForPermission } from '@/lib/auth/permissions';
import { invalidateCachedReads } from '@/lib/cache/cachedRead';
import { CACHE_TAGS } from '@/lib/cache/tags';

/** Reads this tenant's own Business config (§ Admin: Settings). */
export async function GET(request: Request): Promise<Response> {
  const session = await verifyStaffSessionFromRequest(request);
  if (!session) {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }
  if (!hasPermission(session, 'settings.view')) {
    return forbiddenForPermission('settings.view');
  }

  try {
    const business = await businessSettingsService.getSettings(
      session.businessId,
    );
    return Response.json({ business });
  } catch (error) {
    if (error instanceof BusinessNotFoundError) {
      return Response.json({ error: error.message }, { status: 404 });
    }
    throw error;
  }
}

const EDITABLE_FIELDS = [
  'name',
  'currency',
  'whatsappPhoneNumberId',
  'countyCoverage',
  'adminWhatsappPhone',
  /*
   * Both of these were missing, and the settings form has been
   * rendering a field for the first of them the whole time: an admin
   * typed an SMS alert number, pressed save, and `pickPatch` dropped
   * it on the floor. The field looked configured and no number was
   * ever stored, which is why the order alert it describes never
   * arrived.
   */
  'adminOrderSmsPhone',
  'orderAlertRecipients',
  'whatsappCustomerNumber',
  'status',
  'loyaltyConfig',
  'homepageContent',
] as const;

function pickPatch(body: Record<string, unknown>): BusinessSettingsPatch {
  const patch: BusinessSettingsPatch = {};
  for (const field of EDITABLE_FIELDS) {
    if (field in body) {
      (patch as Record<string, unknown>)[field] = body[field];
    }
  }
  return patch;
}

/** Edits this tenant's own Business config, writing a before/after audit log entry (§ Admin: Settings, § Admin: Audit Logs). */
export async function PATCH(request: Request): Promise<Response> {
  const session = await verifyStaffSessionFromRequest(request);
  if (!session) {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }
  if (!hasPermission(session, 'settings.manage')) {
    return forbiddenForPermission('settings.manage');
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'invalid JSON body' }, { status: 400 });
  }

  const patch = pickPatch((body ?? {}) as Record<string, unknown>);
  if (Object.keys(patch).length === 0) {
    return Response.json(
      { error: 'No editable fields provided.' },
      { status: 400 },
    );
  }

  try {
    const { before, after } = await businessSettingsService.updateSettings(
      session.businessId,
      patch,
      session.uid,
    );
    await recordAuditLog(request, {
      businessId: session.businessId,
      actorId: session.uid,
      action: 'business_settings.update',
      entityType: 'business',
      entityId: session.businessId,
      before: before as unknown as Record<string, unknown>,
      after: after as unknown as Record<string, unknown>,
    });
    invalidateCachedReads(CACHE_TAGS.business);
    return Response.json({ business: after });
  } catch (error) {
    if (error instanceof BusinessNotFoundError) {
      return Response.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof BusinessSettingsValidationError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : 'Could not update settings',
      },
      { status: 400 },
    );
  }
}
