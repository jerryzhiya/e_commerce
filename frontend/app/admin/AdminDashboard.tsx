"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminKeys,
  deleteProductItem,
  fetchAdminOrders,
  fetchAdminProducts,
  getTotalProductStock,
  saveProductItem,
  updateAdminOrderFulfillment,
  type AdminOrderRow,
  type BackendFulfillmentStatus,
  type FulfillmentTabStatus,
  type ProductRecord,
  type UpsertProductPayload,
} from "@/app/lib/admin.api";
import { authKeys, logoutAccount } from "@/app/lib/auth.api";
import { formatNgn } from "@/app/lib/orders.api";
import { GarmentDrawer } from "../admin/GarmentDrawer";

interface AdminDashboardProps {
  onBackToStorefront: () => void;
}

interface SidebarItem {
  key: string;
  label: string;
}

const SIDEBAR_ITEMS: readonly SidebarItem[] = [
  { key: "overview", label: "Overview" },
  { key: "orders", label: "Orders" },
  { key: "catalog", label: "Clothing Catalog / Inventory" },
  { key: "customers", label: "Customers" },
  { key: "analytics", label: "Analytics" },
  { key: "settings", label: "Storefront Settings" },
];

const ORDER_TABS: FulfillmentTabStatus[] = [
  "All Orders",
  "Processing",
  "Shipped",
  "Delivered",
];

function fulfillmentLabel(status: BackendFulfillmentStatus): string {
  if (status === "DELIVERED") return "Delivered";
  if (status === "DISPATCHED" || status === "ATELIER_FINISHING") return "Shipped";
  if (status === "CANCELLED") return "Cancelled";
  return "Processing";
}

function nextFulfillmentStatus(
  current: BackendFulfillmentStatus
): BackendFulfillmentStatus {
  if (current === "PROCESSING" || current === "ATELIER_FINISHING") {
    return "DISPATCHED";
  }
  if (current === "DISPATCHED") return "DELIVERED";
  return "PROCESSING";
}

function formatVariantSummary(product: ProductRecord): string {
  if (!product.variants.length) return "No variants";
  const sizes = Array.from(new Set(product.variants.map((v) => v.size))).join(
    ", "
  );
  const colors = Array.from(
    new Set(product.variants.map((v) => v.colorName))
  ).join(", ");
  return `${sizes} · ${colors}`;
}

function formatPrimarySku(product: ProductRecord): string {
  return product.variants[0]?.sku ?? product.slug.toUpperCase();
}

export function AdminDashboard({ onBackToStorefront }: AdminDashboardProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [activeNav, setActiveNav] = useState<string>("orders");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [statusTab, setStatusTab] = useState<FulfillmentTabStatus>("All Orders");
  const [searchQuery, setSearchQuery] = useState("");
  const [catalogSearch, setCatalogSearch] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingGarment, setEditingGarment] = useState<ProductRecord | null>(
    null
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [catalogActionError, setCatalogActionError] = useState<string | null>(
    null
  );

  const logoutMutation = useMutation({
    mutationFn: logoutAccount,
    onSettled: async () => {
      queryClient.setQueryData(authKeys.me(), null);
      await queryClient.invalidateQueries({ queryKey: authKeys.me() });
      router.replace("/admin/login");
    },
  });

  const handleLogout = () => {
    if (logoutMutation.isPending) return;
    logoutMutation.mutate();
  };

  const {
    data: orders = [],
    isLoading: isOrdersLoading,
    isError: isOrdersError,
    error: ordersError,
  } = useQuery<AdminOrderRow[]>({
    queryKey: adminKeys.orders(),
    queryFn: fetchAdminOrders,
    staleTime: 30_000,
  });

  const {
    data: catalog = [],
    isLoading: isCatalogLoading,
    isError: isCatalogError,
    error: catalogError,
  } = useQuery<ProductRecord[]>({
    queryKey: adminKeys.products(),
    queryFn: fetchAdminProducts,
    staleTime: 15_000,
  });

  const orderStatusMutation = useMutation({
    mutationFn: (variables: {
      orderId: string;
      fulfillmentStatus: BackendFulfillmentStatus;
    }) => updateAdminOrderFulfillment(variables),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: adminKeys.orders() });
    },
  });

  const saveGarmentMutation = useMutation({
    mutationFn: (payload: UpsertProductPayload) => saveProductItem(payload),
    onSuccess: async () => {
      setCatalogActionError(null);
      setDrawerOpen(false);
      setEditingGarment(null);
      await queryClient.invalidateQueries({ queryKey: adminKeys.products() });
    },
    onError: (err: Error) => {
      setCatalogActionError(err.message);
    },
  });

  const deleteGarmentMutation = useMutation({
    mutationFn: (id: string) => deleteProductItem(id),
    onSuccess: async () => {
      setCatalogActionError(null);
      setConfirmDeleteId(null);
      await queryClient.invalidateQueries({ queryKey: adminKeys.products() });
    },
    onError: (err: Error) => {
      setCatalogActionError(err.message);
    },
  });

  const filteredOrders = useMemo(() => {
    return orders.filter((row) => {
      const label = fulfillmentLabel(row.fulfillmentStatus);
      const matchesTab = statusTab === "All Orders" || label === statusTab;
      if (!matchesTab) return false;

      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;

      return (
        row.orderNumber.toLowerCase().includes(q) ||
        row.clientName.toLowerCase().includes(q) ||
        row.garmentTitle.toLowerCase().includes(q) ||
        row.sizeColor.toLowerCase().includes(q)
      );
    });
  }, [orders, statusTab, searchQuery]);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q) ||
        String(item.category).toLowerCase().includes(q) ||
        item.variants.some((v) => v.sku.toLowerCase().includes(q))
    );
  }, [catalog, catalogSearch]);

  const publishedGarmentCount = useMemo(
    () => catalog.filter((item) => item.isPublished).length,
    [catalog]
  );

  const lowStockCount = useMemo(
    () =>
      catalog.filter((item) => getTotalProductStock(item.variants) <= 3).length,
    [catalog]
  );

  const totalOrderRevenueNgn = useMemo(
    () =>
      orders
        .filter((row) => row.fulfillmentStatus !== "CANCELLED")
        .reduce((sum, row) => sum + (Number(row.totalNgn) || 0), 0),
    [orders]
  );

  const handleSelectNav = (key: string) => {
    setActiveNav(key);
    setMobileNavOpen(false);

    if (key === "orders") {
      document
        .getElementById("admin-orders-section")
        ?.scrollIntoView({ behavior: "smooth" });
    } else if (key === "catalog") {
      document
        .getElementById("admin-catalog-section")
        ?.scrollIntoView({ behavior: "smooth" });
    }
  };

  const openCreateDrawer = () => {
    setCatalogActionError(null);
    setEditingGarment(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (item: ProductRecord) => {
    setCatalogActionError(null);
    setEditingGarment(item);
    setDrawerOpen(true);
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-[#0D0D0D] px-5 py-7 text-[#F8F7F4]">
      <div>
        <div className="border-b border-white/10 pb-6">
          <span className="font-[family-name:var(--font-serif)] text-2xl tracking-[0.22em] text-[#F8F7F4]">
            D &amp; N
          </span>
          <p className="mt-1 text-[9px] uppercase tracking-[0.22em] text-[#B4975A]">
            Abuja · FCT Operations
          </p>
        </div>

        <nav aria-label="Admin Sidebar" className="mt-6 space-y-1">
          {SIDEBAR_ITEMS.map((item) => {
            const active = activeNav === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSelectNav(item.key)}
                className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs transition ${
                  active
                    ? "bg-white/10 font-medium text-[#B4975A]"
                    : "text-[#E2DDD5]/75 hover:bg-white/5 hover:text-white"
                }`}
              >
                <span className="truncate">{item.label}</span>
                {item.key === "orders" && orders.length > 0 && (
                  <span className="ml-2 rounded-full bg-[#B4975A] px-2 py-0.5 text-[10px] font-semibold text-[#0D0D0D]">
                    {orders.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-4 border-t border-white/10 pt-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center border border-[#B4975A]/60 bg-[#B4975A]/15 font-[family-name:var(--font-serif)] text-sm text-[#B4975A]">
            DN
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-white">
              Atelier Director
            </p>
            <p className="truncate text-[10px] text-[#6E6A63]">
              admin@dncollections.ng
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={logoutMutation.isPending}
          className="w-full border border-white/15 bg-white/5 px-3.5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#E2DDD5] transition hover:border-[#B4975A] hover:bg-[#B4975A] hover:text-[#0D0D0D] disabled:opacity-50"
        >
          {logoutMutation.isPending ? "Signing Out..." : "Log Out"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#0D0D0D] lg:grid lg:grid-cols-[250px_1fr]">
      {/* Desktop Obsidian Sidebar */}
      <aside className="hidden lg:block">{renderSidebarContent()}</aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64">{renderSidebarContent()}</div>
          <button
            type="button"
            aria-label="Close sidebar"
            onClick={() => setMobileNavOpen(false)}
            className="flex-1 bg-black/50"
          />
        </div>
      )}

      {/* Main Workspace */}
      <div className="min-w-0">
        {/* Top Context Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DDD5] bg-[#F8F7F4] px-4 py-3.5 sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin navigation"
              className="border border-[#E2DDD5] bg-white px-2.5 py-1.5 text-xs text-[#0D0D0D] lg:hidden"
            >
              ☰
            </button>
            <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#6E6A63]">
              LIVE CATALOG &amp; FULFILLMENT ·{" "}
              <em className="not-italic text-[#B4975A]">Maison Operations</em>
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToStorefront}
              className="border border-[#0D0D0D] bg-white px-3.5 py-1.5 text-[10px] font-medium uppercase tracking-[0.18em] text-[#0D0D0D] transition hover:bg-[#0D0D0D] hover:text-[#F8F7F4]"
            >
              [VIEW STOREFRONT]
            </button>
            <button
              type="button"
              onClick={handleLogout}
              disabled={logoutMutation.isPending}
              className="border border-[#0D0D0D] bg-[#0D0D0D] px-3.5 py-1.5 text-[10px] font-medium uppercase tracking-[0.18em] text-[#F8F7F4] transition hover:border-[#B4975A] hover:bg-[#B4975A] hover:text-[#0D0D0D] disabled:opacity-50"
            >
              {logoutMutation.isPending ? "Signing Out..." : "Log Out"}
            </button>
          </div>
        </div>

        <div className="mx-auto max-w-6xl space-y-8 px-4 py-7 sm:px-8 lg:py-9">
          {/* Header Row */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6E6A63]">
                REAL-TIME INVENTORY CONTROL
              </p>
              <h1 className="mt-1 font-[family-name:var(--font-serif)] text-3xl font-normal text-[#0D0D0D] sm:text-4xl">
                Store Management &amp; Orders
              </h1>
            </div>

            <button
              type="button"
              onClick={openCreateDrawer}
              className="inline-flex items-center justify-center bg-[#0D0D0D] px-5 py-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F8F7F4] transition hover:bg-[#B4975A] hover:text-[#0D0D0D]"
            >
              + ADD NEW CLOTHING ITEM
            </button>
          </div>

          {/* Live Catalog KPI Cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="border border-[#E2DDD5] bg-white/80 p-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#6E6A63]">
                TOTAL CATALOG ITEMS
              </p>
              <p className="mt-2 font-[family-name:var(--font-serif)] text-3xl font-medium text-[#0D0D0D]">
                {isCatalogLoading ? "—" : catalog.length}
              </p>
              <p className="mt-1.5 text-xs text-[#6E6A63]">
                {publishedGarmentCount} published live
              </p>
            </div>

            <div className="border border-[#E2DDD5] bg-white/80 p-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#6E6A63]">
                ACTIVE ORDERS
              </p>
              <p className="mt-2 font-[family-name:var(--font-serif)] text-3xl font-medium text-[#0D0D0D]">
                {isOrdersLoading ? "—" : orders.length}
              </p>
              <p className="mt-1.5 text-xs text-[#B4975A]">
                {formatNgn(totalOrderRevenueNgn)} order value
              </p>
            </div>

            <div className="border border-[#E2DDD5] bg-white/80 p-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#6E6A63]">
                TOTAL VARIANT UNITS
              </p>
              <p className="mt-2 font-[family-name:var(--font-serif)] text-3xl font-medium text-[#0D0D0D]">
                {isCatalogLoading
                  ? "—"
                  : catalog.reduce(
                      (sum, item) => sum + getTotalProductStock(item.variants),
                      0
                    )}
              </p>
              <p className="mt-1.5 text-xs text-[#6E6A63]">
                Across all size &amp; color variants
              </p>
            </div>

            <div className="border border-[#E2DDD5] bg-white/80 p-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#6E6A63]">
                LOW STOCK ALERTS
              </p>
              <p className="mt-2 font-[family-name:var(--font-serif)] text-3xl font-medium text-[#0D0D0D]">
                {isCatalogLoading ? "—" : lowStockCount}
              </p>
              <p className="mt-1.5 text-xs text-[#B4975A]">
                3 units or fewer remaining
              </p>
            </div>
          </section>

          {/* Contextual Info Banner for Secondary Sidebar Views */}
          {(activeNav === "customers" ||
            activeNav === "analytics" ||
            activeNav === "settings") && (
            <section className="border border-[#E2DDD5] bg-white/85 px-5 py-4 text-xs text-[#6E6A63]">
              {activeNav === "customers" && (
                <span>
                  Viewing client order activity across{" "}
                  <strong className="font-medium text-[#0D0D0D]">
                    {orders.length}
                  </strong>{" "}
                  recorded orders. Filter by client name below to inspect
                  individual requests.
                </span>
              )}
              {activeNav === "analytics" && (
                <span>
                  Gross non-cancelled order volume:{" "}
                  <strong className="font-medium text-[#0D0D0D]">
                    {formatNgn(totalOrderRevenueNgn)}
                  </strong>{" "}
                  across{" "}
                  <strong className="font-medium text-[#0D0D0D]">
                    {publishedGarmentCount}
                  </strong>{" "}
                  published storefront garments.
                </span>
              )}
              {activeNav === "settings" && (
                <span>
                  Storefront operations configured for{" "}
                  <strong className="font-medium text-[#0D0D0D]">
                    Abuja · FCT
                  </strong>{" "}
                  with live catalog publishing controlled via each garment&apos;s
                  visibility toggle.
                </span>
              )}
            </section>
          )}

          {/* Recent Customer Orders Panel */}
          <section
            id="admin-orders-section"
            className="border border-[#E2DDD5] bg-white/85"
          >
            <div className="border-b border-[#E2DDD5] px-5 py-4">
              <h2 className="font-[family-name:var(--font-serif)] text-2xl font-normal text-[#0D0D0D]">
                Recent Customer Orders
              </h2>
              <p className="text-xs text-[#6E6A63]">
                Manage fulfillment and client requests
              </p>
            </div>

            <div className="flex flex-col justify-between gap-3 border-b border-[#E2DDD5] px-5 py-3 md:flex-row md:items-center">
              <div className="flex flex-wrap gap-2">
                {ORDER_TABS.map((tab) => {
                  const active = statusTab === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setStatusTab(tab)}
                      className={`px-3.5 py-1.5 text-xs transition ${
                        active
                          ? "border-b-2 border-[#0D0D0D] font-semibold text-[#0D0D0D]"
                          : "text-[#6E6A63] hover:text-[#0D0D0D]"
                      }`}
                    >
                      {tab}
                    </button>
                  );
                })}
              </div>

              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search order or client"
                aria-label="Search order or client"
                className="w-full border border-[#E2DDD5] bg-[#F8F7F4] px-3.5 py-2 text-xs text-[#0D0D0D] placeholder:text-[#6E6A63] focus:border-[#B4975A] focus:outline-none md:w-64"
              />
            </div>

            {isOrdersError && (
              <div
                role="alert"
                className="border-b border-red-200 bg-red-50 px-5 py-3 text-xs text-red-700"
              >
                {ordersError instanceof Error
                  ? ordersError.message
                  : "Unable to load orders."}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#E2DDD5] text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6E6A63]">
                    <th className="px-5 py-3.5">Order</th>
                    <th className="px-4 py-3.5">Client</th>
                    <th className="px-4 py-3.5">Garment</th>
                    <th className="px-4 py-3.5">Size / Color</th>
                    <th className="px-4 py-3.5">Total</th>
                    <th className="px-4 py-3.5">Payment</th>
                    <th className="px-5 py-3.5 text-right">Fulfillment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2DDD5]/70 text-xs">
                  {!isOrdersLoading && filteredOrders.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-5 py-8 text-center text-[#6E6A63]"
                      >
                        No matching orders found.
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((row) => {
                      const displayStatus = fulfillmentLabel(
                        row.fulfillmentStatus
                      );
                      const isUpdatingRow =
                        orderStatusMutation.isPending &&
                        orderStatusMutation.variables?.orderId === row.id;

                      return (
                        <tr
                          key={row.id}
                          className="transition hover:bg-[#F8F7F4]/70"
                        >
                          <td className="px-5 py-4">
                            <div className="font-semibold text-[#0D0D0D]">
                              {row.orderNumber}
                            </div>
                            <div className="text-[11px] text-[#6E6A63]">
                              {row.dateLabel}
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <div className="font-medium text-[#0D0D0D]">
                              {row.clientName}
                            </div>
                            <div className="text-[11px] text-[#6E6A63]">
                              {row.clientTier}
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex items-center gap-3">
                              {row.garmentImage ? (
                                <Image
                                  src={row.garmentImage}
                                  alt={row.garmentTitle}
                                  width={36}
                                  height={44}
                                  unoptimized
                                  className="h-11 w-9 border border-[#E2DDD5] object-cover"
                                />
                              ) : (
                                <div className="flex h-11 w-9 items-center justify-center border border-[#E2DDD5] bg-[#F8F7F4] text-[10px] text-[#6E6A63]">
                                  N/A
                                </div>
                              )}
                              <span className="font-medium text-[#0D0D0D]">
                                {row.garmentTitle}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-4 text-[#6E6A63]">
                            {row.sizeColor}
                          </td>
                          <td className="px-4 py-4 font-medium text-[#0D0D0D]">
                            {formatNgn(row.totalNgn)}
                          </td>
                          <td className="px-4 py-4">
                            <span
                              className={`inline-flex items-center gap-1.5 text-xs ${
                                row.paymentStatus === "Paid"
                                  ? "text-[#2E6F40]"
                                  : "text-[#B4975A]"
                              }`}
                            >
                              <span className="h-1.5 w-1.5 rounded-full bg-current" />
                              {row.paymentStatus}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <button
                              type="button"
                              disabled={isUpdatingRow}
                              onClick={() =>
                                orderStatusMutation.mutate({
                                  orderId: row.id,
                                  fulfillmentStatus: nextFulfillmentStatus(
                                    row.fulfillmentStatus
                                  ),
                                })
                              }
                              title="Click to advance fulfillment status"
                              className={`inline-flex items-center border px-3 py-1 text-[11px] font-medium transition disabled:opacity-50 ${
                                displayStatus === "Delivered"
                                  ? "border-emerald-700/30 bg-emerald-50 text-emerald-800"
                                  : displayStatus === "Shipped"
                                    ? "border-[#0D0D0D]/20 bg-[#0D0D0D]/5 text-[#0D0D0D]"
                                    : "border-[#B4975A]/50 bg-[#B4975A]/15 text-[#7A5E28]"
                              }`}
                            >
                              {isUpdatingRow ? "Updating..." : displayStatus}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Clothing Catalog Management Panel */}
          <section
            id="admin-catalog-section"
            className="border border-[#E2DDD5] bg-white/85"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2DDD5] px-5 py-4">
              <div>
                <h2 className="font-[family-name:var(--font-serif)] text-2xl font-normal text-[#0D0D0D]">
                  Clothing Catalog Management
                </h2>
                <p className="text-xs text-[#6E6A63]">
                  Live inventory, pricing, variants, and storefront visibility
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="search"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Search title, SKU, category"
                  aria-label="Search catalog garments"
                  className="border border-[#E2DDD5] bg-[#F8F7F4] px-3.5 py-2 text-xs text-[#0D0D0D] placeholder:text-[#6E6A63] focus:border-[#B4975A] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={openCreateDrawer}
                  className="border border-[#0D0D0D] bg-[#0D0D0D] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F8F7F4] transition hover:border-[#B4975A] hover:bg-[#B4975A] hover:text-[#0D0D0D]"
                >
                  + ADD GARMENT
                </button>
              </div>
            </div>

            {(isCatalogError || catalogActionError) && (
              <div
                role="alert"
                className="border-b border-red-200 bg-red-50 px-5 py-3 text-xs text-red-700"
              >
                {catalogActionError ??
                  (catalogError instanceof Error
                    ? catalogError.message
                    : "Unable to load catalog garments.")}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#E2DDD5] text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6E6A63]">
                    <th className="px-5 py-3.5">Product</th>
                    <th className="px-4 py-3.5">SKU</th>
                    <th className="px-4 py-3.5">Category</th>
                    <th className="px-4 py-3.5">Price</th>
                    <th className="px-4 py-3.5">Stock</th>
                    <th className="px-4 py-3.5">Visibility</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2DDD5]/70 text-xs">
                  {isCatalogLoading ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-5 py-8 text-center text-[#6E6A63]"
                      >
                        Loading garments from catalog...
                      </td>
                    </tr>
                  ) : filteredCatalog.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-5 py-8 text-center text-[#6E6A63]"
                      >
                        No garments in catalog yet. Click &ldquo;+ ADD
                        GARMENT&rdquo; to create one.
                      </td>
                    </tr>
                  ) : (
                    filteredCatalog.map((item) => {
                      const totalStock = getTotalProductStock(item.variants);
                      const isLowStock = totalStock <= 3;
                      const primaryImage = item.images[0] ?? "";
                      const isConfirmingDelete = confirmDeleteId === item.id;
                      const isDeletingThis =
                        deleteGarmentMutation.isPending &&
                        deleteGarmentMutation.variables === item.id;

                      return (
                        <tr
                          key={item.id}
                          className="transition hover:bg-[#F8F7F4]/70"
                        >
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              {primaryImage ? (
                                <Image
                                  src={primaryImage}
                                  alt={item.title}
                                  width={36}
                                  height={44}
                                  unoptimized
                                  className="h-11 w-9 border border-[#E2DDD5] object-cover"
                                />
                              ) : (
                                <div className="flex h-11 w-9 items-center justify-center border border-[#E2DDD5] bg-[#F8F7F4] text-[10px] text-[#6E6A63]">
                                  N/A
                                </div>
                              )}
                              <div>
                                <div className="font-medium text-[#0D0D0D]">
                                  {item.title}
                                </div>
                                <div className="text-[11px] text-[#6E6A63]">
                                  {item.subtitle} · {formatVariantSummary(item)}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-4 font-mono text-[11px] text-[#6E6A63]">
                            {formatPrimarySku(item)}
                          </td>
                          <td className="px-4 py-4 text-[#0D0D0D]">
                            {item.category}
                          </td>
                          <td className="px-4 py-4 font-medium text-[#0D0D0D]">
                            {formatNgn(item.priceNgn)}
                          </td>
                          <td className="px-4 py-4">
                            <span
                              className={
                                isLowStock
                                  ? "font-semibold text-[#B4975A]"
                                  : "text-[#0D0D0D]"
                              }
                            >
                              {totalStock} units
                            </span>
                          </td>
                          <td className="px-4 py-4">
                            <span
                              className={`inline-block px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] ${
                                item.isPublished
                                  ? "bg-[#0D0D0D] text-[#F8F7F4]"
                                  : "border border-[#E2DDD5] bg-[#F8F7F4] text-[#6E6A63]"
                              }`}
                            >
                              {item.isPublished ? "Published" : "Draft"}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-right">
                            {isConfirmingDelete ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isDeletingThis}
                                  onClick={() =>
                                    deleteGarmentMutation.mutate(item.id)
                                  }
                                  className="border border-red-600 bg-red-600 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white hover:bg-red-700 disabled:opacity-50"
                                >
                                  {isDeletingThis ? "Deleting..." : "Confirm"}
                                </button>
                                <button
                                  type="button"
                                  disabled={isDeletingThis}
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="border border-[#E2DDD5] bg-white px-2 py-1 text-[10px] uppercase tracking-[0.12em] text-[#0D0D0D] hover:border-[#0D0D0D]"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openEditDrawer(item)}
                                  className="border border-[#E2DDD5] bg-white px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-[#0D0D0D] hover:border-[#0D0D0D]"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  disabled={deleteGarmentMutation.isPending}
                                  onClick={() => setConfirmDeleteId(item.id)}
                                  className="border border-red-200 bg-white px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-red-700 hover:bg-red-50 disabled:opacity-50"
                                >
                                  Delete
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>

      {/* Add / Edit Clothing Drawer */}
      <GarmentDrawer
        key={drawerOpen ? editingGarment?.id ?? "new" : "closed"}
        isOpen={drawerOpen}
        editingGarment={editingGarment}
        onClose={() => {
          setDrawerOpen(false);
          setEditingGarment(null);
        }}
        onSave={async (payload) => {
          await saveGarmentMutation.mutateAsync(payload);
        }}
        isSaving={saveGarmentMutation.isPending}
      />
    </div>
  );
}