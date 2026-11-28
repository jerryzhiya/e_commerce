import { getApiErrorMessage, http } from "@/app/lib/axios";

export interface CreateOrderPayload {
  items: {
    productId: string;
    sku: string;
    size: string;
    colorName: string;
    quantity: number;
  }[];
  deliveryAddress: {
    fullName: string;
    phone: string;
    street: string;
    city: string;
    state: string;
    country?: string;
    zone: string;
  };
  paymentMethod: "PAYSTACK_CARD" | "BANK_TRANSFER" | "PRIVATE_CONCIERGE";
  paymentReference?: string;
  conciergeNotes?: string;
}

export async function createOrder(payload: CreateOrderPayload) {
  try {
    const { data } = await http.post("/api/orders", payload);
    return data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error, "Unable to place order."));
  }
}

export async function fetchMyOrders() {
  try {
    const { data } = await http.get("/api/orders/my");
    return data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error, "Unable to load your orders."));
  }
}