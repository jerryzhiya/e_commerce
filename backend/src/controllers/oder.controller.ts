import crypto from "node:crypto";
import type { Request, Response } from "express";
import { FulfillmentStatus, PaymentStatus } from "@prisma/client";
import { z } from "zod";
import { ProductModel } from "../models/product.model.js";
import { OrderModel } from "../models/order.model.js";
import { UserModel } from "../models/userModels.js";
import { OrderView } from "../views/order.views.js";
import { sendOrderConfirmationEmail } from "../utils/mailer.js";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid order ID");

const createOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid product ID"),
        sku: z.string().trim().min(1),
        size: z.string().trim().min(1),
        colorName: z.string().trim().min(1),
        quantity: z.coerce.number().int().min(1).max(20),
      })
    )
    .min(1, "Your shopping bag is empty"),
  deliveryAddress: z.object({
    fullName: z.string().trim().min(2),
    phone: z.string().trim().min(6),
    street: z.string().trim().min(3),
    city: z.string().trim().min(2),
    state: z.string().trim().min(2),
    country: z.string().trim().optional().default("Nigeria"),
    zone: z.string().trim().min(2),
  }),
  paymentMethod: z.enum(["PAYSTACK_CARD", "BANK_TRANSFER", "PRIVATE_CONCIERGE"]),
  paymentReference: z.string().trim().max(120).optional(),
  conciergeNotes: z.string().trim().max(1000).optional(),
});

const updateOrderStatusSchema = z.object({
  fulfillmentStatus: z.nativeEnum(FulfillmentStatus).optional(),
  paymentStatus: z.nativeEnum(PaymentStatus).optional(),
  paymentReference: z.string().trim().max(120).nullable().optional(),
});

function calculateDeliveryFeeNgn(zone: string, subtotalNgn: number): number {
  const normalized = zone.toLowerCase();
  if (normalized.includes("abuja") || normalized.includes("fct")) {
    return subtotalNgn >= 250_000 ? 0 : 5_000;
  }
  if (normalized.includes("lagos")) {
    return subtotalNgn >= 500_000 ? 0 : 10_000;
  }
  return 15_000;
}

function generateOrderNumber(): string {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `DN-${stamp}-${suffix}`;
}

export const OrderController = {
  async create(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Please create an account or sign in before placing an order.",
        });
      }

      const parsed = createOrderSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: parsed.error.flatten().fieldErrors,
        });
      }

      let subtotalNgn = 0;
      const verifiedItems: {
        productId: string;
        sku: string;
        title: string;
        fabric?: string;
        size: string;
        colorName: string;
        unitPrice: number;
        quantity: number;
        imageUrl: string;
      }[] = [];

      const workingVariantsMap = new Map<
        string,
        {
          sku: string;
          size: string;
          colorName: string;
          colorHex: string;
          stock: number;
        }[]
      >();

      for (const reqItem of parsed.data.items) {
        const product = await ProductModel.findById(reqItem.productId);
        if (!product || !product.isPublished) {
          return res.status(404).json({
            success: false,
            message: "One or more garments in your bag are unavailable.",
          });
        }

        const currentVariants =
          workingVariantsMap.get(product.id) ??
          product.variants.map((v) => ({ ...v }));

        const variantIndex = currentVariants.findIndex(
          (v) =>
            v.sku === reqItem.sku &&
            v.size.toLowerCase() === reqItem.size.toLowerCase() &&
            v.colorName.toLowerCase() === reqItem.colorName.toLowerCase()
        );

        if (variantIndex === -1) {
          return res.status(400).json({
            success: false,
            message: `Selected variant (${reqItem.size} / ${reqItem.colorName}) not found for ${product.title}.`,
          });
        }

        const variant = currentVariants[variantIndex];
        if (variant.stock < reqItem.quantity) {
          return res.status(409).json({
            success: false,
            message: `Insufficient stock for ${product.title} (${variant.size}, ${variant.colorName}). Only ${variant.stock} left.`,
          });
        }

        currentVariants[variantIndex] = {
          ...variant,
          stock: variant.stock - reqItem.quantity,
        };
        workingVariantsMap.set(product.id, currentVariants);

        subtotalNgn += product.priceNgn * reqItem.quantity;
        verifiedItems.push({
          productId: product.id,
          sku: variant.sku,
          title: product.title,
          fabric: product.subtitle,
          size: variant.size,
          colorName: variant.colorName,
          unitPrice: product.priceNgn,
          quantity: reqItem.quantity,
          imageUrl: product.images[0] ?? "",
        });
      }

      const updatedVariantsByProduct = Array.from(
        workingVariantsMap.entries()
      ).map(([productId, variants]) => ({
        productId,
        variants,
      }));

      const deliveryFeeNgn = calculateDeliveryFeeNgn(
        parsed.data.deliveryAddress.zone,
        subtotalNgn
      );
      const totalNgn = subtotalNgn + deliveryFeeNgn;

      const order = await OrderModel.createWithStockDecrement({
        userId: req.user.id,
        orderNumber: generateOrderNumber(),
        items: verifiedItems,
        subtotalNgn,
        deliveryFeeNgn,
        totalNgn,
        paymentMethod: parsed.data.paymentMethod,
        paymentReference: parsed.data.paymentReference,
        deliveryAddress: parsed.data.deliveryAddress,
        conciergeNotes: parsed.data.conciergeNotes,
        updatedVariantsByProduct,
      });

      const accountUser =
        req.user.email ? req.user : await UserModel.findById(req.user.id);

      if (accountUser?.email) {
        try {
          await sendOrderConfirmationEmail({
            to: accountUser.email,
            fullName:
              parsed.data.deliveryAddress.fullName || accountUser.fullName,
            orderNumber: order.orderNumber,
            items: verifiedItems,
            subtotalNgn,
            deliveryFeeNgn,
            totalNgn,
            paymentMethod: parsed.data.paymentMethod,
            deliveryAddress: parsed.data.deliveryAddress,
            conciergeNotes: parsed.data.conciergeNotes,
          });
        } catch (mailError) {
          console.error("Order confirmation email delivery failed:", mailError);
        }
      }

      return res
        .status(201)
        .json(OrderView.created("D & N order confirmed", order));
    } catch (error) {
      console.error("Create order error:", error);
      return res.status(500).json({
        success: false,
        message: "Unable to place order right now.",
      });
    }
  },

  async listMyOrders(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res
          .status(401)
          .json({ success: false, message: "Authentication required." });
      }

      const orders = await OrderModel.findManyForUser(req.user.id);
      return res.status(200).json(OrderView.list(orders));
    } catch (error) {
      console.error("List user orders error:", error);
      return res
        .status(500)
        .json({ success: false, message: "Failed to load orders." });
    }
  },

  async listAllForAdmin(_req: Request, res: Response) {
    try {
      const orders = await OrderModel.findAllForAdmin();
      return res.status(200).json(OrderView.list(orders));
    } catch (error) {
      console.error("Admin list orders error:", error);
      return res
        .status(500)
        .json({ success: false, message: "Failed to load all orders." });
    }
  },

  async getOne(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res
          .status(401)
          .json({ success: false, message: "Authentication required." });
      }

      const idCheck = objectIdSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        return res
          .status(400)
          .json({ success: false, message: "Invalid order ID." });
      }

      const order = await OrderModel.findById(idCheck.data);
      if (!order) {
        return res
          .status(404)
          .json({ success: false, message: "Order not found." });
      }

      if (req.user.role !== "ADMIN" && order.userId !== req.user.id) {
        return res.status(403).json({
          success: false,
          message: "You do not have permission to view this order.",
        });
      }

      return res.status(200).json(OrderView.detail(order));
    } catch (error) {
      console.error("Get order error:", error);
      return res
        .status(500)
        .json({ success: false, message: "Failed to load order." });
    }
  },

  async updateStatus(req: Request, res: Response) {
    try {
      const idCheck = objectIdSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        return res
          .status(400)
          .json({ success: false, message: "Invalid order ID." });
      }

      const parsed = updateOrderStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: parsed.error.flatten().fieldErrors,
        });
      }

      const existing = await OrderModel.findById(idCheck.data);
      if (!existing) {
        return res
          .status(404)
          .json({ success: false, message: "Order not found." });
      }

      const updated = await OrderModel.updateStatusById(
        idCheck.data,
        parsed.data
      );
      return res
        .status(200)
        .json(OrderView.statusUpdated("Order status updated", updated));
    } catch (error) {
      console.error("Update order status error:", error);
      return res
        .status(500)
        .json({ success: false, message: "Failed to update order status." });
    }
  },
};