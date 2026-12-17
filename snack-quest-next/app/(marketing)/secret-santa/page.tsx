import type { Metadata } from 'next';
import { getCurrentBusinessId } from '@/lib/business/currentBusinessId';
import { buildPageMetadata } from '@/lib/seo/pageMetadata';
import { secretSantaService } from '@/services/secretSantaService';
import { SecretSantaStatusProvider } from '@/components/marketing/secret-santa/SecretSantaStatusProvider';
import { StickyPreorderBar } from '@/components/marketing/secret-santa/live';
import { BoxShowcase, CustomerWall, FinalCall, Hero } from '@/components/marketing/secret-santa/sections';

export const metadata: Metadata = buildPageMetadata({
  title: 'Secret Santa 2026: the gift they won’t see coming',
  description:
    'Surprise someone you love with a mystery box of exciting Asian snacks. Only 50 Christmas pre-orders, closing 21 December at 2 PM EAT.',
  path: '/secret-santa',
});

/**
 * Snack Quest Secret Santa 2026 (§ Christmas pre-order campaign).
 *
 * Rendered per request, like every marketing page, so the counter and the
 * open/closed state are right on first paint; the page then keeps them
 * live by polling `GET /api/campaigns/secret-santa`.
 */
export default async function SecretSantaPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  const businessId = getCurrentBusinessId();
  const [{ from }, boxes, status] = await Promise.all([
    searchParams,
    secretSantaService.ensureBoxes(businessId),
    secretSantaService.getStatus(),
  ]);

  return (
    <SecretSantaStatusProvider initial={status}>
      <div className="bg-santa-cream text-santa-charcoal">
        {/*
          Sent here from a regular buy button or the regular checkout
          (Secret Santa pre-orders only): say why before anything else,
          so the shopper is not left wondering where their box went.
        */}
        {from === 'order' ? (
          <p role="status" className="bg-santa-lime px-4 py-2.5 text-center text-sm font-semibold text-santa-charcoal">
            {status.state === 'open'
              ? 'Regular orders are paused right now. We’re only taking Secret Santa pre-orders 🎄'
              : 'Regular orders are paused right now.'}
          </p>
        ) : null}
        <Hero prices={boxes.filter((box) => box.isActive).map((box) => box.priceKes)} />
        <CustomerWall />
        <BoxShowcase boxes={boxes} />
        <FinalCall />
        <StickyPreorderBar />
      </div>
    </SecretSantaStatusProvider>
  );
}
