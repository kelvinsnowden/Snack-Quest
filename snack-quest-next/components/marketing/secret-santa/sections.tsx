import type { CSSProperties } from 'react';
import Image, { getImageProps } from 'next/image';
import {
  ArrowDown,
  Baby,
  Compass,
  Gift,
  Heart,
  HeartHandshake,
  PartyPopper,
  PenLine,
  Smile,
  Sparkles,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  SECRET_SANTA_ALLOCATION,
  SECRET_SANTA_DEADLINE_LABEL,
  SECRET_SANTA_DELIVERY_PROMISE,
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
  AllocationBar,
  AvailabilityCard,
  BoxCtaLink,
  CHECKOUT_PATH,
  ClosedNotice,
  Countdown,
  PreorderLink,
} from './live';
import { LiveFigure } from './LiveFigure';
import { GiftMessageComposer } from './GiftCard';

/**
 * The sections of the Secret Santa landing page (§ Christmas pre-order
 * campaign), in the order the page tells the story: the surprise, why it
 * is different, the two boxes, the note, who it is for, how it works, how
 * many are left and how long, and the last call.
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
      <StringLights count={18} />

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
          <p className="mt-4 flex items-center gap-2 text-balance text-sm font-semibold text-santa-cream sm:text-base">
            <Truck aria-hidden="true" className="size-5 shrink-0 text-santa-lime" />
            {SECRET_SANTA_DELIVERY_PROMISE}
          </p>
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

const STORY_HIGHLIGHTS = [
  {
    key: 'discover' as const,
    title: 'Discover',
    copy: 'Explore exciting Asian snacks.',
    icon: Compass,
    tone: 'purple' as const,
  },
  {
    key: 'surprise' as const,
    title: 'Surprise',
    copy: 'Give someone an unexpected Christmas experience.',
    icon: Sparkles,
    tone: 'orange' as const,
  },
  {
    key: 'share' as const,
    title: 'Share',
    copy: 'Make new memories over something delicious.',
    icon: HeartHandshake,
    tone: 'lime' as const,
  },
];

export function GiftingStory() {
  return (
    <section aria-labelledby="story-title" className="bg-santa-cream px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="max-w-3xl">
          <Eyebrow className="bg-santa-purple/10 text-santa-purple">Not the usual gift</Eyebrow>
          <h2 id="story-title" className={displayTitle('mt-4 text-[2.1rem] text-santa-night sm:text-[3rem]')}>
            This Christmas, give something <span className="text-santa-orange">unexpected.</span>
          </h2>
          <div className="mt-5 space-y-3 text-lg leading-relaxed text-santa-charcoal/80">
            <p>
              We&apos;ve all received the usual Christmas gifts. This year, give someone something different.
            </p>
            <p>
              Imagine opening a box and discovering exciting snacks from Asia. Interesting flavours, colourful
              packaging and treats you&apos;ve probably never tried before.
            </p>
            <p className="font-bold text-santa-night">
              It&apos;s more than a box of snacks. It&apos;s a little adventure waiting to be unwrapped.
            </p>
          </div>
        </div>

        <ul className="mt-10 grid gap-4 sm:grid-cols-3 sm:gap-6">
          {STORY_HIGHLIGHTS.map((item) => (
            <li key={item.key} className="group overflow-hidden rounded-[1.75rem] bg-white shadow-santa-card">
              <SantaPhoto
                slot={SECRET_SANTA_IMAGES.story[item.key]}
                fallbackIcon={item.icon}
                fallbackTone={item.tone}
                sizes="(min-width: 640px) 33vw, 100vw"
                className="aspect-[2/1] w-full transition-transform duration-200 ease-out group-hover:scale-[1.02] sm:aspect-[4/3]"
              />
              <div className="p-5">
                <h3 className={displayTitle('text-2xl text-santa-night')}>{item.title}</h3>
                <p className="mt-1 text-base text-santa-charcoal/75">{item.copy}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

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
      </div>
    </section>
  );
}

export function GiftMessageSection({ open }: { open: boolean }) {
  return (
    <section aria-labelledby="message-title" className="bg-santa-cream px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="max-w-2xl">
          <Eyebrow className="bg-santa-lime/40 text-santa-night">
            <PenLine aria-hidden="true" className="size-4" /> Personal note
          </Eyebrow>
          <h2 id="message-title" className={displayTitle('mt-4 text-[2.1rem] text-santa-night sm:text-[3rem]')}>
            Make it extra special.
          </h2>
          <p className="mt-3 text-lg text-santa-charcoal/80">
            A little message from you can make their Christmas even more memorable.
          </p>
        </div>
        <div className="mt-10">
          <GiftMessageComposer checkoutHref={CHECKOUT_PATH} open={open} />
        </div>
      </div>
    </section>
  );
}

const RECIPIENTS = [
  { key: 'uncles-aunties' as const, title: 'Uncles & aunties', line: 'Be the relative who brings the coolest gift.', icon: Users, tone: 'purple' as const },
  { key: 'parents' as const, title: 'Parents', line: 'Give them something they never expected.', icon: Heart, tone: 'orange' as const },
  { key: 'siblings' as const, title: 'Brothers & sisters', line: 'Because ordinary gifts are boring.', icon: Smile, tone: 'lime' as const },
  { key: 'friends' as const, title: 'Friends', line: 'Make Secret Santa unforgettable.', icon: PartyPopper, tone: 'night' as const },
  { key: 'special-someone' as const, title: 'Your special someone', line: 'Surprise them with something different.', icon: Sparkles, tone: 'orange' as const },
  { key: 'children' as const, title: 'Children', line: 'Introduce them to a whole new world of flavours.', icon: Baby, tone: 'purple' as const },
];

export function RecipientGrid() {
  return (
    <section aria-labelledby="recipients-title" className="relative isolate overflow-hidden bg-santa-night px-4 py-16 text-santa-cream sm:px-6 sm:py-24 lg:px-8">
      <SnowSpeckle className="-z-10" />
      <div className="mx-auto max-w-6xl">
        <h2 id="recipients-title" className={displayTitle('max-w-3xl text-[2.1rem] sm:text-[3rem]')}>
          Who deserves a little <span className="text-santa-lime">Asian snack adventure?</span>
        </h2>
        <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
          {RECIPIENTS.map((recipient) => (
            <li key={recipient.key} className="group relative overflow-hidden rounded-[1.5rem] ring-1 ring-white/10">
              <SantaPhoto
                slot={SECRET_SANTA_IMAGES.recipients[recipient.key]}
                fallbackIcon={recipient.icon}
                fallbackTone={recipient.tone}
                iconClassName="top-[28%] size-1/4 sm:top-[32%]"
                sizes="(min-width: 1024px) 33vw, 50vw"
                className="aspect-[4/5] w-full transition-transform duration-200 ease-out group-hover:scale-[1.03] sm:aspect-[4/3]"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-santa-night via-santa-night/80 to-transparent p-3 pt-12 sm:p-5 sm:pt-16">
                <h3 className="font-display text-lg uppercase leading-tight sm:text-2xl">{recipient.title}</h3>
                <p className="mt-1 text-xs leading-snug text-santa-cream/85 sm:text-base">“{recipient.line}”</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const STEPS = [
  { title: 'Choose your box', copy: `Pick the ${formatKsh(3500)} or ${formatKsh(5000)} mystery box.`, icon: Gift },
  { title: 'Add your message', copy: 'Include a personal note if you want.', icon: PenLine },
  { title: 'Complete your pre-order', copy: 'Pay securely and let Snack Quest handle the surprise.', icon: Wallet },
];

export function HowItWorks() {
  return (
    <section aria-labelledby="how-title" className="bg-santa-cream px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <h2 id="how-title" className={displayTitle('max-w-3xl text-[2.1rem] text-santa-night sm:text-[3rem]')}>
          Three steps to a different kind of Christmas.
        </h2>
        <ol className="mt-10 grid gap-4 md:grid-cols-3 md:gap-6">
          {STEPS.map((step, index) => (
            <li key={step.title} className="relative rounded-[1.75rem] bg-white p-6 shadow-santa-card sm:p-8">
              <span className="font-display text-[3.5rem] leading-none text-santa-orange">{index + 1}</span>
              <step.icon aria-hidden="true" className="absolute right-6 top-7 size-8 text-santa-purple" strokeWidth={1.75} />
              <h3 className="mt-3 text-xl font-extrabold uppercase tracking-wide text-santa-night">{step.title}</h3>
              <p className="mt-2 text-base text-santa-charcoal/75">{step.copy}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function AllocationSection() {
  return (
    <section
      aria-labelledby="allocation-title"
      className="relative isolate overflow-hidden bg-gradient-to-br from-santa-purple to-santa-night px-4 py-16 text-santa-cream sm:px-6 sm:py-24 lg:px-8"
    >
      <SnowSpeckle className="-z-10" />
      <div className="mx-auto max-w-4xl text-center">
        <h2 id="allocation-title" className={displayTitle('text-[2.4rem] sm:text-[3.5rem]')}>
          Only {SECRET_SANTA_ALLOCATION} Christmas orders.
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-santa-cream/85">
          We&apos;re keeping this Christmas campaign exclusive. Once the {SECRET_SANTA_ALLOCATION} pre-order slots are
          claimed, the campaign closes.
        </p>

        <AllocationBar tall className="mt-10" />
        <dl className="mt-6 grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-white/10 p-4">
            <dd className="font-display text-[2.25rem] leading-none sm:text-[3rem]">{SECRET_SANTA_ALLOCATION}</dd>
            <dt className="mt-2 text-xs font-extrabold uppercase tracking-wider text-santa-cream/75 sm:text-sm">Total orders</dt>
          </div>
          <div className="rounded-2xl bg-white/10 p-4">
            <dd className="font-display text-[2.25rem] leading-none text-santa-glow sm:text-[3rem]">
              <LiveFigure figure="claimed" />
            </dd>
            <dt className="mt-2 text-xs font-extrabold uppercase tracking-wider text-santa-cream/75 sm:text-sm">Successfully claimed</dt>
          </div>
          <div className="rounded-2xl bg-white/10 p-4">
            <dd className="font-display text-[2.25rem] leading-none text-santa-lime sm:text-[3rem]">
              <LiveFigure figure="remaining" />
            </dd>
            <dt className="mt-2 text-xs font-extrabold uppercase tracking-wider text-santa-cream/75 sm:text-sm">Orders remaining</dt>
          </div>
        </dl>
        <ClosedNotice className="mt-8" />
        <p className="mt-6 text-sm text-santa-cream/70">
          Only paid orders count. A payment that doesn&apos;t go through never takes a place.
        </p>
      </div>
    </section>
  );
}

export function CountdownSection() {
  return (
    <section aria-labelledby="clock-title" className="relative isolate overflow-hidden bg-santa-night px-4 pb-16 text-santa-cream sm:px-6 sm:pb-24 lg:px-8">
      <StringLights count={14} />
      <div className="mx-auto max-w-4xl pt-6 text-center">
        <h2 id="clock-title" className={displayTitle('text-[2.2rem] sm:text-[3.25rem]')}>
          The Christmas clock is <span className="text-santa-orange">ticking.</span>
        </h2>
        <p className="mt-3 text-lg text-santa-cream/85">Get your surprise sorted before the pre-orders close.</p>
        <Countdown size="lg" className="mx-auto mt-10 max-w-3xl" />
        <p className="mt-6 text-base font-bold text-santa-glow">Pre-orders close {SECRET_SANTA_DEADLINE_LABEL}.</p>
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
        <div className="mt-8 flex justify-center">
          <PreorderLink
            label="Pre-order your Christmas box"
            className="bg-santa-night px-5 text-center shadow-santa-card hover:bg-santa-night-raised focus-visible:ring-santa-cream sm:px-7"
          />
        </div>
        <p className="mt-6 text-base font-bold text-santa-night">
          <LiveFigure figure="remaining" /> of {SECRET_SANTA_ALLOCATION} orders left · Closes 21 December, 2:00 PM EAT
        </p>
        <p className="mt-2 text-base font-semibold text-santa-night/85">{SECRET_SANTA_DELIVERY_PROMISE}</p>
        <p className="mt-8 font-display text-2xl uppercase tracking-wide text-white">The world in every bite.</p>
      </div>
    </section>
  );
}
