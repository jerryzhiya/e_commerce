"use client";

import React, { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  fetchMyOrders,
  formatNgn,
  orderKeys,
  type OrderDTO,
} from "@/app/lib/orders.api";

interface MyOrdersDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function MyOrdersDrawer({ isOpen, onClose }: MyOrdersDrawerProps) {
  const {
    data: orders = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<OrderDTO[]>({
    queryKey: orderKeys.my(),
    queryFn: fetchMyOrders,
    enabled: isOpen,
    staleTime: 15_000,
  });

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="My Orders"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-lg flex-col overflow-y-auto bg-[#F8F7F4] text-[#0D0D0D] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#E2DDD5] bg-[#0D0D0D] px-6 py-4 text-[#F8F7F4]">
          <div>
            <p className="text-[9px] font-medium uppercase tracking-[0.22em] text-[#B4975A]">
              CLIENT ACCOUNT · ABUJA &amp; NATIONWIDE
            </p>
            <h2 className="mt-0.5 font-[family-name:var(--font-serif)] text-xl font-normal">
              My Orders
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refetch()}
              className="border border-white/15 px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-[#E2DDD5] transition hover:border-[#B4975A] hover:text-[#B4975A]"
            >
              Refresh
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close my orders drawer"
              className="border border-white/20 px-3 py-1 text-xs text-[#E2DDD5] transition hover:border-[#B4975A] hover:text-[#B4975A]"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-4 p-6">
          {isLoading ? (
            <p className="py-12 text-center text-xs uppercase tracking-[0.18em] text-[#6E6A63]">
              Loading your orders...
            </p>
          ) : isError ? (
            <div
              role="alert"
              className="border border-red-200 bg-red-50 p-4 text-xs text-red-800"
            >
              {error instanceof Error
                ? error.message
                : "Unable to load your orders."}
            </div>
          ) : orders.length === 0 ? (
            <div className="border border-[#E2DDD5] bg-white p-8 text-center">
              <p className="font-[family-name:var(--font-serif)] text-2xl text-[#0D0D0D]">
                No orders found yet
              </p>
              <p className="mt-2 text-xs text-[#6E6A63]">
                Orders placed from your shopping bag will appear here with their
                fulfillment status and delivery details.
              </p>
            </div>
          ) : (
            orders.map((order) => (
              <article
                key={order.id}
                className="space-y-3 border border-[#E2DDD5] bg-white p-4"
              >
                <div className="flex items-start justify-between gap-3 border-b border-[#E2DDD5] pb-3">
                  <div>
                    <p className="font-mono text-xs font-semibold text-[#0D0D0D]">
                      #{order.orderNumber || order.id.slice(-8).toUpperCase()}
                    </p>
                    {order.createdAt && (
                      <p className="mt-0.5 text-[11px] text-[#6E6A63]">
                        {new Date(order.createdAt).toLocaleDateString("en-NG", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <span className="bg-[#0D0D0D] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-[#B4975A]">
                      {order.fulfillmentStatus.replace("_", " ")}
                    </span>
                    <span className="text-[10px] font-medium text-[#6E6A63]">
                      Payment: {order.paymentStatus}
                    </span>
                  </div>
                </div>

                {Array.isArray(order.items) && order.items.length > 0 && (
                  <ul className="space-y-1.5 text-xs text-[#0D0D0D]">
                    {order.items.map((item, idx) => (
                      <li
                        key={`${item.sku}-${idx}`}
                        className="flex justify-between gap-2"
                      >
                        <span>
                          {item.quantity}× {item.title} ({item.size} ·{" "}
                          {item.colorName})
                        </span>
                        <span className="font-medium">
                          {formatNgn(item.unitPriceNgn * item.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                {order.deliveryAddress && (
                  <div className="text-[11px] text-[#6E6A63]">
                    <p className="font-medium text-[#0D0D0D]">
                      {order.deliveryAddress.fullName} ·{" "}
                      {order.deliveryAddress.zone}
                    </p>
                    <p>
                      {order.deliveryAddress.street}, {order.deliveryAddress.city}
                      , {order.deliveryAddress.state}
                    </p>
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-[#E2DDD5] pt-2.5 text-xs">
                  <span className="text-[#6E6A63]">
                    Delivery: {formatNgn(order.deliveryFeeNgn)}
                  </span>
                  <span className="font-semibold text-[#0D0D0D]">
                    Total: {formatNgn(order.totalNgn)}
                  </span>
                </div>
              </article>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}