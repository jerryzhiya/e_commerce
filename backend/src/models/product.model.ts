import { GarmentBadge, GarmentCategory, Prisma } from "@prisma/client";
import { prisma } from "../config/prisma.js";

export interface VariantInput {
  sku: string;
  size: string;
  colorName: string;
  colorHex: string;
  stock: number;
}

export interface CreateProductInput {
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  category: GarmentCategory;
  gender: string;
  badge?: GarmentBadge;
  priceNgn: number;
  compareAt?: number | null;
  images: string[];
  variants: VariantInput[];
  isPublished?: boolean;
  isFeatured?: boolean;
}

export type UpdateProductInput = Partial<CreateProductInput>;

export interface ProductFilterInput {
  category?: GarmentCategory;
  gender?: string;
  featured?: boolean;
  search?: string;
  includeUnpublished?: boolean;
}

export const ProductModel = {
  findMany(filter: ProductFilterInput) {
    const where: Prisma.ProductWhereInput = {};

    if (!filter.includeUnpublished) {
      where.isPublished = true;
    }
    if (filter.category) {
      where.category = filter.category;
    }
    if (filter.gender) {
      where.gender = { equals: filter.gender, mode: "insensitive" };
    }
    if (typeof filter.featured === "boolean") {
      where.isFeatured = filter.featured;
    }
    if (filter.search && filter.search.trim().length > 0) {
      const q = filter.search.trim();
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { subtitle: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
      ];
    }

    return prisma.product.findMany({
      where,
      orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
    });
  },

  findById(id: string) {
    return prisma.product.findUnique({ where: { id } });
  },

  findBySlug(slug: string) {
    return prisma.product.findUnique({ where: { slug } });
  },

  create(data: CreateProductInput) {
    return prisma.product.create({
      data: {
        slug: data.slug.trim().toLowerCase(),
        title: data.title.trim(),
        subtitle: data.subtitle.trim(),
        description: data.description.trim(),
        category: data.category,
        gender: data.gender.trim(),
        badge: data.badge ?? GarmentBadge.NONE,
        priceNgn: data.priceNgn,
        compareAt: data.compareAt ?? null,
        images: data.images,
        variants: data.variants,
        isPublished: data.isPublished ?? true,
        isFeatured: data.isFeatured ?? false,
      },
    });
  },

  updateById(id: string, data: UpdateProductInput) {
    const updateData: Prisma.ProductUpdateInput = {};

    if (data.slug !== undefined) updateData.slug = data.slug.trim().toLowerCase();
    if (data.title !== undefined) updateData.title = data.title.trim();
    if (data.subtitle !== undefined) updateData.subtitle = data.subtitle.trim();
    if (data.description !== undefined) updateData.description = data.description.trim();
    if (data.category !== undefined) updateData.category = data.category;
    if (data.gender !== undefined) updateData.gender = data.gender.trim();
    if (data.badge !== undefined) updateData.badge = data.badge;
    if (data.priceNgn !== undefined) updateData.priceNgn = data.priceNgn;
    if (data.compareAt !== undefined) updateData.compareAt = data.compareAt;
    if (data.images !== undefined) updateData.images = data.images;
    if (data.variants !== undefined) updateData.variants = data.variants;
    if (data.isPublished !== undefined) updateData.isPublished = data.isPublished;
    if (data.isFeatured !== undefined) updateData.isFeatured = data.isFeatured;

    return prisma.product.update({
      where: { id },
      data: updateData,
    });
  },

  deleteById(id: string) {
    return prisma.product.delete({ where: { id } });
  },
};