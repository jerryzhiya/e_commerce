import type { Request, Response } from "express";
import { GarmentBadge, GarmentCategory } from "@prisma/client";
import { z } from "zod";
import { ProductModel } from "../models/product.model.js";
import { ProductView } from "../views/product.views.js";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid ID format");

const variantSchema = z.object({
  sku: z.string().trim().min(2),
  size: z.string().trim().min(1),
  colorName: z.string().trim().min(1),
  colorHex: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Invalid hex color"),
  stock: z.coerce.number().int().min(0),
});

const createProductSchema = z.object({
  slug: z.string().trim().min(2).max(160),
  title: z.string().trim().min(2).max(180),
  subtitle: z.string().trim().min(2).max(220),
  description: z.string().trim().min(5).max(3000),
  category: z.nativeEnum(GarmentCategory),
  gender: z.string().trim().min(2).max(40),
  badge: z.nativeEnum(GarmentBadge).optional().default(GarmentBadge.NONE),
  priceNgn: z.coerce.number().int().positive("Price in NGN must be greater than 0"),
  compareAt: z.coerce.number().int().positive().nullable().optional(),
  images: z.array(z.string().trim().min(1)).min(1, "At least one image is required"),
  variants: z.array(variantSchema).min(1, "At least one size/color variant is required"),
  isPublished: z.boolean().optional().default(true),
  isFeatured: z.boolean().optional().default(false),
});

const updateProductSchema = createProductSchema.partial();

function getPrismaErrorCode(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "code" in error) {
    return (error as { code?: string }).code;
  }
  return undefined;
}

export const ProductController = {
  async list(req: Request, res: Response) {
    try {
      const categoryParam =
        typeof req.query.category === "string" ? req.query.category : undefined;
      const category =
        categoryParam &&
        Object.values(GarmentCategory).includes(categoryParam as GarmentCategory)
          ? (categoryParam as GarmentCategory)
          : undefined;

      const gender =
        typeof req.query.gender === "string" ? req.query.gender : undefined;
      const search =
        typeof req.query.search === "string" ? req.query.search : undefined;
      const featured =
        req.query.featured === "true"
          ? true
          : req.query.featured === "false"
            ? false
            : undefined;

      const includeUnpublished =
        req.query.includeUnpublished === "true" && req.user?.role === "ADMIN";

      const products = await ProductModel.findMany({
        category,
        gender,
        featured,
        search,
        includeUnpublished,
      });

      return res.status(200).json(ProductView.list(products));
    } catch (error) {
      console.error("List products error:", error);
      return res
        .status(500)
        .json({ success: false, message: "Failed to load catalog" });
    }
  },

  async getOne(req: Request, res: Response) {
    try {
      const param = String(req.params.idOrSlug ?? "");
      const isObjectId = /^[a-f\d]{24}$/i.test(param);

      const product = isObjectId
        ? await ProductModel.findById(param)
        : await ProductModel.findBySlug(param.toLowerCase());

      if (!product || (!product.isPublished && req.user?.role !== "ADMIN")) {
        return res
          .status(404)
          .json({ success: false, message: "Garment not found" });
      }

      return res.status(200).json(ProductView.detail(product));
    } catch (error) {
      console.error("Get product error:", error);
      return res
        .status(500)
        .json({ success: false, message: "Failed to load garment" });
    }
  },

  async create(req: Request, res: Response) {
    try {
      const parsed = createProductSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: parsed.error.flatten().fieldErrors,
        });
      }

      const normalizedSlug = parsed.data.slug.toLowerCase();
      const existingSlug = await ProductModel.findBySlug(normalizedSlug);
      if (existingSlug) {
        return res.status(409).json({
          success: false,
          message: "A garment with this slug already exists",
        });
      }

      const created = await ProductModel.create({
        ...parsed.data,
        slug: normalizedSlug,
        compareAt: parsed.data.compareAt ?? null,
      });

      return res
        .status(201)
        .json(ProductView.created("Garment added to D & N catalog", created));
    } catch (error) {
      if (getPrismaErrorCode(error) === "P2002") {
        return res.status(409).json({
          success: false,
          message: "A garment with this slug already exists",
        });
      }
      console.error("Create product error:", error);
      return res
        .status(500)
        .json({ success: false, message: "Failed to create garment" });
    }
  },

  async update(req: Request, res: Response) {
    try {
      const idCheck = objectIdSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        return res
          .status(400)
          .json({ success: false, message: "Invalid garment ID" });
      }

      const parsed = updateProductSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: parsed.error.flatten().fieldErrors,
        });
      }

      const updateData = {
        ...parsed.data,
        ...(parsed.data.slug ? { slug: parsed.data.slug.toLowerCase() } : {}),
      };

      const updated = await ProductModel.updateById(idCheck.data, updateData);
      return res
        .status(200)
        .json(ProductView.updated("Garment updated", updated));
    } catch (error) {
      const code = getPrismaErrorCode(error);
      if (code === "P2025") {
        return res
          .status(404)
          .json({ success: false, message: "Garment not found" });
      }
      if (code === "P2002") {
        return res.status(409).json({
          success: false,
          message: "A garment with this slug already exists",
        });
      }
      console.error("Update product error:", error);
      return res
        .status(500)
        .json({ success: false, message: "Failed to update garment" });
    }
  },

  async remove(req: Request, res: Response) {
    try {
      const idCheck = objectIdSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        return res
          .status(400)
          .json({ success: false, message: "Invalid garment ID" });
      }

      await ProductModel.deleteById(idCheck.data);
      return res.status(200).json(ProductView.deleted(idCheck.data));
    } catch (error) {
      if (getPrismaErrorCode(error) === "P2025") {
        return res
          .status(404)
          .json({ success: false, message: "Garment not found" });
      }
      console.error("Delete product error:", error);
      return res
        .status(500)
        .json({ success: false, message: "Failed to delete garment" });
    }
  },
};