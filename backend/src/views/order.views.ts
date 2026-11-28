import type { Order } from "@prisma/client";

export type OrderWithUser = Order & {
  user?: {
    fullName?: string | null;
    email?: string | null;
  } | null;
};

export const OrderView = {
  toOrderDTO(order: OrderWithUser) {
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      userId: order.userId,
      customerName: order.user?.fullName ?? undefined,
      customerEmail: order.user?.email ?? undefined,
      items: order.items,
      subtotalNgn: order.subtotalNgn,
      deliveryFeeNgn: order.deliveryFeeNgn,
      totalNgn: order.totalNgn,
      paymentMethod: order.paymentMethod,
      paymentReference: order.paymentReference,
      paymentStatus: order.paymentStatus,
      fulfillmentStatus: order.fulfillmentStatus,
      deliveryAddress: order.deliveryAddress,
      conciergeNotes: order.conciergeNotes,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  },

  list(orders: OrderWithUser[]) {
    return {
      success: true,
      count: orders.length,
      data: {
        orders: orders.map(OrderView.toOrderDTO),
      },
    };
  },

  detail(order: OrderWithUser) {
    return {
      success: true,
      data: {
        order: OrderView.toOrderDTO(order),
      },
    };
  },

  created(message: string, order: OrderWithUser) {
    return {
      success: true,
      message,
      data: {
        order: OrderView.toOrderDTO(order),
      },
    };
  },

  statusUpdated(message: string, order: OrderWithUser) {
    return {
      success: true,
      message,
      data: {
        order: OrderView.toOrderDTO(order),
      },
    };
  },
};