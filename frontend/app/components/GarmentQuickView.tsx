"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { formatNgn, type BagCheckoutItem } from "@/app/lib/orders.api";
import type { EditorialGarment } from "@/app/components/storefront/landingpage";

export interface GarmentVariantOption {
  sku: string;
  size: string;
  colorName: string;
  colorHex: string;
  stock: number;
}

export interface QuickViewGarment extends EditorialGarment {
  subtitle: string | undefined;
  description: string | undefined;
  variants: GarmentVariantOption[] | undefined;
}

interface GarmentQuickViewDrawerProps {
  garment: QuickViewGarment | null;
  isWishlisted: boolean;
  onClose: () => void;
  onToggleWishlist: (id: string) => void;
  onConfirmAddToBag: (garment: QuickViewGarment, item: BagCheckoutItem) => void;
}

function buildFallbackVariants(garment: QuickViewGarment): GarmentVariantOption[] {
  if (Array.isArray(garment.variants) && garment.variants.length > 0) {
    return garment.variants;
  }

  const baseSize = garment.defaultSize || "M";
  const baseColor = garment.defaultColor || "Obsidian";
  const sizes = Array.from(new Set(["S", baseSize, "L"].filter(Boolean)));

  return sizes.map((size, index) => ({
    sku: `${garment.sku}-${size}-${index + 1}`,
    size,
    colorName: baseColor,
    colorHex: "#0D0D0D",
    stock: size === baseSize ? 8 : 5,
  }));
}

export function GarmentQuickViewDrawer({
  garment,
  isWishlisted,
  onClose,
  onToggleWishlist,
  onConfirmAddToBag,
}: GarmentQuickViewDrawerProps) {
  const variants = useMemo(
    () => (garment ? buildFallbackVariants(garment) : []),
    [garment]
  );

  const colorOptions = useMemo(() => {
    const map = new Map<string, { colorName: string; colorHex: string }>();
    for (const v of variants) {
      if (!map.has(v.colorName)) {
        map.set(v.colorName, {
          colorName: v.colorName,
          colorHex: v.colorHex || "#0D0D0D",
        });
      }
    }
    return Array.from(map.values());
  }, [variants]);

  const preferredVariant = useMemo(() => {
    if (!garment || variants.length === 0) return undefined;

    return (
      variants.find(
        (v) =>
          v.stock > 0 &&
          (v.size === garment.defaultSize || v.colorName === garment.defaultColor)
      ) ??
      variants.find((v) => v.stock > 0) ??
      variants[0]
    );
  }, [garment, variants]);

  const [selectedColor, setSelectedColor] = useState(
    () => preferredVariant?.colorName ?? ""
  );
  const [selectedSize, setSelectedSize] = useState(
    () => preferredVariant?.size ?? ""
  );
  const [quantity, setQuantity] = useState<number>(1);

  useEffect(() => {
    if (!garment) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [garment, onClose]);

  const activeColor = colorOptions.some(
    (option) => option.colorName === selectedColor
  )
    ? selectedColor
    : preferredVariant?.colorName ?? colorOptions[0]?.colorName ?? "";

  const sizesForColor = useMemo(() => {
    const matching = variants.filter((v) => v.colorName === activeColor);
    return matching.length > 0 ? matching : variants;
  }, [variants, activeColor]);

  const activeSize = sizesForColor.some((v) => v.size === selectedSize)
    ? selectedSize
    : preferredVariant &&
        sizesForColor.some((v) => v.size === preferredVariant.size)
      ? preferredVariant.size
      : (sizesForColor.find((v) => v.stock > 0) ?? sizesForColor[0])?.size ?? "";

  const activeVariant = useMemo(() => {
    return (
      variants.find(
        (v) => v.colorName === activeColor && v.size === activeSize
      ) ??
      sizesForColor.find((v) => v.size === activeSize) ??
      sizesForColor[0] ?? {
        sku: garment?.sku ?? "DN-ITEM",
        size: garment?.defaultSize ?? "M",
        colorName: garment?.defaultColor ?? "Obsidian",
        colorHex: "#0D0D0D",
        stock: 0,
      }
    );
  }, [variants, sizesForColor, activeColor, activeSize, garment]);

  const availableStock = Math.max(0, Number(activeVariant.stock) || 0);
  const isOutOfStock = availableStock <= 0;
  const safeQuantity =
    availableStock > 0 ? Math.min(quantity, availableStock) : 1;

  if (!garment) return null;

  const handleSelectColor = (colorName: string) => {
    setSelectedColor(colorName);
    const candidates = variants.filter((v) => v.colorName === colorName);
    const inStockMatch =
      candidates.find((v) => v.size === activeSize && v.stock > 0) ??
      candidates.find((v) => v.stock > 0) ??
      candidates[0];
    if (inStockMatch) {
      setSelectedSize(inStockMatch.size);
    }
    setQuantity(1);
  };

  const handleAdd = () => {
    if (isOutOfStock) return;
    onConfirmAddToBag(garment, {
      productId: garment.id,
      sku: activeVariant.sku || garment.sku,
      title: garment.title,
      size: activeVariant.size,
      colorName: activeVariant.colorName,
      unitPrice: garment.priceNgn,
      quantity: safeQuantity,
      imageUrl: garment.image,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`${garment.title} quick view`}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-lg flex-col overflow-y-auto bg-[#F8F7F4] text-[#0D0D0D] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2DDD5] bg-[#0D0D0D] px-6 py-4 text-[#F8F7F4]">
          <div>
            <p className="text-[9px] font-medium uppercase tracking-[0.22em] text-[#B4975A]">
              {garment.tag} · SKU {activeVariant.sku}
            </p>
            <h2 className="mt-0.5 font-[family-name:var(--font-serif)] text-xl font-normal">
              Quick View
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick view"
            className="border border-white/20 px-3 py-1.5 text-xs text-[#E2DDD5] transition hover:border-[#B4975A] hover:text-[#B4975A]"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 p-6">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-12">
            <div className="relative aspect-[3/4] overflow-hidden bg-[#E6E2DB] sm:col-span-5">
              <Image
                src={garment.image}
                alt={garment.title}
                fill
                sizes="(max-width: 640px) 100vw, 41vw"
                unoptimized
                className="h-full w-full object-cover"
              />
            </div>

            <div className="flex flex-col justify-between sm:col-span-7">
              <div>
                <p className="text-[9px] font-medium uppercase tracking-[0.18em] text-[#6E6A63]">
                  {garment.fabric}
                </p>
                <h3 className="mt-1.5 font-[family-name:var(--font-serif)] text-2xl font-medium text-[#0D0D0D]">
                  {garment.title}
                </h3>
                <p className="mt-2 text-sm font-semibold tracking-wide text-[#0D0D0D]">
                  {formatNgn(garment.priceNgn)}
                </p>
                <p className="mt-3 text-xs leading-relaxed text-[#6E6A63]">
                  {garment.description ||
                    garment.subtitle ||
                    "Tailored silhouette finished with atelier precision for Abuja and nationwide client delivery."}
                </p>
              </div>

              {/* Live Variant Stock Indicator */}
              <div className="mt-4 border-t border-[#E2DDD5] pt-3">
                <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.16em]">
                  <span className="text-[#6E6A63]">Variant Availability</span>
                  {isOutOfStock ? (
                    <span className="font-semibold text-red-700">
                      Sold Out
                    </span>
                  ) : availableStock <= 3 ? (
                    <span className="font-semibold text-[#9A6B1F]">
                      Low Stock · {availableStock} left
                    </span>
                  ) : (
                    <span className="font-semibold text-[#0D0D0D]">
                      In Stock · {availableStock} available
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Color Variant Selector */}
          <div className="space-y-2.5 border-t border-[#E2DDD5] pt-5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#6E6A63]">
                Color Variant
              </span>
              <span className="text-xs font-medium text-[#0D0D0D]">
                {activeVariant.colorName}
              </span>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {colorOptions.map((option) => {
                const isSelected = option.colorName === activeColor;
                return (
                  <button
                    key={option.colorName}
                    type="button"
                    onClick={() => handleSelectColor(option.colorName)}
                    className={`inline-flex items-center gap-2.5 border px-3.5 py-2 text-xs transition ${
                      isSelected
                        ? "border-[#0D0D0D] bg-[#0D0D0D] text-[#F8F7F4]"
                        : "border-[#E2DDD5] bg-white text-[#0D0D0D] hover:border-[#0D0D0D]"
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-black/20"
                      style={{ backgroundColor: option.colorHex }}
                    />
                    <span>{option.colorName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Size Selector */}
          <div className="space-y-2.5 border-t border-[#E2DDD5] pt-5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#6E6A63]">
                Size
              </span>
              <span className="text-[10px] uppercase tracking-[0.14em] text-[#6E6A63]">
                Selected: {activeVariant.size}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
              {sizesForColor.map((variantOption) => {
                const isSelected = variantOption.size === activeVariant.size;
                const variantSoldOut = (Number(variantOption.stock) || 0) <= 0;
                return (
                  <button
                    key={`${variantOption.sku}-${variantOption.size}`}
                    type="button"
                    disabled={variantSoldOut}
                    onClick={() => {
                      setSelectedSize(variantOption.size);
                      setQuantity(1);
                    }}
                    className={`flex flex-col items-center justify-center border py-2.5 text-xs transition ${
                      variantSoldOut
                        ? "cursor-not-allowed border-[#E2DDD5] bg-[#E2DDD5]/40 text-[#6E6A63]/60 line-through"
                        : isSelected
                          ? "border-[#B4975A] bg-[#0D0D0D] font-semibold text-[#F8F7F4]"
                          : "border-[#E2DDD5] bg-white text-[#0D0D0D] hover:border-[#0D0D0D]"
                    }`}
                  >
                    <span>{variantOption.size}</span>
                    <span className="mt-0.5 text-[9px] opacity-75">
                      {variantSoldOut ? "0 left" : `${variantOption.stock} in stock`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity Selector */}
          <div className="flex items-center justify-between border-t border-[#E2DDD5] pt-5">
            <div>
              <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#6E6A63]">
                Quantity
              </span>
              <span className="text-[11px] text-[#6E6A63]">
                Max {Math.max(1, availableStock)} for this variant
              </span>
            </div>

            <div className="inline-flex items-center border border-[#E2DDD5] bg-white">
              <button
                type="button"
                disabled={isOutOfStock || safeQuantity <= 1}
                onClick={() => setQuantity(Math.max(1, safeQuantity - 1))}
                aria-label="Decrease quantity"
                className="h-9 w-9 text-sm text-[#0D0D0D] transition hover:bg-[#E2DDD5]/40 disabled:opacity-40"
              >
                −
              </button>
              <span className="min-w-10 text-center text-xs font-semibold">
                {isOutOfStock ? 0 : safeQuantity}
              </span>
              <button
                type="button"
                disabled={isOutOfStock || safeQuantity >= availableStock}
                onClick={() =>
                  setQuantity(Math.min(availableStock, safeQuantity + 1))
                }
                aria-label="Increase quantity"
                className="h-9 w-9 text-sm text-[#0D0D0D] transition hover:bg-[#E2DDD5]/40 disabled:opacity-40"
              >
                +
              </button>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center gap-3 border-t border-[#E2DDD5] bg-[#F8F7F4] px-6 py-4">
          <button
            type="button"
            onClick={() => onToggleWishlist(garment.id)}
            aria-label={
              isWishlisted
                ? `Remove ${garment.title} from wishlist`
                : `Save ${garment.title} to wishlist`
            }
            className="flex h-11 w-11 shrink-0 items-center justify-center border border-[#E2DDD5] bg-white text-[#0D0D0D] transition hover:border-[#0D0D0D]"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill={isWishlisted ? "#B4975A" : "none"}
              stroke={isWishlisted ? "#B4975A" : "currentColor"}
              strokeWidth="1.6"
            >
              <path d="M12 20.5s-7-4.5-9-9.2C1.4 7.6 4.1 4.5 7.5 4.5c2 0 3.6 1 4.5 2.5.9-1.5 2.5-2.5 4.5-2.5 3.4 0 6.1 3.1 4.5 6.8-2 4.7-9 9.2-9 9.2Z" />
            </svg>
          </button>

          <button
            type="button"
            disabled={isOutOfStock}
            onClick={handleAdd}
            className="flex-1 bg-[#0D0D0D] py-3.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#F8F7F4] transition hover:bg-[#B4975A] hover:text-[#0D0D0D] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isOutOfStock
              ? "Out of Stock"
              : `Add to Bag · ${formatNgn(garment.priceNgn * safeQuantity)}`}
          </button>
        </div>
      </aside>
    </div>
  );
}