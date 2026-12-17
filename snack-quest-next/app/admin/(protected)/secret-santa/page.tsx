import type { Metadata } from 'next';
import Link from 'next/link';
import { requireStaffSession } from '@/lib/auth/session';
import { getCurrentBusinessId } from '@/lib/business/currentBusinessId';
import { SECRET_SANTA_PATH } from '@/lib/campaigns/secretSanta';
import { secretSantaService } from '@/services/secretSantaService';
import { SecretSantaSales } from '@/components/admin/SecretSantaSales';

export const metadata: Metadata = { title: 'Secret Santa' };

/**
 * Secret Santa 2026 in Admin (§ Christmas pre-order campaign): where the
 * page's "left" count comes from, and the one number staff set by hand,
 * paid boxes sold outside the website.
 */
export default async function AdminSecretSantaPage() {
  const session = await requireStaffSession();

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div>
        <h1 className="text-foreground text-2xl font-bold tracking-tight md:text-3xl">Secret Santa 2026</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          The 50 Christmas boxes on{' '}
          <Link href={SECRET_SANTA_PATH} className="text-foreground underline underline-offset-2" target="_blank">
            the Secret Santa page
          </Link>
          . Website orders count themselves once paid. Boxes you sell anywhere else, add here.
        </p>
      </div>

      {session.businessId === getCurrentBusinessId() ? (
        <SecretSantaSales initialSummary={await secretSantaService.getSalesSummary()} />
      ) : (
        <p className="text-muted-foreground border-border rounded-lg border p-4 text-sm">
          Secret Santa runs for another business, so there is nothing to manage here.
        </p>
      )}
    </div>
  );
}
