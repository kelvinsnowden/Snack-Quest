import Image from 'next/image';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { CampaignImageSlot } from '@/lib/campaigns/secretSantaImages';

/**
 * The Secret Santa page's decorations and shared pieces (§ Christmas
 * pre-order campaign): string lights, baubles, ribbon, the campaign's
 * buttons and its photo frame. Drawn in SVG and CSS, so the festive look
 * costs no image downloads and stays sharp on every screen.
 */

/** The campaign's two button styles, as classes so a link and a button look the same. */
export const santaPrimaryCta =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-santa-orange px-7 py-3 text-base font-extrabold uppercase tracking-wide text-white shadow-[0_12px_32px_-12px_var(--color-santa-orange)] transition duration-200 ease-out hover:-translate-y-0.5 hover:bg-santa-orange-strong focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-santa-lime/70 active:translate-y-0 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-5';

export const santaSecondaryCta =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-full border-2 border-current px-7 py-3 text-base font-extrabold uppercase tracking-wide transition duration-200 ease-out hover:-translate-y-0.5 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-santa-lime/70 active:translate-y-0 [&_svg]:size-5';

const BULB_COLOURS = ['bg-santa-orange', 'bg-santa-lime', 'bg-santa-glow', 'bg-santa-purple', 'bg-santa-cream'];

/**
 * A string of Christmas lights across the top of a section. The wire swags
 * between pins and a bulb hangs at the bottom of each swag; on a phone
 * every other bulb is left out so the string does not crowd.
 */
export function StringLights({ count = 16, className }: { count?: number; className?: string }) {
  const swag = Array.from({ length: count }, (_, i) => {
    const start = (i / count) * 100;
    const middle = ((i + 0.5) / count) * 100;
    const end = ((i + 1) / count) * 100;
    return `${i === 0 ? `M${start} 1` : ''} Q${middle} 13 ${end} 1`;
  }).join(' ');

  return (
    <div aria-hidden="true" className={cn('pointer-events-none relative h-14 w-full', className)}>
      <svg
        className="absolute inset-x-0 top-0 h-8 w-full text-santa-charcoal/70"
        viewBox="0 0 100 10"
        preserveAspectRatio="none"
      >
        <path d={swag} fill="none" stroke="currentColor" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
      </svg>
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className={cn('absolute top-[22px] -translate-x-1/2 flex-col items-center', i % 2 === 1 ? 'hidden sm:flex' : 'flex')}
          style={{ left: `${((i + 0.5) / count) * 100}%` }}
        >
          <span className="h-1.5 w-2 rounded-sm bg-santa-charcoal/80" />
          <span
            className={cn(
              'animate-santa-twinkle h-5 w-3.5 rounded-b-full rounded-t-[40%] shadow-santa-glow',
              BULB_COLOURS[i % BULB_COLOURS.length],
            )}
            style={{ animationDelay: `${(i * 0.37) % 2.4}s` }}
          />
        </span>
      ))}
    </div>
  );
}

/** A Christmas bauble, in one of the brand colours. */
export function Bauble({ tone, className }: { tone: 'orange' | 'lime' | 'purple'; className?: string }) {
  const fill = { orange: 'text-santa-orange', lime: 'text-santa-lime', purple: 'text-santa-purple' }[tone];
  return (
    <svg aria-hidden="true" viewBox="0 0 40 52" className={cn('pointer-events-none', fill, className)}>
      <line x1="20" y1="0" x2="20" y2="9" className="stroke-santa-glow/70" strokeWidth="1" />
      <rect x="15" y="8" width="10" height="6" rx="1.5" className="fill-santa-glow" />
      <circle cx="20" cy="32" r="18" fill="currentColor" />
      <path d="M5 28 Q20 36 35 28" fill="none" stroke="white" strokeOpacity="0.45" strokeWidth="2" />
      <ellipse cx="13" cy="24" rx="4" ry="6" fill="white" fillOpacity="0.35" />
    </svg>
  );
}

/** A falling-snow speckle laid over the dark sections, very faint. */
export function SnowSpeckle({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 opacity-40 [background-image:radial-gradient(circle,rgb(255_248_238/0.5)_1px,transparent_1.5px),radial-gradient(circle,rgb(255_248_238/0.35)_1px,transparent_1.5px)] [background-position:0_0,30px_45px] [background-size:60px_60px,90px_90px]',
        className,
      )}
    />
  );
}

/** A small label above a section headline. */
export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p
      className={cn(
        'inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-extrabold uppercase tracking-[0.18em]',
        className,
      )}
    >
      {children}
    </p>
  );
}

/**
 * A campaign photograph, or, while its slot is empty, a designed panel in
 * the campaign colours with an icon, so the layout never waits on a photo.
 */
export function SantaPhoto({
  slot,
  fallbackIcon: FallbackIcon,
  fallbackTone = 'purple',
  sizes,
  priority = false,
  className,
  iconClassName,
}: {
  slot: CampaignImageSlot;
  /** Where the placeholder's icon sits, when a caption covers the lower part of the frame. */
  iconClassName?: string;
  fallbackIcon: LucideIcon;
  fallbackTone?: 'purple' | 'orange' | 'lime' | 'night';
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  if (slot) {
    return (
      <div className={cn('relative overflow-hidden', className)}>
        <Image
          src={slot.src}
          alt={slot.alt}
          fill
          sizes={sizes}
          priority={priority}
          className={slot.fit === 'contain' ? 'object-contain' : 'object-cover'}
          style={slot.position ? { objectPosition: slot.position } : undefined}
        />
      </div>
    );
  }

  const tone = {
    purple: 'from-santa-purple to-santa-night text-santa-lime',
    orange: 'from-santa-orange to-santa-purple text-santa-cream',
    lime: 'from-santa-lime to-santa-orange text-santa-night',
    night: 'from-santa-night-raised to-santa-night text-santa-glow',
  }[fallbackTone];

  return (
    <div aria-hidden="true" className={cn('relative overflow-hidden bg-gradient-to-br', tone, className)}>
      <div className="absolute inset-0 opacity-25 [background-image:radial-gradient(circle,currentColor_1.5px,transparent_2px)] [background-size:22px_22px]" />
      <FallbackIcon className={cn('absolute left-1/2 top-[40%] size-1/3 max-h-24 max-w-24 -translate-x-1/2 -translate-y-1/2 opacity-90', iconClassName)} strokeWidth={1.5} />
    </div>
  );
}
