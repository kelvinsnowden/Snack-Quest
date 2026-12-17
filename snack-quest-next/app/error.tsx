'use client';

import { SiteErrorFallback } from '@/components/errors/SiteErrorFallback';

/**
 * The site-wide error boundary. It sits inside the root layout and
 * wraps every nested layout, so it also catches a failure in
 * `app/(marketing)/layout.tsx` itself, which no error file inside
 * `(marketing)` could (an error file never wraps the layout beside it).
 *
 * Areas with their own boundary (Admin, the Creator Portal) keep it for
 * failures inside their pages; this one catches the rest.
 */
export default function RootError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return <SiteErrorFallback error={error} onRetry={retry} />;
}
