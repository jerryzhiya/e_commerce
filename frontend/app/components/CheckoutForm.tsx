"use client";

import React, { useState } from "react";
import { useForm } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  estimateNigerianDeliveryFee,
  formatNgn,
  orderKeys,
  submitOrder,
  type BagCheckoutItem,
  type DeliveryZone,
  type OrderDTO,
  type PaymentMethod,
} from "../lib/orders.api";
import { useAccountGate } from "../context/AccountGateContext";

const NIGERIAN_STATES = [
  "Lagos",
  "FCT - Abuja",
  "Rivers",
  "Ogun",
  "Oyo",
  "Anambra",
  "Delta",
  "Edo",
  "Enugu",
  "Kano",
  "Kaduna",
  "Imo",
  "Akwa Ibom",
  "Cross River",
  "Kwara",
  "Osun",
  "Ondo",
  "Plateau",
  "Other Nigerian State",
];

interface CheckoutFormProps {
  items: BagCheckoutItem[];
  onOrderSuccess?: (order: OrderDTO) => void;
  onBackToBag?: () => void;
}

export function CheckoutForm({
  items,
  onOrderSuccess,
  onBackToBag,
}: CheckoutFormProps) {
  const queryClient = useQueryClient();
  const { user, requireAccountAction } = useAccountGate();
  const [confirmedOrder, setConfirmedOrder] = useState<OrderDTO | null>(null);

  const subtotalNgn = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );

  const createOrderMutation = useMutation({
    mutationFn: submitOrder,
    onSuccess: async (order) => {
      setConfirmedOrder(order);
      await queryClient.invalidateQueries({ queryKey: orderKeys.my() });
      await queryClient.invalidateQueries({ queryKey: ["products"] });
      onOrderSuccess?.(order);
    },
  });

  const form = useForm({
    defaultValues: {
      fullName: user?.fullName ?? "",
      phone: user?.phone ?? "",
      street: "",
      city: "Victoria Island",
      state: "Lagos",
      zone: "Lagos Mainland & Island" as DeliveryZone,
      paymentMethod: "PAYSTACK_CARD" as PaymentMethod,
      paymentReference: "",
      conciergeNotes: "",
    },
    onSubmit: async ({ value }) => {
      if (items.length === 0) return;

      requireAccountAction(
        async () => {
          await createOrderMutation.mutateAsync({
            items: items.map((item) => ({
              productId: item.productId,
              sku: item.sku,
              size: item.size,
              colorName: item.colorName,
              quantity: item.quantity,
            })),
            deliveryAddress: {
              fullName: value.fullName.trim(),
              phone: value.phone.trim(),
              street: value.street.trim(),
              city: value.city.trim(),
              state: value.state.trim(),
              country: "Nigeria",
              zone: value.zone,
            },
            paymentMethod: value.paymentMethod,
            paymentReference: value.paymentReference.trim() || undefined,
            conciergeNotes: value.conciergeNotes.trim() || undefined,
          });
        },
        {
          mode: "signin",
          reason:
            "Please sign in or create your D & N client account to confirm your order.",
        }
      );
    },
  });

  if (confirmedOrder) {
    return (
      <div className="border border-neutral-800 bg-neutral-950 p-6 text-neutral-100">
        <p className="text-xs uppercase tracking-[0.2em] text-amber-400">
          Order Confirmed · D &amp; N Atelier
        </p>
        <h2 className="mt-2 font-serif text-2xl text-white">
          Reference #{confirmedOrder.orderNumber}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-neutral-300">
          Thank you, <strong>{confirmedOrder.deliveryAddress.fullName}</strong>. Your
          order is now in <strong>{confirmedOrder.fulfillmentStatus}</strong> and
          scheduled for <strong>{confirmedOrder.deliveryAddress.zone}</strong>.
        </p>

        <div className="mt-5 space-y-2 border-y border-neutral-800 py-4 text-xs text-neutral-300">
          <div className="flex justify-between">
            <span>Delivery Destination</span>
            <span className="text-right text-white">
              {confirmedOrder.deliveryAddress.street},{" "}
              {confirmedOrder.deliveryAddress.city},{" "}
              {confirmedOrder.deliveryAddress.state}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Payment Method</span>
            <span className="text-white">{confirmedOrder.paymentMethod}</span>
          </div>
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatNgn(confirmedOrder.subtotalNgn)}</span>
          </div>
          <div className="flex justify-between">
            <span>White-Glove Delivery</span>
            <span>
              {confirmedOrder.deliveryFeeNgn === 0
                ? "Complimentary"
                : formatNgn(confirmedOrder.deliveryFeeNgn)}
            </span>
          </div>
          <div className="flex justify-between pt-2 text-sm font-semibold text-amber-400">
            <span>Total Paid / Due</span>
            <span>{formatNgn(confirmedOrder.totalNgn)}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="border border-neutral-800 bg-neutral-950 p-6 text-neutral-100">
      <div className="mb-6 flex items-center justify-between border-b border-neutral-800 pb-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-amber-400">
            D &amp; N · Secure Nigerian Checkout
          </p>
          <h2 className="mt-1 font-serif text-2xl font-normal text-white">
            Delivery &amp; Payment
          </h2>
        </div>
        {onBackToBag && (
          <button
            type="button"
            onClick={onBackToBag}
            className="border border-neutral-800 px-3 py-1.5 text-xs uppercase tracking-wider text-neutral-300 hover:border-neutral-600 hover:text-white"
          >
            Back to Bag
          </button>
        )}
      </div>

      {createOrderMutation.error && (
        <div
          role="alert"
          className="mb-5 border border-red-500/40 bg-red-950/40 px-4 py-3 text-xs text-red-200"
        >
          {createOrderMutation.error.message}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          void form.handleSubmit();
        }}
        className="space-y-5"
      >
        {/* Recipient Details */}
        <div className="grid gap-4 sm:grid-cols-2">
          <form.Field
            name="fullName"
            validators={{
              onChange: ({ value }) =>
                value.trim().length < 2 ? "Recipient full name is required." : undefined,
            }}
          >
            {(field) => (
              <div>
                <label
                  htmlFor={field.name}
                  className="mb-1 block text-xs uppercase tracking-wider text-neutral-300"
                >
                  Recipient Full Name
                </label>
                <input
                  id={field.name}
                  type="text"
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  placeholder="Chinedu Okafor"
                  className="w-full border border-neutral-800 bg-neutral-900 px-3 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
                {field.state.meta.errors.length > 0 && (
                  <p className="mt-1 text-xs text-red-400">
                    {field.state.meta.errors[0]}
                  </p>
                )}
              </div>
            )}
          </form.Field>

          <form.Field
            name="phone"
            validators={{
              onChange: ({ value }) =>
                value.trim().length < 7
                  ? "Valid Nigerian phone number is required."
                  : undefined,
            }}
          >
            {(field) => (
              <div>
                <label
                  htmlFor={field.name}
                  className="mb-1 block text-xs uppercase tracking-wider text-neutral-300"
                >
                  Phone Number (WhatsApp / Dispatch)
                </label>
                <input
                  id={field.name}
                  type="tel"
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  placeholder="+234 803 123 4567"
                  className="w-full border border-neutral-800 bg-neutral-900 px-3 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
                {field.state.meta.errors.length > 0 && (
                  <p className="mt-1 text-xs text-red-400">
                    {field.state.meta.errors[0]}
                  </p>
                )}
              </div>
            )}
          </form.Field>
        </div>

        {/* Nigerian Delivery Zone */}
        <form.Field name="zone">
          {(field) => (
            <div>
              <label className="mb-2 block text-xs uppercase tracking-wider text-neutral-300">
                Nigerian Delivery Zone
              </label>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {(
                  [
                    {
                      zone: "Lagos Mainland & Island",
                      eta: "Same-day / Next-day",
                      note: subtotalNgn >= 250_000 ? "Complimentary" : "₦5,000",
                    },
                    {
                      zone: "Abuja (FCT)",
                      eta: "24–48 hrs air courier",
                      note: "₦10,000",
                    },
                    {
                      zone: "Nationwide Express",
                      eta: "2–4 business days",
                      note: "₦15,000",
                    },
                  ] as const
                ).map((option) => {
                  const selected = field.state.value === option.zone;
                  return (
                    <button
                      key={option.zone}
                      type="button"
                      onClick={() => {
                        field.handleChange(option.zone);
                        if (option.zone === "Lagos Mainland & Island") {
                          form.setFieldValue("state", "Lagos");
                        } else if (option.zone === "Abuja (FCT)") {
                          form.setFieldValue("state", "FCT - Abuja");
                        }
                      }}
                      className={`border p-3 text-left transition ${
                        selected
                          ? "border-amber-400 bg-neutral-900 text-white"
                          : "border-neutral-800 bg-neutral-900/50 text-neutral-300 hover:border-neutral-700"
                      }`}
                    >
                      <div className="text-xs font-semibold">{option.zone}</div>
                      <div className="mt-1 text-[11px] text-neutral-400">
                        {option.eta}
                      </div>
                      <div className="mt-1.5 text-xs font-medium text-amber-400">
                        {option.note}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </form.Field>

        {/* Street Address, City, State */}
        <form.Field
          name="street"
          validators={{
            onChange: ({ value }) =>
              value.trim().length < 4 ? "Enter your street address." : undefined,
          }}
        >
          {(field) => (
            <div>
              <label
                htmlFor={field.name}
                className="mb-1 block text-xs uppercase tracking-wider text-neutral-300"
              >
                Street Address &amp; Landmark
              </label>
              <input
                id={field.name}
                type="text"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value)}
                placeholder="14 Adeola Odeku Street, Victoria Island"
                className="w-full border border-neutral-800 bg-neutral-900 px-3 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
              {field.state.meta.errors.length > 0 && (
                <p className="mt-1 text-xs text-red-400">
                  {field.state.meta.errors[0]}
                </p>
              )}
            </div>
          )}
        </form.Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <form.Field
            name="city"
            validators={{
              onChange: ({ value }) =>
                value.trim().length < 2 ? "City or district is required." : undefined,
            }}
          >
            {(field) => (
              <div>
                <label
                  htmlFor={field.name}
                  className="mb-1 block text-xs uppercase tracking-wider text-neutral-300"
                >
                  City / District
                </label>
                <input
                  id={field.name}
                  type="text"
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  placeholder="Ikoyi / Maitama / Port Harcourt"
                  className="w-full border border-neutral-800 bg-neutral-900 px-3 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
                {field.state.meta.errors.length > 0 && (
                  <p className="mt-1 text-xs text-red-400">
                    {field.state.meta.errors[0]}
                  </p>
                )}
              </div>
            )}
          </form.Field>

          <form.Field name="state">
            {(field) => (
              <div>
                <label
                  htmlFor={field.name}
                  className="mb-1 block text-xs uppercase tracking-wider text-neutral-300"
                >
                  State
                </label>
                <select
                  id={field.name}
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  className="w-full border border-neutral-800 bg-neutral-900 px-3 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                >
                  {NIGERIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </form.Field>
        </div>

        {/* Payment Method */}
        <form.Field name="paymentMethod">
          {(field) => (
            <div>
              <label className="mb-2 block text-xs uppercase tracking-wider text-neutral-300">
                Payment Method
              </label>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {(
                  [
                    { id: "PAYSTACK_CARD", label: "Paystack Card" },
                    { id: "BANK_TRANSFER", label: "Instant Bank Transfer" },
                    { id: "PRIVATE_CONCIERGE", label: "Private Concierge" },
                  ] as const
                ).map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => field.handleChange(pm.id)}
                    className={`border px-3 py-2.5 text-xs font-medium uppercase tracking-wider transition ${
                      field.state.value === pm.id
                        ? "border-amber-400 bg-amber-400 text-neutral-950"
                        : "border-neutral-800 bg-neutral-900 text-neutral-300 hover:border-neutral-700"
                    }`}
                  >
                    {pm.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </form.Field>

        {/* Optional Concierge / Tailoring Notes */}
        <form.Field name="conciergeNotes">
          {(field) => (
            <div>
              <label
                htmlFor={field.name}
                className="mb-1 block text-xs uppercase tracking-wider text-neutral-300"
              >
                Atelier &amp; Delivery Notes (Optional)
              </label>
              <textarea
                id={field.name}
                rows={2}
                value={field.state.value}
                onChange={(e) => field.handleChange(e.target.value)}
                placeholder="Preferred delivery window, gate code, or complimentary garment bag monogramming..."
                className="w-full border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white placeholder:text-neutral-500 focus:border-amber-400 focus:outline-none"
              />
            </div>
          )}
        </form.Field>

        {/* Live NGN Order Summary */}
        <form.Subscribe selector={(state) => state.values.zone}>
          {(selectedZone) => {
            const deliveryFee = estimateNigerianDeliveryFee(
              selectedZone,
              subtotalNgn
            );
            const total = subtotalNgn + deliveryFee;

            return (
              <div className="space-y-2 border border-neutral-800 bg-neutral-900/70 p-4 text-xs">
                <div className="flex justify-between text-neutral-300">
                  <span>Garments ({items.length})</span>
                  <span>{formatNgn(subtotalNgn)}</span>
                </div>
                <div className="flex justify-between text-neutral-300">
                  <span>Delivery ({selectedZone})</span>
                  <span>
                    {deliveryFee === 0 ? "Complimentary" : formatNgn(deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-neutral-800 pt-2.5 text-sm font-semibold text-white">
                  <span>Total (NGN)</span>
                  <span className="text-amber-400">{formatNgn(total)}</span>
                </div>
              </div>
            );
          }}
        </form.Subscribe>

        <button
          type="submit"
          disabled={createOrderMutation.isPending || items.length === 0}
          className="w-full bg-amber-400 py-3.5 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {createOrderMutation.isPending
            ? "Confirming Order with Atelier..."
            : "Place Luxury Order"}
        </button>
      </form>
    </div>
  );
}