import type { CSSProperties } from 'react';
import Image, { getImageProps } from 'next/image';
import { ArrowDown, Gift, PenLine, Smartphone, Smile } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  SECRET_SANTA_ALLOCATION,
  SECRET_SANTA_CHECKOUT_PATH as CHECKOUT_PATH,
  formatKsh,
} from '@/lib/campaigns/secretSanta';
import { SECRET_SANTA_HERO_PHOTO, SECRET_SANTA_IMAGES } from '@/lib/campaigns/secretSantaImages';
import type { SecretSantaBox } from '@/services/secretSantaService';
import {
  Bauble,
  Eyebrow,
  SantaPhoto,
  SnowSpeckle,
  StringLights,
  santaSecondaryCta,
} from './decor';
import {
  AvailabilityCard,
  BoxCtaLink,
  ClosedNotice,
  Countdown,
  DeliveryPromise,
  PreorderLink,
  WhileOpen,
} from './live';
import { LiveFigure } from './LiveFigure';

/**
 * The sections of the Secret Santa landing page (§ Christmas pre-order
 * campaign), kept to what moves a visitor to order: the offer with its
 * real limits, real customers with their boxes, the two boxes and how
 * ordering works, and the last call.
 */

/**
 * Display headings. The tight line-height is added last on purpose: `cn`
 * (tailwind-merge) drops a `leading-*` that comes before a font size,
 * because a Tailwind v4 font size sets its own line-height.
 */
function displayTitle(...classes: Parameters<typeof cn>) {
  return cn('font-display uppercase tracking-tight', ...classes, 'leading-[0.95]');
}

/**
 * The hero photograph as one `<picture>`, so each screen downloads only its
 * own shape (§ Christmas pre-order campaign, hero art direction).
 *
 * Below 1024px the tall photo sits in the flow under the buttons, pulled up
 * by exactly its empty top, so the buttons lie over the blurred wall and
 * the people start right beneath them; a mask melts its top and foot into
 * the purple. From 1024px the wide photo fills the section, under a purple
 * veil across its empty left side where the text sits.
 */
function HeroPhotoBackdrop() {
  const photo = SECRET_SANTA_HERO_PHOTO;
  const common = { alt: photo.alt, sizes: '100vw', loading: 'eager' as const, fetchPriority: 'high' as const };
  const {
    props: { srcSet: desktopSrcSet },
  } = getImageProps({ ...common, ...photo.desktop });
  const {
    props: { srcSet: mobileSrcSet, ...img },
  } = getImageProps({ ...common, src: photo.mobile.src, width: photo.mobile.width, height: photo.mobile.height });
  // A percentage margin is a share of the width, so this is the tall
  // photo's empty top in its own height, whatever the screen.
  const overlap = `${((photo.mobile.clearTop * photo.mobile.height) / photo.mobile.width) * 100}%`;

  return (
    <div
      className="relative -z-10 -mt-[var(--hero-overlap)] aspect-[var(--hero-ratio)] w-full [mask-image:linear-gradient(180deg,transparent_0%,black_30%,black_84%,transparent_100%)] lg:absolute lg:inset-0 lg:mt-0 lg:aspect-auto lg:[mask-image:none]"
      style={{ '--hero-overlap': overlap, '--hero-ratio': `${photo.mobile.width} / ${photo.mobile.height}` } as CSSProperties}
    >
      <picture>
        <source media="(min-width: 1024px)" srcSet={desktopSrcSet} sizes="100vw" />
        <img {...img} alt={photo.alt} srcSet={mobileSrcSet} className="absolute inset-0 size-full object-cover lg:object-[100%_35%]" />
      </picture>
      <div
        aria-hidden="true"
        className="absolute inset-0 hidden bg-[linear-gradient(90deg,var(--color-santa-night)_0%,color-mix(in_oklab,var(--color-santa-night)_90%,transparent)_30%,color-mix(in_oklab,var(--color-santa-night)_45%,transparent)_48%,transparent_64%)] lg:block"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 hidden h-40 bg-[linear-gradient(180deg,color-mix(in_oklab,var(--color-santa-night)_70%,transparent),transparent)] lg:block"
      />
    </div>
  );
}

export function Hero() {
  return (
    <section
      id="secret-santa-hero"
      aria-labelledby="secret-santa-title"
      className="relative isolate overflow-hidden bg-santa-night text-santa-cream"
    >
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_70%_20%,var(--color-santa-purple)_0%,transparent_60%),radial-gradient(ellipse_at_10%_90%,rgb(255_122_0/0.35)_0%,transparent_55%)]" />
      <SnowSpeckle className="-z-10" />
      <StringLights />

      <div className="mx-auto max-w-6xl px-4 pt-2 sm:px-6 lg:px-8">
        <div className="lg:max-w-[37rem]">
          <Eyebrow className="bg-white/10 text-santa-lime ring-1 ring-santa-lime/30">
            <span aria-hidden="true">🎄</span> Snack Quest Secret Santa 2026
          </Eyebrow>
          <h1 id="secret-santa-title" className={displayTitle('mt-4 text-[2.6rem] sm:text-[4rem] lg:text-[4.5rem]')}>
            The <span className="text-santa-orange">gift</span> they won&apos;t see{' '}
            <span className="whitespace-nowrap text-santa-lime">coming.</span>
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-santa-cream/85 sm:text-lg">
            Surprise someone you love with a mystery box packed with exciting Asian snacks. New flavours and
            unexpected treats from Japan, Korea and beyond.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <PreorderLink className="sm:whitespace-nowrap" />
            <a href="#boxes" className={cn(santaSecondaryCta, 'bg-santa-night/40 text-santa-cream backdrop-blur-sm sm:whitespace-nowrap')}>
              Explore the boxes
              <ArrowDown aria-hidden="true" />
            </a>
          </div>
          <DeliveryPromise
            withIcon
            className="mt-4 flex items-center gap-2 text-balance text-sm font-semibold text-santa-cream sm:text-base"
          />
        </div>
      </div>

      <HeroPhotoBackdrop />

      <div className="mx-auto -mt-12 max-w-6xl px-4 pb-12 sm:px-6 lg:mt-8 lg:px-8 lg:pb-20">
        <div className="grid gap-3 sm:grid-cols-2 lg:max-w-[37rem]">
          <AvailabilityCard className="bg-santa-night/60 backdrop-blur-md" />
          <div className="rounded-3xl border border-white/15 bg-santa-night/60 p-4 backdrop-blur-md">
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-santa-glow">Pre-orders close in</p>
            <Countdown className="mt-3" />
            <p className="mt-2 text-xs text-santa-cream/70">21 Dec 2026, 2:00 PM EAT</p>
          </div>
        </div>
      </div>
    </section>
  );
}

const GIFT_IDEAS = [
  'Friends',
  'Brothers & sisters',
  'Your special someone',
  'Anime & K-drama fans',
  'Uncles & aunties',
  'Children',
];

/**
 * Real Snack Quest customers with their boxes: proof that the box is real
 * and that opening one is a moment, set against the real limit of 50. No
 * quotes or names are put in their mouths; the photos say it.
 */
export function CustomerWall() {
  return (
    <section
      aria-labelledby="customers-title"
      className="relative isolate overflow-hidden bg-santa-night px-4 py-16 text-santa-cream sm:px-6 sm:py-24 lg:px-8"
    >
      <SnowSpeckle className="-z-10" />
      <div className="mx-auto max-w-6xl">
        <div className="max-w-3xl">
          <Eyebrow className="bg-white/10 text-santa-lime ring-1 ring-santa-lime/30">Snack Quest customers</Eyebrow>
          <h2 id="customers-title" className={displayTitle('mt-4 text-balance text-[2.1rem] sm:text-[3rem]')}>
            <span aria-hidden="true">🎄 </span>Make this Secret Santa{' '}
            <span className="text-santa-lime">unforgettable!</span>
            <span aria-hidden="true"> 🎁</span>
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-santa-cream/85">
            Our Secret Santa Snack Boxes are available for PRE-ORDER, but here’s the catch…
          </p>
          <p className={displayTitle('mt-4 text-balance text-[1.75rem] text-santa-orange sm:text-[2.25rem]')}>
            We can only fulfil {SECRET_SANTA_ALLOCATION} orders!
          </p>
          <p className="mt-4 text-lg leading-relaxed text-santa-cream/85">
            Don’t wait until the last minute. <strong className="text-santa-cream">Book yours NOW</strong> and secure
            your Christmas surprise.
          </p>
        </div>

        <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {SECRET_SANTA_IMAGES.customers.map((photo) => {
            const wide = photo.shape === 'wide';
            return (
              <li key={photo.src} className={cn('overflow-hidden rounded-[1.5rem] ring-1 ring-white/10', wide && 'col-span-2')}>
                <SantaPhoto
                  slot={photo}
                  fallbackIcon={Smile}
                  sizes={wide ? '(min-width: 1024px) 576px, 100vw' : '(min-width: 1024px) 288px, 50vw'}
                  className={wide ? 'aspect-[2/1] w-full lg:aspect-auto lg:h-full' : 'aspect-[4/5] w-full'}
                />
              </li>
            );
          })}
        </ul>

        <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
          <p className="shrink-0 text-sm font-extrabold uppercase tracking-[0.18em] text-santa-glow">Who&apos;s getting yours?</p>
          <ul className="flex flex-wrap gap-2">
            {GIFT_IDEAS.map((idea) => (
              <li key={idea} className="rounded-full bg-white/10 px-4 py-2 text-sm font-bold text-santa-cream ring-1 ring-white/15">
                {idea}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  { title: 'Pick their box', copy: 'Discovery or Ultimate', icon: Gift },
  { title: 'Add their details', copy: 'And a note, if you like', icon: PenLine },
  { title: 'Pay with M-Pesa', copy: 'A prompt comes to your phone', icon: Smartphone },
];

function BoxCard({ box }: { box: SecretSantaBox }) {
  const featured = box.definition.featured;
  const slot = box.imageUrl
    ? { src: box.imageUrl, alt: box.name }
    : SECRET_SANTA_IMAGES.boxes[box.definition.key];

  return (
    <article
      aria-labelledby={`box-${box.definition.key}`}
      className={cn(
        'relative flex flex-col overflow-hidden rounded-[2rem] shadow-santa-card transition-transform duration-200 ease-out hover:-translate-y-1',
        featured ? 'bg-santa-night text-santa-cream ring-4 ring-santa-lime/70 lg:scale-[1.03]' : 'bg-white text-santa-charcoal',
      )}
    >
      {featured ? (
        <p className="absolute right-4 top-4 z-10 rounded-full bg-santa-lime px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-santa-night">
          Bigger surprise
        </p>
      ) : null}
      <div className={cn('relative', featured ? 'bg-[radial-gradient(circle_at_50%_60%,var(--color-santa-purple),transparent_70%)]' : 'bg-santa-cream-deep')}>
        <SantaPhoto
          slot={slot}
          fallbackIcon={Gift}
          fallbackTone={featured ? 'night' : 'orange'}
          sizes="(min-width: 1024px) 480px, 92vw"
          className={cn('aspect-[5/4] w-full', slot?.fit === 'contain' && 'm-auto w-[88%]')}
        />
      </div>
      <div className="flex flex-1 flex-col p-6 sm:p-8">
        <h3 id={`box-${box.definition.key}`} className="text-sm font-extrabold uppercase tracking-[0.18em] text-santa-orange">
          {box.name}
        </h3>
        <p className={displayTitle('mt-2 text-[1.75rem] sm:text-[2.1rem]', featured ? 'text-santa-cream' : 'text-santa-night')}>
          {box.definition.headline}
        </p>
        <p className={cn('mt-3 flex-1 text-base leading-relaxed', featured ? 'text-santa-cream/80' : 'text-santa-charcoal/75')}>
          {box.definition.description}
        </p>
        <p className={cn('mt-5 font-display text-[2.5rem] leading-none', featured ? 'text-santa-lime' : 'text-santa-purple')}>
          {formatKsh(box.priceKes)}
        </p>
        <p className={cn('mt-1 text-sm', featured ? 'text-santa-cream/70' : 'text-santa-charcoal/60')}>
          What&apos;s inside stays a surprise until it&apos;s unwrapped.
        </p>
        <BoxCtaLink
          href={`${CHECKOUT_PATH}?box=${box.definition.key}`}
          label={box.definition.cta}
          active={box.isActive}
          className="mt-6"
        />
      </div>
    </article>
  );
}

export function BoxShowcase({ boxes }: { boxes: SecretSantaBox[] }) {
  return (
    <section
      id="boxes"
      aria-labelledby="boxes-title"
      className="relative isolate scroll-mt-20 overflow-hidden bg-santa-cream-deep px-4 py-16 sm:px-6 sm:py-24 lg:px-8"
    >
      <div className="mx-auto max-w-5xl">
        <div className="text-center">
          <Eyebrow className="bg-santa-orange/15 text-santa-orange-strong">Only two boxes. Both a mystery.</Eyebrow>
          <h2 id="boxes-title" className={displayTitle('mt-4 text-[2.1rem] text-santa-night sm:text-[3rem]')}>
            Choose their Christmas surprise
          </h2>
        </div>
        <div className="mt-10 grid items-stretch gap-6 md:grid-cols-2 md:gap-8">
          {boxes.map((box) => (
            <BoxCard key={box.definition.key} box={box} />
          ))}
        </div>

        <h3 className="sr-only">How ordering works</h3>
        <ol className="mt-10 grid gap-4 rounded-[1.75rem] bg-white p-5 shadow-santa-card sm:grid-cols-3 sm:p-6">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-santa-purple font-display text-xl text-white">
                {index + 1}
              </span>
              <span>
                <span className="block text-base font-extrabold leading-tight text-santa-night">{step.title}</span>
                <span className="mt-0.5 flex items-center gap-1.5 text-sm text-santa-charcoal/70">
                  <step.icon aria-hidden="true" className="size-4 shrink-0 text-santa-orange" />
                  {step.copy}
                </span>
              </span>
            </li>
          ))}
        </ol>
        <DeliveryPromise className="mt-4 text-balance text-center text-sm font-semibold text-santa-charcoal/80 sm:text-base" />
      </div>
    </section>
  );
}

export function FinalCall() {
  return (
    <section
      id="secret-santa-final"
      aria-labelledby="final-title"
      className="relative isolate overflow-hidden bg-santa-orange px-4 py-16 text-santa-night sm:px-6 sm:py-24 lg:px-8"
    >
      <Bauble tone="purple" className="absolute left-[5%] top-4 h-16 w-12 rotate-[-12deg] opacity-90 sm:h-20 sm:w-16" />
      <Bauble tone="lime" className="absolute right-[5%] top-10 h-14 w-11 rotate-[10deg] sm:bottom-10 sm:top-auto sm:h-20 sm:w-16" />
      <div className="mx-auto max-w-3xl text-center">
        <Image src="/logo.png" alt="Snack Quest" width={88} height={88} className="mx-auto rounded-3xl shadow-santa-card" />
        <h2 id="final-title" className={displayTitle('mt-6 text-[2.4rem] text-white sm:text-[3.75rem]')}>
          Don&apos;t give the usual this Christmas.
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-lg font-semibold text-santa-night">
          Give someone you love a chance to discover something new. Give them an Asian snack adventure.
        </p>
        <ClosedNotice className="mt-6 text-white" />
        <div className="mt-8 flex justify-center">
          <PreorderLink
            label="Pre-order your Christmas box"
            className="bg-santa-night px-5 text-center shadow-santa-card hover:bg-santa-night-raised focus-visible:ring-santa-cream sm:px-7"
          />
        </div>
        <WhileOpen>
          <p className="mt-6 text-base font-bold text-santa-night">
            <LiveFigure figure="remaining" /> of {SECRET_SANTA_ALLOCATION} orders left · Closes 21 December, 2:00 PM EAT
          </p>
        </WhileOpen>
        <p className="mt-8 font-display text-2xl uppercase tracking-wide text-white">The world in every bite.</p>
      </div>
    </section>
  );
}
