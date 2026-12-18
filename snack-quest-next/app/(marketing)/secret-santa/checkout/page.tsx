import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { getCurrentBusinessId } from '@/lib/business/currentBusinessId';
import { secretSantaBoxByKey } from '@/lib/campaigns/secretSanta';
import { secretSantaService } from '@/services/secretSantaService';
import { getSecretSantaBoxes } from '@/lib/marketing/cachedCatalog';
import { SecretSantaStatusProvider } from '@/components/marketing/secret-santa/SecretSantaStatusProvider';
import { SecretSantaCheckout } from '@/components/marketing/secret-santa/SecretSantaCheckout';
import { StringLights } from '@/components/marketing/secret-santa/decor';

export const metadata: Metadata = {
  title: 'Secret Santa pre-order',
  description: 'Pre-order a Snack Quest Secret Santa box: choose the box, add your note and pay with M-Pesa.',
  // A step in a purchase, not a page to land on from search.
  robots: { index: false, follow: true },
};

/** The Secret Santa checkout (§ Christmas pre-order campaign). `?box=discovery|ultimate` preselects a box. */
export default async function SecretSantaCheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ box?: string | string[] }>;
}) {
  const { box } = await searchParams;
  const requested = secretSantaBoxByKey(typeof box === 'string' ? box : '');
  const businessId = getCurrentBusinessId();
  const boxes = await getSecretSantaBoxes(businessId);
  const status = secretSantaService.getStatus();
  const options = boxes.map((entry) => ({
    key: entry.definition.key,
    packageId: entry.definition.packageId,
    name: entry.name,
    headline: entry.definition.headline,
    priceKes: entry.priceKes,
    imageUrl: entry.imageUrl,
    isActive: entry.isActive,
    featured: entry.definition.featured,
  }));
  const initialBox = requested && options.find((option) => option.key === requested.key)?.isActive ? requested.key : null;

  return (
    <SecretSantaStatusProvider initial={status}>
      <div className="min-h-full bg-santa-cream">
        <div className="relative bg-santa-night">
          <StringLights compact />
          <div className="mx-auto max-w-4xl px-4 pb-6 sm:px-6">
            <Link
              href="/secret-santa"
              className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-santa-cream/85 hover:text-santa-cream"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              Snack Quest Secret Santa 2026
            </Link>
          </div>
        </div>
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
          <SecretSantaCheckout boxes={options} initialBox={initialBox} />
        </div>
      </div>
    </SecretSantaStatusProvider>
  );
}
