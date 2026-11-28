import type { Product } from "@prisma/client";

export const ProductView = {
  toProductDTO(product: Product) {
    const totalStock = product.variants.reduce((sum, v) => sum + v.stock, 0);
    return {
      id: product.id,
      slug: product.slug,
      title: product.title,
      subtitle: product.subtitle,
      description: product.description,
      category: product.category,
      gender: product.gender,
      badge: product.badge,
      priceNgn: product.priceNgn,
      compareAt: product.compareAt,
      images: product.images,
      variants: product.variants,
      totalStock,
      inStock: totalStock > 0,
      isPublished: product.isPublished,
      isFeatured: product.isFeatured,
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
    };
  },

  list(products: Product[]) {
    return {
      success: true,
      count: products.length,
      data: {
        products: products.map(ProductView.toProductDTO),
      },
    };
  },

  detail(product: Product) {
    return {
      success: true,
      data: {
        product: ProductView.toProductDTO(product),
      },
    };
  },

  created(message: string, product: Product) {
    return {
      success: true,
      message,
      data: {
        product: ProductView.toProductDTO(product),
      },
    };
  },

  updated(message: string, product: Product) {
    return {
      success: true,
      message,
      data: {
        product: ProductView.toProductDTO(product),
      },
    };
  },

  deleted(id: string) {
    return {
      success: true,
      message: "Garment removed from catalog",
      data: { id },
    };
  },
};