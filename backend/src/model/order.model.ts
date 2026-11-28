import { FulfillmentStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "../config/prisma.js"; // Adjust path to your Prisma client instance

export interface OrderItemInput {
  productId: string;
  sku: string;
  title: string;
  fabric?: string;
  size: string;
  colorName: string;
  unitPrice: number;
  quantity: number;
  imageUrl: string;
}

export interface OrderDeliveryAddressInput {
  fullName: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  country: string;
  zone: string;
}

export interface ProductVariantStockInput {
  sku: string;
  size: string;
  colorName: string;
  colorHex: string;
  stock: number;
}

export interface CreateOrderWithStockInput {
  userId: string;
  orderNumber: string;
  items: OrderItemInput[];
  subtotalNgn: number;
  deliveryFeeNgn: number;
  totalNgn: number;
  paymentMethod: "PAYSTACK_CARD" | "BANK_TRANSFER" | "PRIVATE_CONCIERGE";
  paymentReference?: string;
  deliveryAddress: OrderDeliveryAddressInput;
  conciergeNotes?: string;
  updatedVariantsByProduct: {
    productId: string;
    variants: ProductVariantStockInput[];
  }[];
}

export interface UpdateOrderStatusInput {
  fulfillmentStatus?: FulfillmentStatus;
  paymentStatus?: PaymentStatus;
  paymentReference?: string | null;
}

export const OrderModel = {
  async createWithStockDecrement(input: CreateOrderWithStockInput) {
    const {
      userId,
      orderNumber,
      items,
      subtotalNgn,
      deliveryFeeNgn,
      totalNgn,
      paymentMethod,
      paymentReference,
      deliveryAddress,
      conciergeNotes,
      updatedVariantsByProduct,
    } = input;

    return prisma.$transaction(async (tx) => {
      for (const entry of updatedVariantsByProduct) {
        await tx.product.update({
          where: { id: entry.productId },
          data: {
            variants: entry.variants,
          },
        });
      }

      return tx.order.create({
        data: {
          orderNumber,
          userId,
          items,
          subtotalNgn,
          deliveryFeeNgn,
          totalNgn,
          paymentMethod,
          paymentStatus: paymentReference ? PaymentStatus.PAID : PaymentStatus.PENDING,
          fulfillmentStatus: FulfillmentStatus.PROCESSING,
          deliveryAddress,
          ...(paymentReference !== undefined ? { paymentReference } : {}),
          ...(conciergeNotes !== undefined ? { conciergeNotes } : {}),
        },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
            },
          },
        },
      });
    });
  },

  async findManyForUser(userId: string) {
    return prisma.order.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
  },

  async findAllForAdmin() {
    return prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });
  },

  async findById(id: string) {
    return prisma.order.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });
  },

  async updateStatusById(id: string, data: UpdateOrderStatusInput) {
    return prisma.order.update({
      where: { id },
      data: {
        ...(data.fulfillmentStatus !== undefined
          ? { fulfillmentStatus: data.fulfillmentStatus }
          : {}),
        ...(data.paymentStatus !== undefined
          ? { paymentStatus: data.paymentStatus }
          : {}),
        ...(data.paymentReference !== undefined
          ? { paymentReference: data.paymentReference }
          : {}),
      },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });
  },
};