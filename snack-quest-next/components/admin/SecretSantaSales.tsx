'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { SecretSantaSalesSummary } from '@/services/secretSantaService';

/**
 * The Secret Santa count, and the paid boxes sold outside the website
 * (§ Christmas pre-order campaign).
 *
 * The number entered is a running total, not today's sales: saving the
 * same total twice changes nothing, and a mistake is fixed by typing the
 * right total.
 */

function formatEat(ms: number): string {
  return new Intl.DateTimeFormat('en-KE', {
    timeZone: 'Africa/Nairobi',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(ms);
}

function Stat({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div className="border-border flex flex-col gap-1 rounded-lg border p-4">
      <p className="text-muted-foreground text-caption">{label}</p>
      <p className="text-foreground text-2xl font-bold tabular-nums">{value}</p>
      <p className="text-muted-foreground text-caption">{hint}</p>
    </div>
  );
}

export function SecretSantaSales({ initialSummary }: { initialSummary: SecretSantaSalesSummary }) {
  const [summary, setSummary] = useState(initialSummary);
  const [value, setValue] = useState(String(initialSummary.soldElsewhere));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const max = Math.max(0, summary.allocation - summary.paidOnWebsite);
  const typed = value.trim() === '' ? null : Number(value);
  const valid = typed !== null && Number.isInteger(typed) && typed >= 0 && typed <= max;
  const unchanged = valid && typed === summary.soldElsewhere;
  const previewLeft = valid ? summary.allocation - summary.paidOnWebsite - typed : null;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaved(false);
    if (!valid) {
      setError(`Enter a whole number from 0 to ${max}.`);
      return;
    }
    setBusy(true);
    try {
      const response = await fetch('/api/admin/secret-santa', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ soldElsewhere: typed }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        summary?: SecretSantaSalesSummary;
        error?: string;
      };
      if (!response.ok || !payload.summary) {
        setError(payload.error ?? 'Could not save that number. Try again.');
        return;
      }
      setSummary(payload.summary);
      setValue(String(payload.summary.soldElsewhere));
      setSaved(true);
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Left on the page" value={summary.remaining} hint={`of ${summary.allocation}`} />
        <Stat label="Paid on the website" value={summary.paidOnWebsite} hint="Counted automatically" />
        <Stat label="Sold elsewhere" value={summary.soldElsewhere} hint="Entered below" />
        <Stat label="Paying right now" value={summary.payingNow} hint="Waiting on M-Pesa, not counted yet" />
      </div>

      <form onSubmit={save} noValidate className="border-border flex flex-col gap-4 rounded-lg border p-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ss-sold-elsewhere">Boxes sold and paid for outside the website</Label>
          <p id="ss-sold-elsewhere-help" className="text-muted-foreground text-sm">
            WhatsApp, Instagram, in person. Enter the total so far, not just today’s, and only boxes
            that are paid for. Website orders are already counted, so leave them out.
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <Input
              id="ss-sold-elsewhere"
              aria-describedby="ss-sold-elsewhere-help ss-sold-elsewhere-preview"
              aria-invalid={error ? true : undefined}
              className="w-28 tabular-nums"
              inputMode="numeric"
              type="number"
              min={0}
              max={max}
              step={1}
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
                setSaved(false);
                setError(null);
              }}
            />
            <Button type="submit" disabled={busy || unchanged}>
              {busy ? 'Saving…' : 'Save'}
            </Button>
          </div>
          <p id="ss-sold-elsewhere-preview" className="text-muted-foreground text-sm" aria-live="polite">
            {previewLeft === null
              ? `At most ${max}: the places not already paid for on the website.`
              : unchanged
                ? `The page shows ${previewLeft} of ${summary.allocation} left.`
                : `Once saved, the page shows ${previewLeft} of ${summary.allocation} left.`}
          </p>
        </div>

        {error ? (
          <p role="alert" className="text-danger text-sm">
            {error}
          </p>
        ) : null}
        {saved ? (
          <p role="status" className="text-success text-sm">
            Saved. The Secret Santa page updates within a few seconds.
          </p>
        ) : null}
        {summary.soldElsewhereUpdatedAtMs !== null ? (
          <p className="text-muted-foreground text-caption" suppressHydrationWarning>
            Last changed {formatEat(summary.soldElsewhereUpdatedAtMs)} (Nairobi time). Every change is in the audit log.
          </p>
        ) : null}
      </form>
    </div>
  );
}
