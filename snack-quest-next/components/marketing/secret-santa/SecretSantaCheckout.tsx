'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, CalendarHeart, Check, Gift, Loader2, MapPin, Lock, Truck } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  SECRET_SANTA_DEADLINE_LABEL,
  formatKsh,
  type SecretSantaBoxKey,
  secretSantaDeliveryDaysOpen,
  type SecretSantaDeliveryDate,
} from '@/lib/campaigns/secretSanta';
import { SECRET_SANTA_IMAGES } from '@/lib/campaigns/secretSantaImages';
import { isValidKenyanPhone } from '@/lib/checkout/phone';
import { rememberPendingCheckout } from '@/lib/checkout/resumeSession';
import { PickupStationPicker, type SelectedStation } from '@/components/checkout/PickupStationPicker';
import { useCheckoutQuote } from '@/components/checkout/useCheckoutQuote';
import type { WebCheckoutResponse } from '@/types/webCheckout';
import { useSecretSanta } from './SecretSantaStatusProvider';
import { GiftCardPreview, GiftMessageField, useMessageDraft } from './GiftCard';
import { santaPrimaryCta } from './decor';

/**
 * The Secret Santa checkout (§ Christmas pre-order campaign).
 *
 * Five short steps, one decision each, so it reads well on a phone: the
 * box, who it is for, who is paying, where it goes, then a review and the
 * M-Pesa prompt. It posts to the same `POST /api/checkout/web` every
 * website order uses, with selections only: the server prices the box
 * and the delivery from its own records, holds one of the 50 places and
 * sends the STK push. The existing payment screen takes it from there.
 */

export interface CheckoutBoxOption {
  key: SecretSantaBoxKey;
  packageId: string;
  name: string;
  headline: string;
  priceKes: number;
  imageUrl: string | null;
  isActive: boolean;
  featured: boolean;
}

const STEPS = ['Box', 'Gift', 'You', 'Delivery', 'Pay'] as const;
type Step = 0 | 1 | 2 | 3 | 4;

const fieldClass =
  'mt-2 block w-full rounded-2xl border-2 border-santa-kraft/40 bg-white px-4 py-3 text-base text-santa-charcoal placeholder:text-santa-charcoal/40 focus:border-santa-purple focus:outline-none focus:ring-4 focus:ring-santa-purple/20 aria-[invalid=true]:border-santa-orange-strong';
const labelClass = 'block text-sm font-extrabold uppercase tracking-[0.12em] text-santa-night';
const hintClass = 'mt-1.5 text-sm text-santa-charcoal/65';

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: React.ReactNode;
  hint?: string;
  error?: string | null;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-sm font-semibold text-santa-orange-strong">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className={hintClass}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function boxImage(box: CheckoutBoxOption) {
  if (box.imageUrl) return { src: box.imageUrl, alt: box.name, fit: 'cover' as const };
  const slot = SECRET_SANTA_IMAGES.boxes[box.key];
  return slot ? { src: slot.src, alt: slot.alt, fit: slot.fit ?? ('cover' as const) } : null;
}

export function SecretSantaCheckout({
  boxes,
  initialBox,
}: {
  boxes: CheckoutBoxOption[];
  initialBox: SecretSantaBoxKey | null;
}) {
  const router = useRouter();
  const { state, remaining, allocation, nowMs } = useSecretSanta();
  const headingRef = useRef<HTMLHeadingElement>(null);

  const [step, setStep] = useState<Step>(initialBox ? 1 : 0);
  const [boxKey, setBoxKey] = useState<SecretSantaBoxKey | null>(initialBox);
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [message, setMessage] = useMessageDraft();
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [pickedDate, setPickedDate] = useState<SecretSantaDeliveryDate | null>(null);
  const [deliveryMethod, setDeliveryMethod] = useState<'door' | 'pickup'>('door');
  const [addressText, setAddressText] = useState('');
  const [estate, setEstate] = useState('');
  const [instructions, setInstructions] = useState('');
  const [station, setStation] = useState<SelectedStation | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const box = boxes.find((candidate) => candidate.key === boxKey) ?? null;
  // Only days that have not begun: on 21 December just the 22nd is left,
  // and with one day left it is chosen for them. A day picked before
  // midnight that is no longer on offer is dropped, not sent.
  const openDays = secretSantaDeliveryDaysOpen(nowMs);
  const deliveryDate =
    openDays.find((day) => day.date === pickedDate)?.date ?? (openDays.length === 1 ? openDays[0].date : null);
  const chosenDay = openDays.find((day) => day.date === deliveryDate) ?? null;

  const quote = useCheckoutQuote({
    packageId: box?.packageId ?? null,
    quantity: 1,
    deliveryMethod,
    serviceLevel: 'next-day',
    pickupStationId: deliveryMethod === 'pickup' ? station?.id : undefined,
    referralCode: '',
    discountCode: '',
    phone,
  });
  const quoteMatches =
    quote !== null && (deliveryMethod === 'door' || (station !== null && quote.pricing.deliveryFeeKes === station.deliveryFeeKes));

  // Plain derived values: the React Compiler memoizes them.
  const phoneTrimmed = phone.trim();
  const recipientPhoneTrimmed = recipientPhone.trim();
  const errors = {
    box: box ? null : 'Choose a box to continue.',
    recipientName: recipientName.trim().length >= 2 ? null : 'Tell us who this surprise is for.',
    recipientPhone:
      !recipientPhoneTrimmed || isValidKenyanPhone(recipientPhoneTrimmed)
        ? null
        : "That doesn't look like a Kenyan number. Try 07… or +2547…",
    customerName: customerName.trim().length >= 2 ? null : 'Add your full name.',
    phone: isValidKenyanPhone(phoneTrimmed) ? null : 'Add the M-Pesa number that will pay, as 07… or +2547…',
    deliveryDate: deliveryDate ? null : 'Pick the day it should arrive.',
    address: deliveryMethod === 'door' && !addressText.trim() ? 'Add the delivery address.' : null,
    station: deliveryMethod === 'pickup' && !station ? 'Choose a pickup point.' : null,
  };

  const stepErrors: Record<Step, (string | null)[]> = {
    0: [errors.box],
    1: [errors.recipientName, errors.recipientPhone],
    2: [errors.customerName, errors.phone],
    3: [errors.deliveryDate, errors.address, errors.station],
    4: [],
  };

  function goTo(next: Step) {
    setStep(next);
    setShowErrors(false);
    setSubmitError(null);
    requestAnimationFrame(() => {
      headingRef.current?.focus({ preventScroll: true });
      headingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function next() {
    if (stepErrors[step].some(Boolean)) {
      setShowErrors(true);
      return;
    }
    goTo(Math.min(4, step + 1) as Step);
  }

  function updateMessage(value: string) {
    setMessage(value);
  }

  async function pay() {
    if (!box || submitting) return;
    const firstInvalid = ([0, 1, 2, 3] as Step[]).find((candidate) => stepErrors[candidate].some(Boolean));
    if (firstInvalid !== undefined) {
      goTo(firstInvalid);
      setShowErrors(true);
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const response = await fetch('/api/checkout/web', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          packageId: box.packageId,
          quantity: 1,
          customerName: customerName.trim(),
          phone: phone.trim(),
          email: email.trim() || undefined,
          county: deliveryMethod === 'pickup' ? (station?.county ?? '') : 'Nairobi',
          deliveryMethod,
          deliveryDate,
          ...(deliveryMethod === 'pickup'
            ? { pickupStationId: station?.id }
            : {
                serviceLevel: 'next-day',
                addressText: addressText.trim(),
                estate: estate.trim() || undefined,
                landmark: instructions.trim() || undefined,
              }),
          gift: {
            recipientName: recipientName.trim(),
            // Left blank, the surprise goes to the buyer's own number:
            // they will hand it over themselves.
            recipientPhone: recipientPhone.trim() || phone.trim(),
            message: message.trim() || undefined,
          },
        }),
      });
      const payload = (await response.json().catch(() => null)) as WebCheckoutResponse | { error: string } | null;
      if (!response.ok || !payload || 'error' in payload) {
        setSubmitError(
          payload && 'error' in payload
            ? payload.error
            : 'Something went wrong on our end. No payment was taken. Please try again in a moment.',
        );
        return;
      }
      rememberPendingCheckout({
        sessionId: payload.checkoutSessionId,
        label: box.name,
        totalKes: payload.pricing.totalKes,
      });
      setMessage('');
      router.push(`/checkout/${payload.checkoutSessionId}`);
    } catch {
      setSubmitError("We couldn't reach Snack Quest. No payment was taken. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (state !== 'open') {
    return (
      <div className="rounded-[2rem] bg-santa-night p-8 text-center text-santa-cream shadow-santa-card">
        <Lock aria-hidden="true" className="mx-auto size-10 text-santa-lime" />
        <h1 className="mt-4 font-display text-3xl uppercase">
          {state === 'sold_out' ? `All ${allocation} Christmas orders have been claimed.` : 'Secret Santa pre-orders have closed.'}
        </h1>
        <p className="mt-3 text-santa-cream/80">
          {state === 'sold_out'
            ? 'Thank you for the love this Christmas.'
            : `Pre-orders closed ${SECRET_SANTA_DEADLINE_LABEL}. Thank you for the love this Christmas.`}
        </p>
        <Link href="/boxes" className={cn(santaPrimaryCta, 'mt-6')}>
          See our other boxes
        </Link>
      </div>
    );
  }

  const showError = (message: string | null) => (showErrors ? message : null);
  const deliveryFee = quoteMatches ? quote!.pricing.deliveryFeeKes : null;
  const total = quoteMatches ? quote!.pricing.totalKes : null;

  return (
    <div>
      {/* Progress */}
      <ol className="mb-6 grid grid-cols-5 gap-1.5" aria-label="Checkout steps">
        {STEPS.map((label, index) => (
          <li key={label} aria-current={index === step ? 'step' : undefined}>
            <span
              className={cn(
                'block h-1.5 rounded-full transition-colors duration-200',
                index <= step ? 'bg-santa-orange' : 'bg-santa-kraft/30',
              )}
            />
            <span
              className={cn(
                'mt-1.5 block text-center text-[0.7rem] font-extrabold uppercase tracking-wider',
                index === step ? 'text-santa-night' : 'text-santa-charcoal/50',
              )}
            >
              {label}
            </span>
          </li>
        ))}
      </ol>

      <div className="rounded-[2rem] bg-white p-5 shadow-santa-card sm:p-8">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="scroll-mt-24 font-display text-[1.9rem] uppercase leading-none text-santa-night outline-none sm:text-[2.4rem]"
        >
          {['Choose their box', 'Who is it for?', 'Your details', 'Where should it go?', 'Review and pay'][step]}
        </h1>

        {step === 0 ? (
          <fieldset className="mt-6">
            <legend className="sr-only">Choose a box</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              {boxes.map((option) => {
                const image = boxImage(option);
                const selected = option.key === boxKey;
                return (
                  <label
                    key={option.key}
                    className={cn(
                      'relative flex cursor-pointer flex-col overflow-hidden rounded-3xl border-2 transition duration-150 ease-out focus-within:ring-4 focus-within:ring-santa-purple/30',
                      selected ? 'border-santa-orange bg-santa-orange/5' : 'border-santa-kraft/30 hover:border-santa-purple/50',
                      !option.isActive && 'pointer-events-none opacity-50',
                    )}
                  >
                    <input
                      type="radio"
                      name="box"
                      value={option.key}
                      checked={selected}
                      disabled={!option.isActive}
                      onChange={() => setBoxKey(option.key)}
                      className="sr-only"
                    />
                    <div className={cn('relative aspect-[5/3]', option.featured ? 'bg-santa-night' : 'bg-santa-cream-deep')}>
                      {image ? (
                        <Image
                          src={image.src}
                          alt={image.alt}
                          fill
                          sizes="(min-width: 640px) 320px, 90vw"
                          className={image.fit === 'contain' ? 'object-contain p-3' : 'object-cover'}
                        />
                      ) : (
                        <Gift aria-hidden="true" className="absolute left-1/2 top-1/2 size-12 -translate-x-1/2 -translate-y-1/2 text-santa-orange" />
                      )}
                      {option.featured ? (
                        <span className="absolute left-3 top-3 rounded-full bg-santa-lime px-2.5 py-1 text-[0.65rem] font-extrabold uppercase tracking-wider text-santa-night">
                          Bigger surprise
                        </span>
                      ) : null}
                    </div>
                    <span className="flex items-start justify-between gap-3 p-4">
                      <span>
                        <span className="block text-base font-extrabold text-santa-night">{option.name}</span>
                        <span className="block text-sm text-santa-charcoal/70">{option.headline}</span>
                      </span>
                      <span className="shrink-0 font-display text-xl text-santa-purple">{formatKsh(option.priceKes)}</span>
                    </span>
                    {selected ? (
                      <span className="absolute right-3 top-3 flex size-8 items-center justify-center rounded-full bg-santa-orange text-white">
                        <Check aria-hidden="true" className="size-5" />
                      </span>
                    ) : null}
                  </label>
                );
              })}
            </div>
            {showError(errors.box) ? <p className="mt-3 text-sm font-semibold text-santa-orange-strong">{errors.box}</p> : null}
          </fieldset>
        ) : null}

        {step === 1 ? (
          <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_0.9fr]">
            <div className="space-y-5">
              <Field id="recipient-name" label="Their name" error={showError(errors.recipientName)}>
                <input
                  id="recipient-name"
                  value={recipientName}
                  onChange={(event) => setRecipientName(event.target.value)}
                  autoComplete="off"
                  aria-invalid={Boolean(showError(errors.recipientName))}
                  className={fieldClass}
                  placeholder="e.g. Auntie Njeri"
                />
              </Field>
              <Field
                id="recipient-phone"
                label={
                  <>
                    Their phone number <span className="font-semibold normal-case tracking-normal opacity-70">(if different from yours)</span>
                  </>
                }
                hint="The rider calls this number at the door. They never get order texts, so the surprise stays a surprise."
                error={showError(errors.recipientPhone)}
              >
                <input
                  id="recipient-phone"
                  type="tel"
                  inputMode="tel"
                  value={recipientPhone}
                  onChange={(event) => setRecipientPhone(event.target.value)}
                  autoComplete="off"
                  aria-invalid={Boolean(showError(errors.recipientPhone))}
                  className={fieldClass}
                  placeholder="07…"
                />
              </Field>
              <GiftMessageField value={message} onChange={updateMessage} className="text-santa-night" />
            </div>
            <GiftCardPreview message={message} recipientName={recipientName} senderName={customerName} className="self-start lg:sticky lg:top-24" />
          </div>
        ) : null}

        {step === 2 ? (
          <div className="mt-6 space-y-5">
            <Field id="customer-name" label="Your full name" error={showError(errors.customerName)}>
              <input
                id="customer-name"
                value={customerName}
                onChange={(event) => setCustomerName(event.target.value)}
                autoComplete="name"
                aria-invalid={Boolean(showError(errors.customerName))}
                className={fieldClass}
              />
            </Field>
            <Field
              id="customer-phone"
              label="Your M-Pesa number"
              hint="We send the M-Pesa prompt here, and your order updates."
              error={showError(errors.phone)}
            >
              <input
                id="customer-phone"
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                autoComplete="tel"
                aria-invalid={Boolean(showError(errors.phone))}
                className={fieldClass}
                placeholder="07…"
              />
            </Field>
            <Field
              id="customer-email"
              label={
                <>
                  Email <span className="font-semibold normal-case tracking-normal opacity-70">(optional)</span>
                </>
              }
              hint="For a copy of your receipt."
            >
              <input
                id="customer-email"
                type="email"
                inputMode="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                className={fieldClass}
              />
            </Field>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="mt-6 space-y-5">
            <fieldset>
              <legend className={labelClass}>Which day should it arrive?</legend>
              <div className={cn('mt-2 grid gap-3', openDays.length > 1 ? 'grid-cols-2' : 'grid-cols-1')}>
                {openDays.map((day) => (
                  <label
                    key={day.date}
                    className={cn(
                      'flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-4 transition duration-150 ease-out focus-within:ring-4 focus-within:ring-santa-purple/30',
                      deliveryDate === day.date ? 'border-santa-orange bg-santa-orange/5' : 'border-santa-kraft/30',
                    )}
                  >
                    <input
                      type="radio"
                      name="delivery-day"
                      value={day.date}
                      checked={deliveryDate === day.date}
                      onChange={() => setPickedDate(day.date)}
                      className="sr-only"
                    />
                    <CalendarHeart aria-hidden="true" className="hidden size-6 shrink-0 text-santa-purple sm:block" />
                    <span>
                      <span className="block font-extrabold text-santa-night">{day.label.split(' ')[0]}</span>
                      <span className="block text-sm text-santa-charcoal/70">{day.label.split(' ').slice(1).join(' ')}</span>
                    </span>
                  </label>
                ))}
              </div>
              {openDays.length === 1 ? (
                <p className="mt-2 text-sm text-santa-charcoal/70">
                  We don&apos;t deliver on the day an order is placed, so orders from today arrive on {openDays[0].label}.
                </p>
              ) : null}
              {showError(errors.deliveryDate) ? (
                <p className="mt-2 text-sm font-semibold text-santa-orange-strong">{errors.deliveryDate}</p>
              ) : null}
            </fieldset>

            <fieldset>
              <legend className={labelClass}>Delivery</legend>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                {(
                  [
                    { value: 'door', title: 'To their door', copy: 'Nairobi and nearby towns', icon: Truck },
                    { value: 'pickup', title: 'Pickup point', copy: 'Anywhere in Kenya', icon: MapPin },
                  ] as const
                ).map((option) => (
                  <label
                    key={option.value}
                    className={cn(
                      'flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-4 transition duration-150 ease-out focus-within:ring-4 focus-within:ring-santa-purple/30',
                      deliveryMethod === option.value ? 'border-santa-orange bg-santa-orange/5' : 'border-santa-kraft/30',
                    )}
                  >
                    <input
                      type="radio"
                      name="delivery"
                      value={option.value}
                      checked={deliveryMethod === option.value}
                      onChange={() => setDeliveryMethod(option.value)}
                      className="sr-only"
                    />
                    <option.icon aria-hidden="true" className="size-6 shrink-0 text-santa-purple" />
                    <span>
                      <span className="block font-extrabold text-santa-night">{option.title}</span>
                      <span className="block text-sm text-santa-charcoal/70">{option.copy}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            {deliveryMethod === 'door' ? (
              <>
                <Field id="address" label="Delivery address" hint="Road, area and house or flat number." error={showError(errors.address)}>
                  <input
                    id="address"
                    value={addressText}
                    onChange={(event) => setAddressText(event.target.value)}
                    autoComplete="street-address"
                    aria-invalid={Boolean(showError(errors.address))}
                    className={fieldClass}
                  />
                </Field>
                <Field
                  id="estate"
                  label={
                    <>
                      Estate or building <span className="font-semibold normal-case tracking-normal opacity-70">(optional)</span>
                    </>
                  }
                >
                  <input id="estate" value={estate} onChange={(event) => setEstate(event.target.value)} className={fieldClass} />
                </Field>
                <Field
                  id="instructions"
                  label={
                    <>
                      Delivery instructions <span className="font-semibold normal-case tracking-normal opacity-70">(optional)</span>
                    </>
                  }
                  hint="A landmark, a gate colour, or a note for the rider."
                >
                  <input
                    id="instructions"
                    value={instructions}
                    onChange={(event) => setInstructions(event.target.value)}
                    maxLength={200}
                    className={fieldClass}
                  />
                </Field>
              </>
            ) : (
              <div>
                <PickupStationPicker selected={station} onSelect={setStation} onSwitchToDoor={() => setDeliveryMethod('door')} />
                {showError(errors.station) ? (
                  <p className="mt-2 text-sm font-semibold text-santa-orange-strong">{errors.station}</p>
                ) : null}
              </div>
            )}
          </div>
        ) : null}

        {step === 4 && box ? (
          <div className="mt-6 space-y-6">
            <dl className="divide-y divide-santa-kraft/25 rounded-2xl bg-santa-cream p-4 sm:p-5">
              <div className="flex items-baseline justify-between gap-4 pb-3">
                <dt className="text-santa-charcoal/80">{box.name}</dt>
                <dd className="font-bold tabular-nums text-santa-night">{formatKsh(box.priceKes)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-santa-charcoal/80">
                  Delivery
                  <span className="block text-sm text-santa-charcoal/60">
                    {deliveryMethod === 'door' ? 'To the door' : station?.name}
                    {chosenDay ? ` · ${chosenDay.short}` : ''}
                  </span>
                </dt>
                <dd className="font-bold tabular-nums text-santa-night">
                  {deliveryFee === null ? '…' : deliveryFee === 0 ? 'Free' : formatKsh(deliveryFee)}
                </dd>
              </div>
              {quoteMatches && quote!.pricing.walletCreditAppliedKes > 0 ? (
                <div className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="text-santa-charcoal/80">Your Snack Quest credit</dt>
                  <dd className="font-bold tabular-nums text-santa-night">−{formatKsh(quote!.pricing.walletCreditAppliedKes)}</dd>
                </div>
              ) : null}
              <div className="flex items-baseline justify-between gap-4 pt-3">
                <dt className="text-lg font-extrabold text-santa-night">Total to pay</dt>
                <dd className="font-display text-2xl tabular-nums text-santa-orange-strong">{total === null ? '…' : formatKsh(total)}</dd>
              </div>
            </dl>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border-2 border-santa-kraft/25 p-4">
                <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-santa-purple">For</p>
                <p className="mt-1 font-bold text-santa-night">{recipientName.trim()}</p>
                <p className="text-sm text-santa-charcoal/70">{recipientPhone.trim() || 'Your number'}</p>
                <button type="button" onClick={() => goTo(1)} className="mt-2 text-sm font-bold text-santa-purple underline-offset-4 hover:underline">
                  Edit
                </button>
              </div>
              <div className="rounded-2xl border-2 border-santa-kraft/25 p-4">
                <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-santa-purple">
                  {chosenDay ? `Arrives ${chosenDay.label}` : 'Delivered to'}
                </p>
                <p className="mt-1 font-bold text-santa-night">
                  {deliveryMethod === 'door' ? addressText.trim() : station?.name}
                </p>
                <p className="text-sm text-santa-charcoal/70">
                  {deliveryMethod === 'door' ? [estate.trim(), instructions.trim()].filter(Boolean).join(' · ') || 'Door delivery' : 'Pickup point'}
                </p>
                <button type="button" onClick={() => goTo(3)} className="mt-2 text-sm font-bold text-santa-purple underline-offset-4 hover:underline">
                  Edit
                </button>
              </div>
            </div>

            {message.trim() ? (
              <GiftCardPreview message={message} recipientName={recipientName} senderName={customerName} />
            ) : (
              <p className="text-sm text-santa-charcoal/70">
                No card message.{' '}
                <button type="button" onClick={() => goTo(1)} className="font-bold text-santa-purple underline-offset-4 hover:underline">
                  Add one
                </button>
              </p>
            )}

            {submitError ? (
              <p role="alert" className="rounded-2xl bg-santa-orange/10 p-4 text-sm font-semibold text-santa-orange-strong">
                {submitError}
              </p>
            ) : null}

            <button type="button" onClick={pay} disabled={submitting || total === null} className={cn(santaPrimaryCta, 'w-full')}>
              {submitting ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Lock aria-hidden="true" />}
              {submitting ? (
                'Sending the M-Pesa prompt…'
              ) : total === null ? (
                'Working out delivery…'
              ) : (
                <span>
                  Pay <span className="whitespace-nowrap">{formatKsh(total)}</span> with{' '}
                  <span className="whitespace-nowrap">M-Pesa</span>
                </span>
              )}
            </button>
            <p className="text-center text-sm text-santa-charcoal/65">
              An M-Pesa prompt goes to {phone.trim() || 'your phone'}. Your place among the {allocation} is confirmed
              once the payment goes through. {remaining} left right now.
            </p>
          </div>
        ) : null}

        {step < 4 ? (
          <div className="mt-8 flex items-center gap-3">
            {step > 0 ? (
              <button
                type="button"
                onClick={() => goTo((step - 1) as Step)}
                className="inline-flex min-h-12 items-center gap-2 rounded-full px-4 font-bold text-santa-night hover:bg-santa-cream focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-santa-purple/30"
              >
                <ArrowLeft aria-hidden="true" className="size-5" />
                Back
              </button>
            ) : null}
            <button type="button" onClick={next} className={cn(santaPrimaryCta, 'ml-auto flex-1 sm:flex-none')}>
              Continue
              <ArrowRight aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => goTo(3)}
            className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-full px-4 font-bold text-santa-night hover:bg-santa-cream"
          >
            <ArrowLeft aria-hidden="true" className="size-5" />
            Back
          </button>
        )}
      </div>
    </div>
  );
}
