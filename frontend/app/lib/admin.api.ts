import { getApiErrorMessage, http } from "@/app/lib/axios";

export type GarmentCategory =
  | "EVENING"
  | "OUTERWEAR"
  | "TAILORING"
  | "KNITWEAR"
  | "RESORT"
  | "ACCESSORIES";

export type GarmentBadge =
  | "NONE"
  | "NEW_SEASON"
  | "LIMITED_RUN"
  | "ATELIER";

export type BackendFulfillmentStatus =
  | "PROCESSING"
  | "ATELIER_FINISHING"
  | "DISPATCHED"
  | "DELIVERED"
  | "CANCELLED";

export type FulfillmentTabStatus =
  | "All Orders"
  | "Processing"
  | "Shipped"
  | "Delivered";

export interface ProductVariantInput {
  sku: string;
  size: string;
  colorName: string;
  colorHex: string;
  stock: number;
}

export interface ProductRecord {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  category: GarmentCategory | string;
  gender: string;
  badge: GarmentBadge;
  priceNgn: number;
  compareAt: number | null;
  images: string[];
  variants: ProductVariantInput[];
  isPublished: boolean;
  isFeatured: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface UpsertProductPayload {
  id?: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  category: GarmentCategory | string;
  gender: string;
  badge?: GarmentBadge;
  priceNgn: number;
  compareAt?: number | null;
  images: string[];
  variants: ProductVariantInput[];
  isPublished?: boolean;
  isFeatured?: boolean;
}

export interface AdminOrderRow {
  id: string;
  orderNumber: string;
  dateLabel: string;
  clientName: string;
  clientTier: string;
  garmentTitle: string;
  garmentImage: string;
  sizeColor: string;
  totalNgn: number;
  paymentStatus: string;
  fulfillmentStatus: BackendFulfillmentStatus;
}

export interface UpdateOrderFulfillmentInput {
  orderId: string;
  fulfillmentStatus: BackendFulfillmentStatus;
}

interface ApiEnvelope<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

interface RawOrderItem {
  title?: string;
  size?: string;
  colorName?: string;
  imageUrl?: string;
}

interface RawDeliveryAddress {
  fullName?: string;
  zone?: string;
  city?: string;
}

interface RawBackendOrder {
  id: string;
  orderNumber?: string;
  createdAt?: string;
  totalNgn?: number;
  paymentStatus?: string;
  fulfillmentStatus?: BackendFulfillmentStatus;
  items?: RawOrderItem[];
  deliveryAddress?: RawDeliveryAddress;
  user?: {
    fullName?: string;
    tier?: string;
  };
}

export const adminKeys = {
  all: ["admin"] as const,
  orders: () => [...adminKeys.all, "orders"] as const,
  products: () => [...adminKeys.all, "products"] as const,
};

export function getTotalProductStock(
  variants: readonly Pick<ProductVariantInput, "stock">[]
): number {
  return variants.reduce(
    (sum, variant) => sum + (Number(variant.stock) || 0),
    0
  );
}

function formatOrderDate(iso?: string): string {
  if (!iso) return "";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString("en-NG", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function normalizeAdminOrderRow(
  raw: RawBackendOrder | AdminOrderRow
): AdminOrderRow {
  if ("garmentTitle" in raw && "sizeColor" in raw && "dateLabel" in raw) {
    return raw;
  }

  const order = raw as RawBackendOrder;
  const firstItem = Array.isArray(order.items) ? order.items[0] : undefined;
  const extraCount = Array.isArray(order.items)
    ? Math.max(0, order.items.length - 1)
    : 0;

  const baseTitle = firstItem?.title ?? "D & N Garment";
  const garmentTitle =
    extraCount > 0 ? `${baseTitle} +${extraCount} more` : baseTitle;

  const sizeColor =
    [firstItem?.size, firstItem?.colorName].filter(Boolean).join(" · ") ||
    "Standard";

  return {
    id: String(order.id),
    orderNumber: String(order.orderNumber ?? order.id),
    dateLabel: formatOrderDate(order.createdAt),
    clientName:
      order.deliveryAddress?.fullName ??
      order.user?.fullName ??
      "Maison Client",
    clientTier:
      order.user?.tier ??
      order.deliveryAddress?.zone ??
      order.deliveryAddress?.city ??
      "Client",
    garmentTitle,
    garmentImage: firstItem?.imageUrl ?? "",
    sizeColor,
    totalNgn: Number(order.totalNgn ?? 0),
    paymentStatus: String(order.paymentStatus ?? "PENDING"),
    fulfillmentStatus: order.fulfillmentStatus ?? "PROCESSING",
  };
}

function extractProductList(
  payload:
    | ApiEnvelope<ProductRecord[] | { products?: ProductRecord[] }>
    | undefined
): ProductRecord[] {
  if (!payload || payload.success === false) {
    throw new Error(payload?.message ?? "Unable to load garments from catalog.");
  }

  if (Array.isArray(payload.data)) {
    return payload.data;
  }

  if (payload.data && Array.isArray(payload.data.products)) {
    return payload.data.products;
  }

  throw new Error("Unexpected product list response format from API.");
}

function extractProductItem(
  payload:
    | ApiEnvelope<ProductRecord | { product?: ProductRecord }>
    | undefined,
  fallbackMessage: string
): ProductRecord {
  if (!payload || payload.success === false || !payload.data) {
    throw new Error(payload?.message ?? fallbackMessage);
  }

  if ("id" in payload.data && typeof payload.data.id === "string") {
    return payload.data;
  }

  if ("product" in payload.data && payload.data.product) {
    return payload.data.product;
  }

  throw new Error("Unexpected product response format from API.");
}

export async function fetchAdminProducts(): Promise<ProductRecord[]> {
  try {
    const { data } = await http.get<
      ApiEnvelope<ProductRecord[] | { products?: ProductRecord[] }>
    >("/api/products", {
      params: { includeUnpublished: true },
    });

    return extractProductList(data);
  } catch (error) {
    throw new Error(
      getApiErrorMessage(error, "Unable to load garments from catalog.")
    );
  }
}

export async function saveProductItem(
  payload: UpsertProductPayload
): Promise<ProductRecord> {
  const { id, ...body } = payload;
  const normalizedBody = {
    ...body,
    slug: body.slug.trim().toLowerCase(),
    title: body.title.trim(),
    subtitle: body.subtitle.trim(),
    description: body.description.trim(),
    gender: body.gender.trim(),
    badge: body.badge ?? "NONE",
    compareAt: body.compareAt ?? null,
    images: body.images.map((url) => url.trim()).filter(Boolean),
    variants: body.variants.map((variant) => ({
      sku: variant.sku.trim().toUpperCase(),
      size: variant.size.trim(),
      colorName: variant.colorName.trim(),
      colorHex: variant.colorHex.trim(),
      stock: Number(variant.stock),
    })),
    isPublished: body.isPublished ?? true,
    isFeatured: body.isFeatured ?? false,
  };

  try {
    if (id) {
      const { data } = await http.put<
        ApiEnvelope<ProductRecord | { product?: ProductRecord }>
      >(`/api/products/${id}`, normalizedBody);
      return extractProductItem(data, "Unable to update garment.");
    }

    const { data } = await http.post<
      ApiEnvelope<ProductRecord | { product?: ProductRecord }>
    >("/api/products", normalizedBody);
    return extractProductItem(data, "Unable to create garment.");
  } catch (error) {
    throw new Error(getApiErrorMessage(error, "Failed to save garment."));
  }
}

export async function deleteProductItem(id: string): Promise<string> {
  try {
    const { data } = await http.delete<ApiEnvelope<{ id?: string }>>(
      `/api/products/${id}`
    );

    if (data && data.success === false) {
      throw new Error(data.message ?? "Unable to delete garment.");
    }

    return id;
  } catch (error) {
    throw new Error(getApiErrorMessage(error, "Failed to delete garment."));
  }
}

export async function fetchAdminOrders(): Promise<AdminOrderRow[]> {
  try {
    const { data } = await http.get<
      ApiEnvelope<
        | (RawBackendOrder | AdminOrderRow)[]
        | { orders?: (RawBackendOrder | AdminOrderRow)[] }
      >
    >("/api/orders");

    if (!data || data.success === false) {
      throw new Error(data?.message ?? "Unable to load orders.");
    }

    const list = Array.isArray(data.data)
      ? data.data
      : data.data && Array.isArray(data.data.orders)
        ? data.data.orders
        : null;

    if (!list) {
      throw new Error("Unexpected orders response format from API.");
    }

    return list.map(normalizeAdminOrderRow);
  } catch (error) {
    throw new Error(getApiErrorMessage(error, "Unable to load orders."));
  }
}

export async function updateAdminOrderFulfillment(
  input: UpdateOrderFulfillmentInput
): Promise<void> {
  try {
    const { data } = await http.patch<ApiEnvelope<unknown>>(
      `/api/orders/${input.orderId}/status`,
      { fulfillmentStatus: input.fulfillmentStatus }
    );

    if (data && data.success === false) {
      throw new Error(data.message ?? "Unable to update fulfillment status.");
    }
  } catch (error) {
    throw new Error(
      getApiErrorMessage(error, "Unable to update fulfillment status.")
    );
  }
}

export async function uploadGarmentImagesToCloudinary(
  files: File[]
): Promise<string[]> {
  try {
    const formData = new FormData();
    for (const file of files) {
      formData.append("images", file);
    }

    const { data } = await http.post<
      ApiEnvelope<{ urls?: string[] } | string[]>
    >("/api/uploads/images", formData, {
      headers: {
        // Let Axios / browser set multipart boundary automatically
        "Content-Type": undefined as unknown as string,
      },
    });

    if (!data || data.success === false) {
      throw new Error(data?.message ?? "Unable to upload gallery images.");
    }

    if (Array.isArray(data.data)) {
      return data.data;
    }

    if (data.data && Array.isArray(data.data.urls)) {
      return data.data.urls;
    }

    throw new Error("Unexpected upload response format from API.");
  } catch (error) {
    throw new Error(
      getApiErrorMessage(error, "Unable to upload gallery images.")
    );
  }
}