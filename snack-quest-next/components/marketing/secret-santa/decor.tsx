import type { CSSProperties } from 'react';
import Image from 'next/image';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { CampaignImageSlot } from '@/lib/campaigns/secretSantaImages';

/**
 * The Secret Santa page's decorations and shared pieces (§ Christmas
 * pre-order campaign): string lights, baubles, ribbon, the campaign's
 * buttons and its photo frame. All but the string lights are drawn in SVG
 * and CSS, so they cost no image downloads and stay sharp on every screen.
 */

/** The campaign's two button styles, as classes so a link and a button look the same. */
export const santaPrimaryCta =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-santa-orange px-7 py-3 text-base font-extrabold uppercase tracking-wide text-white shadow-[0_12px_32px_-12px_var(--color-santa-orange)] transition duration-200 ease-out hover:-translate-y-0.5 hover:bg-santa-orange-strong focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-santa-lime/70 active:translate-y-0 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-5';

export const santaSecondaryCta =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-full border-2 border-current px-7 py-3 text-base font-extrabold uppercase tracking-wide transition duration-200 ease-out hover:-translate-y-0.5 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-santa-lime/70 active:translate-y-0 [&_svg]:size-5';

/**
 * The garland's bulbs, in the cut-out's own coordinates (percent of its
 * width and height), measured from the photo. Each gets a glow that
 * switches on and twinkles over it.
 */
const GARLAND_BULBS: ReadonlyArray<readonly [x: number, y: number]> = [
  [5.3, 47.4],
  [14.0, 58.7],
  [22.8, 63.1],
  [31.6, 54.5],
  [40.2, 67.6],
  [50.0, 73.4],
  [59.4, 68.9],
  [67.9, 54.8],
  [77.1, 62.5],
  [86.4, 62.2],
  [95.1, 48.1],
];

/**
 * Copies of the garland side by side, in screen order around the centre
 * one (offset 0). Its wire ends at the same height on both sides, so the
 * copies join into one string. Only as many show as the screen is wide.
 */
const GARLAND_TILES = [
  { offset: -2, className: 'hidden 2xl:block', compactClassName: 'hidden lg:block' },
  { offset: -1, className: 'hidden sm:block', compactClassName: '' },
  { offset: 0, className: '' },
  { offset: 1, className: 'hidden sm:block', compactClassName: '' },
  { offset: 2, className: 'hidden 2xl:block', compactClassName: 'hidden lg:block' },
] as const;

/**
 * A string of Christmas lights across the top of a section: the campaign's
 * garland photo, cut out of its background so it sits on any dark section.
 *
 * On load the bulbs switch on from the middle of the screen outwards, then
 * each twinkles out of step with its neighbours. All CSS, no script; with
 * reduced motion the lights are simply on.
 */
export function StringLights({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none relative flex w-full justify-center overflow-hidden',
        compact ? 'h-[clamp(4rem,18vw,6rem)]' : 'h-[clamp(5.25rem,23.2vw,8.5rem)]',
        className,
      )}
    >
      {GARLAND_TILES.map((tile) => (
        <div
          key={tile.offset}
          className={cn(
            'relative aspect-[1344/312] h-full shrink-0',
            compact && 'compactClassName' in tile ? tile.compactClassName : tile.className,
          )}
        >
          {/* Two pre-encoded sizes: the image optimizer would re-encode the cut-out's transparency. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/secret-santa/string-lights-1200.webp"
            srcSet="/secret-santa/string-lights-800.webp 800w, /secret-santa/string-lights-1200.webp 1200w"
            sizes={compact ? '(min-width: 1024px) 420px, 80vw' : '(min-width: 640px) 590px, 100vw'}
            width={1200}
            height={279}
            alt=""
            decoding="async"
            className="santa-garland size-full"
            style={{ '--on': `${0.1 + Math.abs(tile.offset) * 0.9}s` } as CSSProperties}
          />
          {GARLAND_BULBS.map(([x, y], index) => {
            const fromCentre = Math.abs(tile.offset + x / 100 - 0.5);
            return (
              <span
                key={index}
                className="santa-bulb"
                style={
                  {
                    left: `${x}%`,
                    top: `${y}%`,
                    '--on': `${(0.25 + fromCentre * 0.9).toFixed(2)}s`,
                    '--twinkle': `${(2.4 + ((index * 5 + Math.abs(tile.offset) * 3) % 7) * 0.25).toFixed(2)}s`,
                    '--twinkle-delay': `${(((index * 3 + tile.offset * 2 + 11) % 5) * 0.4).toFixed(2)}s`,
                  } as CSSProperties
                }
              />
            );
          })}
        </div>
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
  className,
  iconClassName,
}: {
  slot: CampaignImageSlot;
  /** Where the placeholder's icon sits, when a caption covers the lower part of the frame. */
  iconClassName?: string;
  fallbackIcon: LucideIcon;
  fallbackTone?: 'purple' | 'orange' | 'lime' | 'night';
  sizes: string;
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
