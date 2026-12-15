import type { Metadata } from 'next';
import { getCurrentBusinessId } from '@/lib/business/currentBusinessId';
import { buildPageMetadata } from '@/lib/seo/pageMetadata';
import { secretSantaService } from '@/services/secretSantaService';
import { SecretSantaStatusProvider } from '@/components/marketing/secret-santa/SecretSantaStatusProvider';
import { StickyPreorderBar } from '@/components/marketing/secret-santa/live';
import {
  AllocationSection,
  BoxShowcase,
  CountdownSection,
  FinalCall,
  GiftMessageSection,
  GiftingStory,
  Hero,
  HowItWorks,
  RecipientGrid,
} from '@/components/marketing/secret-santa/sections';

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
export default async function SecretSantaPage() {
  const businessId = getCurrentBusinessId();
  const [boxes, status] = await Promise.all([
    secretSantaService.ensureBoxes(businessId),
    secretSantaService.getStatus(),
  ]);

  return (
    <SecretSantaStatusProvider initial={status}>
      <div className="bg-santa-cream text-santa-charcoal">
        <Hero />
        <GiftingStory />
        <BoxShowcase boxes={boxes} />
        <GiftMessageSection open={status.state === 'open'} />
        <RecipientGrid />
        <HowItWorks />
        <AllocationSection />
        <CountdownSection />
        <FinalCall />
        <StickyPreorderBar />
      </div>
    </SecretSantaStatusProvider>
  );
}
