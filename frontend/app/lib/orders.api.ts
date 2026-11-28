import { getApiErrorMessage, http } from "@/app/lib/axios";

export type DeliveryZone =
  | "Abuja (FCT)"
  | "Lagos Mainland & Island"
  | "Nationwide Express";

export type PaymentMethod =
  | "PAYSTACK_CARD"
  | "BANK_TRANSFER"
  | "PRIVATE_CONCIERGE";

export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED";

export type FulfillmentStatus =
  | "PROCESSING"
  | "ATELIER_FINISHING"
  | "DISPATCHED"
  | "DELIVERED"
  | "CANCELLED";

export interface BagCheckoutItem {
  productId: string;
  sku: string;
  title: string;
  size: string;
  colorName: string;
  unitPrice: number;
  quantity: number;
  imageUrl?: string;
}

export interface DeliveryAddressInput {
  fullName: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  country: string;
  zone: DeliveryZone;
}

export interface CreateOrderRequest {
  items: {
    productId: string;
    sku: string;
    size: string;
    colorName: string;
    quantity: number;
  }[];
  deliveryAddress: DeliveryAddressInput;
  paymentMethod: PaymentMethod;
  paymentReference?: string;
  conciergeNotes?: string;
}

export interface OrderItemDTO {
  productId: string;
  sku: string;
  title: string;
  size: string;
  colorName: string;
  quantity: number;
  unitPriceNgn: number;
  imageUrl?: string;
}

export interface OrderDTO {
  id: string;
  orderNumber: string;
  userId: string;
  customerName?: string;
  customerEmail?: string;
  items?: OrderItemDTO[];
  subtotalNgn: number;
  deliveryFeeNgn: number;
  totalNgn: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  fulfillmentStatus: FulfillmentStatus;
  deliveryAddress: {
    fullName: string;
    phone: string;
    street: string;
    city: string;
    state: string;
    country: string;
    zone: string;
  };
  conciergeNotes?: string;
  createdAt: string;
}

interface OrdersApiEnvelope {
  success?: boolean;
  message?: string;
  data?: {
    order?: OrderDTO;
    orders?: OrderDTO[];
  };
}

export const orderKeys = {
  all: ["orders"] as const,
  my: () => [...orderKeys.all, "my"] as const,
  admin: () => [...orderKeys.all, "admin"] as const,
};

export function estimateNigerianDeliveryFee(
  zone: DeliveryZone,
  subtotalNgn: number
): number {
  if (zone === "Abuja (FCT)") {
    return subtotalNgn >= 250_000 ? 0 : 5_000;
  }
  if (zone === "Lagos Mainland & Island") {
    return subtotalNgn >= 500_000 ? 0 : 10_000;
  }
  return 15_000;
}

export function formatNgn(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(safeAmount);
}

export async function submitOrder(
  payload: CreateOrderRequest
): Promise<OrderDTO> {
  try {
    const { data } = await http.post<OrdersApiEnvelope>(
      "/api/orders",
      payload,
      {
        withCredentials: true,
      }
    );

    if (!data?.success || !data.data?.order) {
      throw new Error(data?.message || "Unable to complete your order.");
    }

    return data.data.order;
  } catch (error) {
    throw new Error(
      getApiErrorMessage(
        error,
        "Unable to place order. Please check your details."
      )
    );
  }
}

export async function fetchMyOrders(): Promise<OrderDTO[]> {
  try {
    const { data } = await http.get<OrdersApiEnvelope>("/api/orders/my", {
      withCredentials: true,
    });

    if (data?.success === false) {
      throw new Error(data.message || "Unable to load your orders.");
    }

    if (Array.isArray(data?.data?.orders)) {
      return data.data.orders;
    }

    return [];
  } catch (error) {
    throw new Error(getApiErrorMessage(error, "Unable to load your orders."));
  }
}

export async function fetchAllOrdersForAdmin(): Promise<OrderDTO[]> {
  try {
    const { data } = await http.get<OrdersApiEnvelope>("/api/orders", {
      withCredentials: true,
    });

    if (data?.success === false) {
      throw new Error(data.message || "Unable to load store orders.");
    }

    if (Array.isArray(data?.data?.orders)) {
      return data.data.orders;
    }

    return [];
  } catch (error) {
    throw new Error(
      getApiErrorMessage(error, "Unable to load store orders.")
    );
  }
}