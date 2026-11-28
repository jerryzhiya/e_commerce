import {
  FulfillmentStatus,
  PaymentStatus,
  Prisma,
} from "@prisma/client";
import { prisma } from "../config/prisma.js";

export interface CheckoutItemInput {
  productId: string;
  sku: string;
  size: string;
  colorName: string;
  quantity: number;
}

export interface DeliveryAddressInput {
  fullName: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  country?: string;
  zone: string;
}

export interface CreateVerifiedOrderInput {
  userId: string;
  orderNumber: string;
  items: {
    productId: string;
    sku: string;
    title: string;
    fabric?: string;
    size: string;
    colorName: string;
    unitPrice: number;
    quantity: number;
    imageUrl: string;
  }[];
  subtotalNgn: number;
  deliveryFeeNgn: number;
  totalNgn: number;
  paymentMethod: string;
  paymentReference?: string;
  deliveryAddress: DeliveryAddressInput;
  conciergeNotes?: string;
  updatedVariantsByProduct: {
    productId: string;
    variants: {
      sku: string;
      size: string;
      colorName: string;
      colorHex: string;
      stock: number;
    }[];
  }[];
}

export const OrderModel = {
  findManyForUser(userId: string) {
    return prisma.order.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
  },

  findAllForAdmin() {
    return prisma.order.findMany({
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            tier: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  findById(id: string) {
    return prisma.order.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            tier: true,
          },
        },
      },
    });
  },

  async createWithStockDecrement(input: CreateVerifiedOrderInput) {
    return prisma.$transaction(async (tx) => {
      for (const item of input.updatedVariantsByProduct) {
        await tx.product.update({
          where: { id: item.productId },
          data: { variants: item.variants },
        });
      }

      return tx.order.create({
        data: {
          orderNumber: input.orderNumber,
          userId: input.userId,
          items: input.items,
          subtotalNgn: input.subtotalNgn,
          deliveryFeeNgn: input.deliveryFeeNgn,
          totalNgn: input.totalNgn,
          paymentMethod: input.paymentMethod,
          paymentReference: input.paymentReference ?? null,
          paymentStatus: PaymentStatus.PENDING,
          fulfillmentStatus: FulfillmentStatus.PROCESSING,
          deliveryAddress: {
            fullName: input.deliveryAddress.fullName,
            phone: input.deliveryAddress.phone,
            street: input.deliveryAddress.street,
            city: input.deliveryAddress.city,
            state: input.deliveryAddress.state,
            country: input.deliveryAddress.country ?? "Nigeria",
            zone: input.deliveryAddress.zone,
          },
          conciergeNotes: input.conciergeNotes ?? null,
        },
      });
    });
  },

  updateStatusById(
    id: string,
    statuses: {
      fulfillmentStatus?: FulfillmentStatus;
      paymentStatus?: PaymentStatus;
      paymentReference?: string | null;
    }
  ) {
    const data: Prisma.OrderUpdateInput = {};
    if (statuses.fulfillmentStatus !== undefined) {
      data.fulfillmentStatus = statuses.fulfillmentStatus;
    }
    if (statuses.paymentStatus !== undefined) {
      data.paymentStatus = statuses.paymentStatus;
    }
    if (statuses.paymentReference !== undefined) {
      data.paymentReference = statuses.paymentReference;
    }

    return prisma.order.update({
      where: { id },
      data,
    });
  },
};