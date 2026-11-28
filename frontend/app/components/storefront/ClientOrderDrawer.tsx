"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { formatNgn } from "@/app/lib/orders.api";
import { getApiErrorMessage, http } from "@/app/lib/axios";

export interface ClientOrderItem {
  title: string;
  sku?: string;
  size: string;
  colorName: string;
  quantity: number;
  unitPrice: number;
}

export interface ClientOrderRecord {
  id: string;
  reference?: string;
  status: string;
  totalNgn: number;
  deliveryAddress?: string;
  createdAt?: string;
  items: ClientOrderItem[];
}

interface OrdersEnvelope {
  success?: boolean;
  message?: string;
  data?: ClientOrderRecord[] | { orders?: ClientOrderRecord[] };
}

async function fetchClientOrders(): Promise<ClientOrderRecord[]> {
  try {
    const { data } = await http.get<OrdersEnvelope>("/api/orders/me");
    if (!data || data.success === false) {
      throw new Error(data?.message ?? "Unable to load your orders.");
    }
    if (Array.isArray(data.data)) return data.data;
    if (data.data && Array.isArray(data.data.orders)) return data.data.orders;
    return [];
  } catch (error) {
    throw new Error(getApiErrorMessage(error, "Unable to load your orders."));
  }
}

interface ClientOrdersDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ClientOrdersDrawer({
  isOpen,
  onClose,
}: ClientOrdersDrawerProps) {
  const {
    data: orders = [],
    isLoading,
    isError,
    error,
  } = useQuery<ClientOrderRecord[]>({
    queryKey: ["client", "orders"],
    queryFn: fetchClientOrders,
    enabled: isOpen,
    staleTime: 15_000,
  });

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65"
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
              CLIENT ACCOUNT
            </p>
            <h2 className="mt-0.5 font-[family-name:var(--font-serif)] text-xl font-normal">
              My Orders
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close orders drawer"
            className="border border-white/20 px-3 py-1.5 text-xs text-[#E2DDD5] hover:border-[#B4975A] hover:text-[#B4975A]"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 space-y-4 p-6">
          {isLoading ? (
            <p className="py-12 text-center text-xs uppercase tracking-[0.18em] text-[#6E6A63]">
              Loading your orders...
            </p>
          ) : isError ? (
            <div className="border border-red-200 bg-red-50 p-4 text-xs text-red-800">
              {error instanceof Error
                ? error.message
                : "Could not load your orders."}
            </div>
          ) : orders.length === 0 ? (
            <div className="border border-[#E2DDD5] bg-white p-8 text-center">
              <p className="font-[family-name:var(--font-serif)] text-xl text-[#0D0D0D]">
                No orders placed yet
              </p>
              <p className="mt-1.5 text-xs text-[#6E6A63]">
                Pieces added to your bag and checked out will appear here with live status updates.
              </p>
            </div>
          ) : (
            orders.map((order) => (
              <div
                key={order.id}
                className="space-y-3 border border-[#E2DDD5] bg-white p-4"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#E2DDD5] pb-2.5">
                  <div>
                    <p className="font-mono text-[11px] font-semibold text-[#0D0D0D]">
                      #{order.reference || order.id.slice(-8).toUpperCase()}
                    </p>
                    {order.createdAt && (
                      <p className="text-[11px] text-[#6E6A63]">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                  <span className="bg-[#0D0D0D] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-[#B4975A]">
                    {order.status}
                  </span>
                </div>

                <ul className="space-y-1.5 text-xs text-[#0D0D0D]">
                  {order.items.map((item, idx) => (
                    <li key={idx} className="flex justify-between gap-2">
                      <span>
                        {item.quantity}× {item.title} ({item.size} ·{" "}
                        {item.colorName})
                      </span>
                      <span className="font-medium">
                        {formatNgn(item.unitPrice * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>

                {order.deliveryAddress && (
                  <p className="text-[11px] text-[#6E6A63]">
                    Delivery: {order.deliveryAddress}
                  </p>
                )}

                <div className="flex items-center justify-between border-t border-[#E2DDD5] pt-2.5 text-xs font-semibold">
                  <span>Total</span>
                  <span>{formatNgn(order.totalNgn)}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}