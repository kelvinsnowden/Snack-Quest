'use client';

import { useEffect, useSyncExternalStore } from 'react';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { MessageCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { WHATSAPP_CTA_NUMBER } from '@/lib/config/whatsapp';
import { SECRET_SANTA_DEADLINE_LABEL, SECRET_SANTA_DEADLINE_MS } from '@/lib/campaigns/secretSanta';
import { resolvePortal } from '@/lib/routing/subdomain';

/**
 * What a page shows when it cannot render at all (§ site-wide fallback).
 *
 * Before this existed, a failure the page could not recover from (the
 * database refusing every read once the day's quota ran out, in the
 * outage that prompted it) gave visitors Next's bare "Application
 * error" screen: no brand, no way to buy, nothing to try. This keeps a
 * way to order open while the site itself cannot take one.
 *
 * It must not depend on anything that can be down when it shows: no
 * database reads, no server data. Everything here is a constant in the
 * bundle (the WhatsApp number, the campaign deadline).
 *
 * Customers get a way to order on WhatsApp; staff areas get a plain
 * "try again" with the error's reference, which matches the server log.
 */

/** App areas that are for staff, partners or creators, not shoppers. */
const STAFF_PATH_PREFIXES = [
  '/admin',
  '/agent',
  '/api-docs',
  '/creator',
  '/finance',
  '/invest',
  '/machine',
  '/own',
  '/partner',
  '/warehouse',
];

function isStaffPath(pathname: string): boolean {
  return STAFF_PATH_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/** Browser-only values below never change while the page is open. */
function subscribeToNothing(): () => void {
  return () => {};
}

function whatsAppHref(message: string): string {
  return `https://wa.me/${WHATSAPP_CTA_NUMBER}?text=${encodeURIComponent(message)}`;
}

export function SiteErrorFallback({
  error,
  onRetry,
}: {
  error: Error & { digest?: string };
  onRetry: () => void;
}) {
  const pathname = usePathname() ?? '/';
  // A portal host (admin., creators.) shows its own paths at `/`, so the
  // path alone can't tell a staff page from the shop's home page.
  const onPortalHost = useSyncExternalStore(
    subscribeToNothing,
    () => resolvePortal(window.location.host) !== 'marketing',
    () => false,
  );
  // Read from the clock, not the database, so it still works when the
  // database is what failed. The server's answer assumes "open": this
  // page only renders on the server for the few days the campaign runs.
  const preordersOpen = useSyncExternalStore(
    subscribeToNothing,
    () => Date.now() < SECRET_SANTA_DEADLINE_MS,
    () => true,
  );

  useEffect(() => {
    // The server logs the real error; this puts it in the browser
    // console too, for whoever is looking at the broken page.
    console.error('Page failed to render:', error);
  }, [error]);

  const forStaff = onPortalHost || isStaffPath(pathname);

  if (forStaff) {
    return (
      <main className="bg-background flex min-h-screen items-center justify-center px-4 py-12">
        <div className="flex w-full max-w-md flex-col items-center gap-6 text-center">
          <Image src="/logo.png" alt="Snack Quest" width={48} height={48} className="size-12 rounded-xl" />
          <div>
            <h1 className="text-foreground text-2xl font-semibold tracking-tight">This page couldn’t load</h1>
            <p className="text-muted-foreground mt-2 text-sm text-pretty">
              Something went wrong on our side, often the database not responding. Try again in a few
              minutes.
            </p>
          </div>
          <Button type="button" onClick={onRetry} size="lg">
            <RefreshCw aria-hidden="true" />
            Try again
          </Button>
          {error.digest ? (
            <p className="text-muted-foreground text-xs">
              Reference: <span className="font-mono">{error.digest}</span>
            </p>
          ) : null}
        </div>
      </main>
    );
  }

  return (
    <main className="bg-background flex min-h-screen items-center justify-center px-4 py-12">
      <div className="flex w-full max-w-md flex-col items-center gap-6 text-center">
        <Image src="/logo.png" alt="Snack Quest" width={56} height={56} className="size-14 rounded-2xl" />

        {preordersOpen ? (
          <p className="bg-santa-lime text-santa-charcoal rounded-full px-3 py-1.5 text-xs font-bold tracking-wide uppercase">
            🎄 Secret Santa pre-orders are open
          </p>
        ) : null}

        <div>
          <h1 className="font-display text-foreground text-4xl leading-none uppercase sm:text-5xl">
            We’re making an update.
          </h1>
          <p className="text-foreground/75 mt-4 text-base text-pretty">
            {preordersOpen
              ? 'The site is getting a quick update and will be back shortly. You can still pre-order your Secret Santa box on WhatsApp in the meantime.'
              : 'The site is getting a quick update and will be back shortly. Message us on WhatsApp if you need anything in the meantime.'}
          </p>
        </div>

        <div className="flex w-full flex-col gap-3">
          <Button asChild size="lg" className="w-full rounded-full">
            <a
              href={whatsAppHref(
                preordersOpen
                  ? 'Hi! I’d like to pre-order a Secret Santa box 🎄'
                  : 'Hi! I have a question about Snack Quest.',
              )}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle aria-hidden="true" />
              {preordersOpen ? 'Pre-order on WhatsApp' : 'Message us on WhatsApp'}
            </a>
          </Button>
          <Button type="button" variant="outline" size="lg" onClick={onRetry} className="w-full rounded-full">
            <RefreshCw aria-hidden="true" />
            Try again
          </Button>
        </div>

        {preordersOpen ? (
          <p className="text-muted-foreground text-sm text-balance">Pre-orders close {SECRET_SANTA_DEADLINE_LABEL}.</p>
        ) : null}
      </div>
    </main>
  );
}
