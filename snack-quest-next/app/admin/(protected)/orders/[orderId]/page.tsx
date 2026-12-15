import type { Metadata } from 'next';
import type { ManualPaymentMethod } from '@/types';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { serviceLevelLabel } from '@/lib/delivery/deliveryPricing';
import { formatScheduledDate } from '@/lib/delivery/format';
import { requireStaffSession } from '@/lib/auth/session';
import { hasPermission } from '@/lib/auth/permissions';
import { CorrectManualPaymentDialog } from '@/components/admin/CorrectManualPaymentDialog';
import { orderRepository } from '@/repositories/orderRepository';
import { packageRepository } from '@/repositories/packageRepository';
import { ChangeOrderBoxDialog } from '@/components/admin/ChangeOrderBoxDialog';
import { SendConfirmationSmsButton } from '@/components/admin/SendConfirmationSmsButton';
import { OrderAttributionCard } from '@/components/admin/OrderAttributionCard';
import { RecordCostsForm } from '@/components/warehouse/RecordCostsForm';
import { analyticsEventRepository } from '@/repositories/analyticsEventRepository';
import { paymentIntentRepository } from '@/repositories/paymentIntentRepository';
import { webhookEventRepository } from '@/repositories/webhookEventRepository';
import {
  confirmationSourceOf,
  CONFIRMATION_SOURCE_LABELS,
} from '@/lib/payments/confirmationSource';
import type { ConversionAttribution } from '@/types';
import { CollectPaymentButton } from '@/components/warehouse/CollectPaymentButton';
import { outboundMessageRepository } from '@/repositories/outboundMessageRepository';
import { shipmentRepository } from '@/repositories/shipmentRepository';
import { refundRepository } from '@/repositories/refundRepository';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { isOrderBatchable } from '@/lib/fulfillmentBatches/eligibility';
import { OrderPackingList } from '@/components/warehouse/OrderPackingList';
import { OrderStatusBadge } from '@/components/admin/OrderStatusBadge';
import { OrderStatusActions } from '@/components/admin/OrderStatusActions';
import { RefundActions } from '@/components/admin/RefundActions';
import { RefundStatusBadge } from '@/components/admin/RefundStatusBadge';
import { formatDateTime, formatKes, formatOrderNumber } from '@/lib/orders/format';
import { orderBoxSummary, orderLines } from '@/types/checkoutLine';

export const metadata: Metadata = { title: 'Order detail' };

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium text-foreground">{value}</span>
    </div>
  );
}

/** Mirrors `ManualPaymentMethod` — kept here rather than imported so this display copy reads for a human, not for a database. */
const MANUAL_PAYMENT_LABELS: Record<ManualPaymentMethod, string> = {
  cash: 'Cash',
  mpesa_manual: 'M-Pesa (sent by customer)',
  bank_transfer: 'Bank transfer',
};

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const session = await requireStaffSession();
  const { orderId } = await params;

  const order = await orderRepository.findById(orderId);
  if (!order || order.businessId !== session.businessId) {
    notFound();
  }

  /*
   * What this browser did on the way to buying (§ close the loop:
   * ad-conversion attribution). Only for an order that carries a
   * visitor id — every order placed before that was captured has none,
   * and querying for `undefined` would return the wrong visitor's
   * journey rather than nothing.
   */
  const attribution = (order.attribution ?? null) as ConversionAttribution | null;
  const journeyPromise = attribution?.visitorId
    ? analyticsEventRepository
        .listByVisitor(order.businessId, attribution.visitorId)
        /*
         * Degrades to "no journey recorded" rather than taking the
         * page down with it. This query needs a composite index that
         * is deployed by hand — nothing in CI does it — so the window
         * between shipping the code and running that deploy would
         * otherwise turn every order detail page into a crash, and
         * only for orders new enough to carry a visitor id. The rest
         * of this page is what somebody opens it for.
         */
        .catch(() => [])
    : Promise.resolve([]);

  /*
   * How this payment was actually confirmed (§ was the callback ever
   * received). Best-effort: it is diagnostic, and an order page must
   * not fail because a webhook lookup did.
   */
  const confirmationSourcePromise = order.payment?.manualPayment
    ? Promise.resolve('manual' as const)
    : paymentIntentRepository
        .listCheckoutRequestIds(order.payment.paymentIntentId)
        .then(async (ids) => {
          for (const id of ids) {
            const event = await webhookEventRepository.findByProviderEventId(
              order.businessId,
              'daraja',
              id,
            );
            if (event) {
              return confirmationSourceOf(event);
            }
          }
          return 'unknown' as const;
        })
        .catch(() => 'unknown' as const);

  const [items, shipment, refunds, boxes, confirmationSms, journey, confirmationSource] = await Promise.all([
    orderRepository.listItems(orderId),
    shipmentRepository.findByOrderId(orderId),
    refundRepository.listByOrderId(session.businessId, orderId),
    // Only needed for the super-admin box-correction control; an empty
    // list just hides it rather than failing the page.
    packageRepository.listActive(session.businessId).catch(() => []),
    // Whether the confirmation text has already gone out — the send is
    // deduped on this exact id, so its presence is the whole answer.
    outboundMessageRepository.findById(`sms:order-confirmed:${orderId}`).catch(() => null),
    journeyPromise,
    confirmationSourcePromise,
  ]);

  const { customer, delivery, payment, pricing, product, gift } = order;

  /*
   * Whether this order had any snacks chosen for it at all. Which
   * snacks, and which box each belongs to, is `OrderPackingList`'s
   * problem — including the order written before picks moved onto the
   * line, which carries them at the top of `product`.
   */
  const hasPicks =
    orderLines(product).some((line) => line.guaranteedPicks?.length) ||
    Boolean(product.guaranteedPicks?.length);
  const canInitiateRefund =
    order.status === 'refund_requested' &&
    !refunds.some(({ data }) => data.status === 'processing' || data.status === 'succeeded');

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href="/admin/orders"
            className="mb-2 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Orders
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
              {order.orderNumber !== undefined ? formatOrderNumber(order.orderNumber) : orderBoxSummary(product)}
            </h1>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {orderBoxSummary(product)} · Placed {formatDateTime(order.createdAt)}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <OrderStatusActions orderId={orderId} status={order.status} />
          {canInitiateRefund ? <RefundActions orderId={orderId} /> : null}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/*
          Its own card, above the buyer's, because on a gift order it
          answers the question staff actually have first: who is at the
          address. The Customer card below still says who paid, which is
          a different person and a different question.
        */}
        {gift ? (
          <Card>
            <CardHeader>
              <CardTitle>Gift 🎁</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              <DetailRow label="Deliver to" value={gift.recipientName} />
              <DetailRow
                label="Recipient phone"
                value={<span className="tabular-nums">{gift.recipientPhone}</span>}
              />
              {/* Line breaks preserved: a two-line note is two lines on the card a packer writes. */}
              <DetailRow
                label="Note to pack"
                value={
                  gift.message ? (
                    <span className="whitespace-pre-line">{gift.message}</span>
                  ) : (
                    'No note'
                  )
                }
              />
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>{gift ? 'Bought by' : 'Customer'}</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            <DetailRow label="Name" value={customer.customerName || 'Guest'} />
            <DetailRow label="Phone number" value={<span className="tabular-nums">{customer.phoneNumber}</span>} />
            {/* Only when there is one — the field is optional at checkout and absent on every WhatsApp order, so an empty "Email —" row would be noise on most orders. */}
            {customer.email ? (
              <DetailRow
                label="Email"
                value={
                  <a href={`mailto:${customer.email}`} className="text-primary hover:underline">
                    {customer.email}
                  </a>
                }
              />
            ) : null}
            <DetailRow label="County" value={customer.county} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payment</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {/*
              Money still owed (§ pay on delivery). First in the card
              and stated as an amount, because on an unpaid order it is
              the only line anyone is looking for — and the prompt to
              collect it sits right here rather than on another screen.
            */}
            {payment.dueOnDelivery ? (
              <div className="flex flex-col gap-3 py-3">
                <p className="text-warning text-sm font-semibold">
                  Unpaid — {formatKes(pricing.totalKes)} due on delivery
                </p>
                <CollectPaymentButton
                  orderId={orderId}
                  amountKes={pricing.totalKes}
                  phoneNumber={customer.phoneNumber}
                />
              </div>
            ) : null}
            <DetailRow
              label="M-Pesa receipt"
              value={<span className="tabular-nums">{payment.mpesaReceiptNumber ?? '—'}</span>}
            />
            {/*
              Whether Safaricom's callback actually reached us
              (§ was the callback ever received). An order existing
              does not prove it: the recovery sweep asks Safaricom what
              happened when no callback arrives, and it settling the
              payment is exactly what hides the callback being broken.
            */}
            <DetailRow
              label="Confirmed by"
              value={
                confirmationSource === 'recovery_query' ? (
                  <span className="text-warning font-medium">
                    {CONFIRMATION_SOURCE_LABELS[confirmationSource]}
                  </span>
                ) : (
                  <span className="text-muted-foreground">
                    {CONFIRMATION_SOURCE_LABELS[confirmationSource]}
                  </span>
                )
              }
            />
            {/*
              An order settled outside Daraja says so plainly, and says
              who vouched for it. Without this the Payment card would
              show an em-dash receipt and look like a Daraja payment
              that lost its callback — the one confusion that matters
              when the books are being checked.
            */}
            {payment.manualPayment ? (
              <>
                <DetailRow
                  label="Recorded as paid"
                  value={
                    <span className="text-warning font-medium">
                      {MANUAL_PAYMENT_LABELS[payment.manualPayment.method]}
                      {payment.manualPayment.reference ? ` · ${payment.manualPayment.reference}` : ''}
                    </span>
                  }
                />
                <DetailRow label="Recorded by" value={payment.manualPayment.recordedByName} />
                {payment.manualPayment.note ? (
                  <DetailRow label="Note" value={payment.manualPayment.note} />
                ) : null}
                {/*
                  Shown whenever it exists. A corrected record that
                  looks identical to one entered right the first time
                  is the thing that makes books untrustworthy — anyone
                  checking these figures should be able to see that a
                  human changed them, and who.
                */}
                {payment.manualPayment.correctedByName ? (
                  <DetailRow
                    label="Corrected by"
                    value={
                      <span className="text-muted-foreground">
                        {payment.manualPayment.correctedByName}
                        {payment.manualPayment.correctedAt
                          ? ` · ${formatDateTime(payment.manualPayment.correctedAt)}`
                          : ''}
                      </span>
                    }
                  />
                ) : null}
              </>
            ) : null}
            <DetailRow label="Payment intent" value={<span className="text-xs tabular-nums">{payment.paymentIntentId}</span>} />
            {/*
              Super admin only, the same gate recording one has: this
              is the one payment whose evidence is a person's word, so
              asserting it and amending it are the same privilege.
            */}
            {/*
              For any order whose automatic confirmation was withheld:
              one recorded by hand, or one a staff member deliberately
              recorded quietly (§ quiet manual orders). Those are
              precisely the orders where this is the only way the
              customer ever gets a confirmation, so the control has to
              be here — and a muted order still gets it, because muting
              suppresses the *automatic* messages, not a staff member
              explicitly choosing to send one now.
            */}
            {payment.manualPayment || order.customerNotificationsMuted ? (
              <SendConfirmationSmsButton
                orderId={orderId}
                alreadySent={confirmationSms !== null}
                phoneNumber={customer.phoneNumber}
              />
            ) : null}
            {order.customerNotificationsMuted ? (
              <p className="border-border bg-surface text-muted-foreground rounded-lg border p-3 text-sm">
                This order was recorded without telling the customer, so no confirmation and no
                dispatch text have been sent. Use the button above to send the confirmation by
                hand if they should get one after all.
              </p>
            ) : null}
            {payment.manualPayment && hasPermission(session, 'payments.record_manual') ? (
              <CorrectManualPaymentDialog
                orderId={orderId}
                currentMethod={payment.manualPayment.method}
                currentReference={payment.manualPayment.reference}
                currentNote={payment.manualPayment.note}
              />
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Delivery</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            <DetailRow label="Method" value={delivery.method === 'pickup' ? 'Pickup station' : 'Door delivery'} />
            {/*
              Which promise this order carries. A same-day order has a
              clock on it that a next-day one does not, and that is the
              first thing worth knowing when deciding what to pack now.
              Orders placed before this was recorded say so, rather than
              being shown as next-day.
            */}
            {delivery.method === 'door' ? (
              <DetailRow
                label="Speed"
                value={serviceLevelLabel(delivery.serviceLevel) ?? 'Not recorded'}
              />
            ) : null}
            {delivery.scheduledDate ? (
              <DetailRow label="Deliver on" value={<span className="font-semibold">{formatScheduledDate(delivery.scheduledDate)}</span>} />
            ) : null}
            <DetailRow label="Provider" value={<span className="capitalize">{delivery.provider}</span>} />
            <DetailRow label="Status" value={<span className="capitalize">{delivery.status.replace(/_/g, ' ')}</span>} />
            {/*
              An on-delivery fee is money that has not been received
              yet, and this row is where anyone chasing an order looks.
              Showing it identically to a prepaid one would read as
              "already collected". A waived one says so outright, so a
              zero here does not look like missing data.
            */}
            <DetailRow
              label="Fee"
              value={
                delivery.feeCollection === 'on_delivery' ? (
                  <span className="text-warning font-medium">
                    {formatKes(delivery.feeKes)} — collect on delivery
                  </span>
                ) : delivery.feeCollection === 'waived' ? (
                  <span className="text-muted-foreground">Not charged</span>
                ) : (
                  formatKes(delivery.feeKes)
                )
              }
            />
            {delivery.method === 'pickup' ? (
              <DetailRow label="Pickup station" value={delivery.pickupStationName ?? '—'} />
            ) : (
              <>
                <DetailRow label="Address" value={delivery.addressText ?? '—'} />
                <DetailRow label="Landmark" value={delivery.landmark ?? '—'} />
                <DetailRow label="Contact phone" value={delivery.contactPhone ?? '—'} />
              </>
            )}
            {delivery.trackingUrl ? (
              <DetailRow
                label="Tracking"
                value={
                  <a href={delivery.trackingUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                    View
                  </a>
                }
              />
            ) : null}
            {shipment ? (
              <DetailRow label="Shipment status" value={<span className="capitalize">{shipment.data.status.replace(/_/g, ' ')}</span>} />
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pricing</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            <DetailRow label="Subtotal" value={formatKes(pricing.subtotalKes)} />
            <DetailRow label="Discount" value={`-${formatKes(pricing.discountKes)}`} />
            <DetailRow label="Delivery fee" value={formatKes(pricing.deliveryFeeKes)} />
            <DetailRow label="Credits used" value={`-${formatKes(pricing.creditsUsedKes)}`} />
            <DetailRow label="Total" value={<span className="text-base">{formatKes(pricing.totalKes)}</span>} />
            {/*
              Only when the two disagree, which only happens after the
              box on a paid order was changed. Its absence is the
              normal case and means "paid exactly the total".
            */}
            {typeof pricing.amountPaidKes === 'number' && pricing.amountPaidKes !== pricing.totalKes ? (
              <>
                <DetailRow label="Actually paid" value={formatKes(pricing.amountPaidKes)} />
                <DetailRow
                  label={pricing.amountPaidKes < pricing.totalKes ? 'Customer owes' : 'Refund due'}
                  value={
                    <span className="text-warning font-medium">
                      {formatKes(Math.abs(pricing.amountPaidKes - pricing.totalKes))}
                    </span>
                  }
                />
              </>
            ) : null}
            {hasPermission(session, 'orders.contents.edit') && boxes.length > 0 ? (
              <ChangeOrderBoxDialog
                orderId={orderId}
                boxes={boxes.map(({ id, data }) => ({ id, name: data.name, priceKes: data.priceKes }))}
                currentPackageId={product.packageId}
                currentQuantity={items.reduce((sum, item) => sum + item.quantity, 0) || 1}
                amountPaidKes={pricing.amountPaidKes ?? pricing.totalKes}
                deliveryFeeKes={pricing.deliveryFeeKes}
                discountKes={pricing.discountKes}
                creditsUsedKes={pricing.creditsUsedKes}
              />
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/*
        What this box cost, on the order itself (§ fulfilment records
        the real cost). The warehouse queue's own box disappears when
        the order is delivered, so this is where a figure gets
        corrected — or entered at all, for an order somebody finished
        before anyone thought about the cost.
      */}
      <Card>
        <CardHeader>
          <CardTitle>What this cost to fulfil</CardTitle>
        </CardHeader>
        <CardContent>
          <RecordCostsForm
            orderId={orderId}
            revenueKes={pricing.totalKes}
            existing={
              order.costs
                ? {
                    goodsCostKes: order.costs.goodsCostKes,
                    otherCostKes: order.costs.otherCostKes,
                    note: order.costs.note,
                  }
                : null
            }
          />
          {order.costs ? (
            <p className="text-muted-foreground mt-3 text-caption">
              Last entered by {order.costs.recordedByName}.
            </p>
          ) : null}
        </CardContent>
      </Card>

      <OrderAttributionCard
        attribution={attribution}
        referralLinkId={order.referralLinkId ?? null}
        journey={journey}
      />

      {/*
        The packing list's whole point (§ Premium: choose 5, discover
        the rest). Stated as a floor rather than the contents — the
        rest of the box is still curated, and a packer reading this as
        "the box contains these five" would ship a worse box.

        Read off the lines rather than the order, because an order can
        now hold two boxes that each had snacks chosen for them, and
        one list would send five of them into the wrong box. The order
        that predates per-line picks has none on its lines, so its own
        list is used and it renders exactly as it always did.
      */}
      {/*
        The packing list's whole point (§ Premium: choose 5, discover
        the rest), and the same component the warehouse packs from.

        It used to be a list of names here. That is close to useless
        for this catalogue: it is imported, so a snack's name in the
        system is whatever shorthand the buyer typed — "D 2", "SK 12",
        "N17" — and nobody can identify a packet from that. The photo
        is the thing that says which snack this is, so admin now sees
        exactly what the packer sees rather than a worse version of it.
      */}
      {hasPicks ? <OrderPackingList product={product} size="large" /> : null}

      {items.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Items</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {items.map((item, index) => (
              <DetailRow
                key={`${item.packageId}-${index}`}
                label={`${item.packageLabel} × ${item.quantity}`}
                value={formatKes(item.unitCostKes * item.quantity)}
              />
            ))}
          </CardContent>
        </Card>
      ) : null}

      {refunds.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Refunds</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {refunds.map(({ id, data }) => (
              <div key={id} className="flex items-baseline justify-between gap-4 py-2 text-sm">
                <div>
                  <RefundStatusBadge status={data.status} />
                  <span className="ml-2 text-muted-foreground">{formatDateTime(data.createdAt)}</span>
                </div>
                <span className="font-medium tabular-nums text-foreground">{formatKes(data.amountKes)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {order.fulfillment ? (
        <Card>
          <CardHeader>
            <CardTitle>Fulfillment</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            <DetailRow
              label="Batch"
              value={
                <Link href={`/admin/fulfillment-batches/${order.fulfillmentBatchId}`} className="text-primary hover:underline">
                  View batch
                </Link>
              }
            />
            <DetailRow label="Allocated cost" value={formatKes(order.fulfillment.allocatedCostKes)} />
            <DetailRow
              label="Estimated profit"
              value={
                <span className={order.fulfillment.estimatedProfitKes < 0 ? 'text-danger' : undefined}>
                  {formatKes(order.fulfillment.estimatedProfitKes)}
                </span>
              }
            />
          </CardContent>
        </Card>
      ) : isOrderBatchable(order.status, order.fulfillmentBatchId) ? (
        <Card>
          <CardHeader>
            <CardTitle>Fulfillment</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 pt-0">
            {/* Silence here used to read as "no cost", which is the one
                thing it never means — this order's revenue is counted
                but nothing has been spent against it on paper yet. */}
            <p className="text-sm text-muted-foreground">
              No shopping trip has been costed against this order yet, so its profit is unknown — not zero. It
              appears under uncosted orders in Finance until a batch covers it.
            </p>
            <div>
              <Button asChild size="sm" variant="outline">
                <Link href="/admin/fulfillment-batches/new">Record a batch</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {order.statusReason ? (
        <Card>
          <CardHeader>
            <CardTitle>Latest status note</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-foreground">{order.statusReason}</p>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
