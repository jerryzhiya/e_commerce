"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  estimateNigerianDeliveryFee,
  formatNgn,
  orderKeys,
  submitOrder,
  type BagCheckoutItem,
  type CreateOrderRequest,
  type DeliveryZone,
  type OrderDTO,
  type PaymentMethod,
} from "@/app/lib/orders.api";
import { adminKeys } from "@/app/lib/admin.api";

interface ShoppingBagDrawerProps {
  isOpen: boolean;
  items: BagCheckoutItem[];
  onClose: () => void;
  onUpdateQuantity: (index: number, nextQuantity: number) => void;
  onRemoveItem: (index: number) => void;
  onClearBag: () => void;
}

const DELIVERY_ZONES: readonly DeliveryZone[] = [
  "Abuja (FCT)",
  "Lagos Mainland & Island",
  "Nationwide Express",
];

const PAYMENT_METHODS: readonly {
  value: PaymentMethod;
  label: string;
}[] = [
  { value: "BANK_TRANSFER", label: "Bank Transfer" },
  { value: "PAYSTACK_CARD", label: "Paystack / Card" },
  { value: "PRIVATE_CONCIERGE", label: "Private Concierge" },
];

export function ShoppingBagDrawer({
  isOpen,
  items,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClearBag,
}: ShoppingBagDrawerProps) {
  const queryClient = useQueryClient();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [zone, setZone] = useState<DeliveryZone>("Abuja (FCT)");
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("Abuja");
  const [state, setState] = useState("FCT");
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("BANK_TRANSFER");
  const [conciergeNotes, setConciergeNotes] = useState("");
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderDTO | null>(null);

  const handleClose = useCallback(() => {
    setCheckoutError(null);
    setConfirmedOrder(null);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, handleClose]);

  const subtotalNgn = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + (Number(item.unitPrice) || 0) * item.quantity,
        0
      ),
    [items]
  );

  const deliveryFeeNgn = useMemo(
    () => (items.length > 0 ? estimateNigerianDeliveryFee(zone, subtotalNgn) : 0),
    [items.length, zone, subtotalNgn]
  );

  const grandTotalNgn = subtotalNgn + deliveryFeeNgn;

  const checkoutMutation = useMutation({
    mutationFn: (payload: CreateOrderRequest) => submitOrder(payload),
    onSuccess: async (created: OrderDTO) => {
      setCheckoutError(null);
      setConfirmedOrder(created);
      onClearBag();
      setStreet("");
      setConciergeNotes("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminKeys.orders() }),
        queryClient.invalidateQueries({ queryKey: adminKeys.products() }),
        queryClient.invalidateQueries({ queryKey: orderKeys.all }),
        queryClient.invalidateQueries({ queryKey: ["storefront", "products"] }),
      ]);
    },
    onError: (err: Error) => {
      setCheckoutError(err.message);
    },
  });

  if (!isOpen) return null;

  const handleZoneChange = (nextZone: DeliveryZone) => {
    setZone(nextZone);
    if (nextZone === "Abuja (FCT)") {
      setCity("Abuja");
      setState("FCT");
    } else if (nextZone === "Lagos Mainland & Island") {
      setCity("Lagos");
      setState("Lagos");
    }
  };

  const handleCheckoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);

    if (items.length === 0) {
      setCheckoutError("Your shopping bag is empty.");
      return;
    }

    if (fullName.trim().length < 2) {
      setCheckoutError("Please enter the recipient's full name.");
      return;
    }

    if (phone.trim().length < 7) {
      setCheckoutError("Please enter a valid phone number.");
      return;
    }

    if (street.trim().length < 4) {
      setCheckoutError("Please enter a street address or landmark.");
      return;
    }

    checkoutMutation.mutate({
      items: items.map((item) => ({
        productId: item.productId,
        sku: item.sku,
        size: item.size,
        colorName: item.colorName,
        quantity: item.quantity,
      })),
      deliveryAddress: {
        fullName: fullName.trim(),
        phone: phone.trim(),
        street: street.trim(),
        city: city.trim() || "Abuja",
        state: state.trim() || "FCT",
        country: "Nigeria",
        zone,
      },
      paymentMethod,
      ...(conciergeNotes.trim()
        ? { conciergeNotes: conciergeNotes.trim() }
        : {}),
    });
  };

  const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-[1px]"
      onClick={handleClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Shopping Bag & Checkout"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-lg flex-col overflow-y-auto bg-[#F8F7F4] text-[#0D0D0D] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2DDD5] bg-[#0D0D0D] px-6 py-4 text-[#F8F7F4]">
          <div>
            <p className="text-[9px] font-medium uppercase tracking-[0.22em] text-[#B4975A]">
              D &amp; N ATELIER BAG
            </p>
            <h2 className="mt-0.5 font-[family-name:var(--font-serif)] text-xl font-normal">
              Shopping Bag ({totalUnits})
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close shopping bag"
            className="border border-white/20 px-3 py-1.5 text-xs text-[#E2DDD5] transition hover:border-[#B4975A] hover:text-[#B4975A]"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 p-6">
          {confirmedOrder && items.length === 0 ? (
            <div className="space-y-4 border border-[#E2DDD5] bg-white p-6">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#B4975A]">
                ORDER CONFIRMED
              </p>
              <h3 className="font-[family-name:var(--font-serif)] text-2xl font-normal text-[#0D0D0D]">
                Thank you for your order
              </h3>
              <p className="text-xs leading-relaxed text-[#6E6A63]">
                Order{" "}
                <strong className="font-mono text-[#0D0D0D]">
                  #{confirmedOrder.orderNumber || confirmedOrder.id.slice(-8).toUpperCase()}
                </strong>{" "}
                for{" "}
                <strong className="text-[#0D0D0D]">
                  {formatNgn(confirmedOrder.totalNgn)}
                </strong>{" "}
                has been placed and is now visible in your orders and the admin
                dashboard.
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="bg-[#0D0D0D] px-5 py-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#F8F7F4] transition hover:bg-[#B4975A] hover:text-[#0D0D0D]"
              >
                Continue Browsing
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="border border-[#E2DDD5] bg-white p-8 text-center">
              <p className="font-[family-name:var(--font-serif)] text-2xl text-[#0D0D0D]">
                Your bag is currently empty
              </p>
              <p className="mt-2 text-xs text-[#6E6A63]">
                Select a garment and choose your size and color variant to
                begin checkout.
              </p>
            </div>
          ) : (
            <>
              {/* Bag Line Items */}
              <div className="divide-y divide-[#E2DDD5] border border-[#E2DDD5] bg-white px-4">
                {items.map((item, idx) => (
                  <div
                    key={`${item.productId}-${item.sku}-${item.size}-${item.colorName}-${idx}`}
                    className="flex gap-3.5 py-4"
                  >
                    {item.imageUrl ? (
                      <Image
                        src={item.imageUrl}
                        alt={item.title}
                        width={64}
                        height={80}
                        unoptimized
                        className="h-20 w-16 shrink-0 border border-[#E2DDD5] object-cover"
                      />
                    ) : (
                      <div className="flex h-20 w-16 shrink-0 items-center justify-center border border-[#E2DDD5] bg-[#F8F7F4] text-[10px] text-[#6E6A63]">
                        D &amp; N
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="truncate font-[family-name:var(--font-serif)] text-lg font-medium text-[#0D0D0D]">
                          {item.title}
                        </h3>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(idx)}
                          aria-label={`Remove ${item.title}`}
                          className="text-[10px] uppercase tracking-[0.14em] text-[#6E6A63] hover:text-red-700"
                        >
                          Remove
                        </button>
                      </div>

                      <p className="mt-0.5 text-[11px] text-[#6E6A63]">
                        Size: {item.size} · Color: {item.colorName} · SKU{" "}
                        {item.sku}
                      </p>

                      <div className="mt-3 flex items-center justify-between">
                        <div className="inline-flex items-center border border-[#E2DDD5] bg-[#F8F7F4]">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQuantity(idx, item.quantity - 1)
                            }
                            aria-label={`Decrease quantity of ${item.title}`}
                            className="h-7 w-7 text-xs text-[#0D0D0D] hover:bg-[#E2DDD5]/50"
                          >
                            −
                          </button>
                          <span className="min-w-7 text-center text-xs font-medium">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQuantity(idx, item.quantity + 1)
                            }
                            aria-label={`Increase quantity of ${item.title}`}
                            className="h-7 w-7 text-xs text-[#0D0D0D] hover:bg-[#E2DDD5]/50"
                          >
                            +
                          </button>
                        </div>

                        <strong className="text-xs font-semibold text-[#0D0D0D]">
                          {formatNgn(item.unitPrice * item.quantity)}
                        </strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Delivery & Checkout Form */}
              <form
                onSubmit={handleCheckoutSubmit}
                className="space-y-4 border border-[#E2DDD5] bg-white p-5"
              >
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#6E6A63]">
                  DELIVERY &amp; PAYMENT DETAILS
                </p>

                {checkoutError && (
                  <div
                    role="alert"
                    className="border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
                  >
                    {checkoutError}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6E6A63]">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Amina Bello"
                      className="w-full border border-[#E2DDD5] bg-[#F8F7F4] px-3 py-2.5 text-xs text-[#0D0D0D] focus:border-[#B4975A] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6E6A63]">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+234 800 000 0000"
                      className="w-full border border-[#E2DDD5] bg-[#F8F7F4] px-3 py-2.5 text-xs text-[#0D0D0D] focus:border-[#B4975A] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6E6A63]">
                    Delivery Zone
                  </label>
                  <select
                    value={zone}
                    onChange={(e) =>
                      handleZoneChange(e.target.value as DeliveryZone)
                    }
                    className="w-full border border-[#E2DDD5] bg-[#F8F7F4] px-3 py-2.5 text-xs text-[#0D0D0D] focus:border-[#B4975A] focus:outline-none"
                  >
                    {DELIVERY_ZONES.map((deliveryZone) => (
                      <option key={deliveryZone} value={deliveryZone}>
                        {deliveryZone}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6E6A63]">
                    Street Address / Landmark
                  </label>
                  <input
                    type="text"
                    required
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="14 Gana Street, Maitama"
                    className="w-full border border-[#E2DDD5] bg-[#F8F7F4] px-3 py-2.5 text-xs text-[#0D0D0D] focus:border-[#B4975A] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6E6A63]">
                      City / District
                    </label>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Abuja"
                      className="w-full border border-[#E2DDD5] bg-[#F8F7F4] px-3 py-2.5 text-xs text-[#0D0D0D] focus:border-[#B4975A] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6E6A63]">
                      State / Territory
                    </label>
                    <input
                      type="text"
                      required
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      placeholder="FCT"
                      className="w-full border border-[#E2DDD5] bg-[#F8F7F4] px-3 py-2.5 text-xs text-[#0D0D0D] focus:border-[#B4975A] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6E6A63]">
                    Payment Method
                  </label>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {PAYMENT_METHODS.map((method) => {
                      const active = paymentMethod === method.value;
                      return (
                        <button
                          key={method.value}
                          type="button"
                          onClick={() => setPaymentMethod(method.value)}
                          className={`border px-2.5 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] transition ${
                            active
                              ? "border-[#0D0D0D] bg-[#0D0D0D] text-[#F8F7F4]"
                              : "border-[#E2DDD5] bg-[#F8F7F4] text-[#0D0D0D] hover:border-[#0D0D0D]"
                          }`}
                        >
                          {method.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6E6A63]">
                    Concierge / Fitting Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={conciergeNotes}
                    onChange={(e) => setConciergeNotes(e.target.value)}
                    placeholder="Preferred delivery window or private salon note"
                    className="w-full border border-[#E2DDD5] bg-[#F8F7F4] px-3 py-2.5 text-xs text-[#0D0D0D] focus:border-[#B4975A] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5 border-t border-[#E2DDD5] pt-3 text-xs">
                  <div className="flex justify-between text-[#6E6A63]">
                    <span>Subtotal</span>
                    <span>{formatNgn(subtotalNgn)}</span>
                  </div>
                  <div className="flex justify-between text-[#6E6A63]">
                    <span>Delivery ({zone})</span>
                    <span>
                      {deliveryFeeNgn === 0
                        ? "Complimentary"
                        : formatNgn(deliveryFeeNgn)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[#E2DDD5] pt-2 text-sm font-semibold text-[#0D0D0D]">
                    <span>Total</span>
                    <span>{formatNgn(grandTotalNgn)}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={checkoutMutation.isPending}
                  className="w-full bg-[#0D0D0D] py-3.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#F8F7F4] transition hover:bg-[#B4975A] hover:text-[#0D0D0D] disabled:opacity-50"
                >
                  {checkoutMutation.isPending
                    ? "Placing Order..."
                    : `Place Order · ${formatNgn(grandTotalNgn)}`}
                </button>
              </form>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}