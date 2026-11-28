"use client";

import React, { useRef, useState } from "react";
import Image from "next/image";
import {
  uploadGarmentImagesToCloudinary,
  type GarmentBadge,
  type ProductRecord,
  type ProductVariantInput,
  type UpsertProductPayload,
} from "@/app/lib/admin.api";

interface GarmentDrawerProps {
  isOpen: boolean;
  editingGarment: ProductRecord | null;
  onClose: () => void;
  onSave: (payload: UpsertProductPayload) => Promise<unknown> | void;
  isSaving: boolean;
}

const CATEGORIES = [
  "EVENING",
  "OUTERWEAR",
  "TAILORING",
  "KNITWEAR",
  "RESORT",
  "ACCESSORIES",
] as const;

const GENDERS = ["Women", "Men", "Unisex"] as const;

const BADGES: readonly { value: GarmentBadge; label: string }[] = [
  { value: "NONE", label: "None" },
  { value: "NEW_SEASON", label: "New Season" },
  { value: "LIMITED_RUN", label: "Limited Run" },
  { value: "ATELIER", label: "Atelier" },
];

const MAX_GALLERY_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

function createEmptyVariant(): ProductVariantInput {
  return {
    sku: "",
    size: "M",
    colorName: "",
    colorHex: "#0D0D0D",
    stock: 0,
  };
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

interface DrawerFormState {
  slug: string;
  slugTouched: boolean;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  gender: string;
  badge: GarmentBadge;
  priceNgn: string;
  compareAt: string;
  images: string[];
  imageUrlDraft: string;
  variants: ProductVariantInput[];
  isPublished: boolean;
  isFeatured: boolean;
}

function buildInitialState(garment: ProductRecord | null): DrawerFormState {
  if (!garment) {
    return {
      slug: "",
      slugTouched: false,
      title: "",
      subtitle: "",
      description: "",
      category: CATEGORIES[0],
      gender: "Women",
      badge: "NONE",
      priceNgn: "",
      compareAt: "",
      images: [],
      imageUrlDraft: "",
      variants: [createEmptyVariant()],
      isPublished: true,
      isFeatured: false,
    };
  }

  return {
    slug: garment.slug,
    slugTouched: true,
    title: garment.title,
    subtitle: garment.subtitle,
    description: garment.description,
    category: garment.category,
    gender: garment.gender,
    badge: garment.badge,
    priceNgn: String(garment.priceNgn),
    compareAt: garment.compareAt != null ? String(garment.compareAt) : "",
    images: [...garment.images],
    imageUrlDraft: "",
    variants:
      garment.variants.length > 0
        ? garment.variants.map((v) => ({
            sku: v.sku,
            size: v.size,
            colorName: v.colorName,
            colorHex: v.colorHex,
            stock: v.stock,
          }))
        : [createEmptyVariant()],
    isPublished: garment.isPublished,
    isFeatured: garment.isFeatured,
  };
}

export function GarmentDrawer({
  isOpen,
  editingGarment,
  onClose,
  onSave,
  isSaving,
}: GarmentDrawerProps) {
  const [formState, setFormState] = useState<DrawerFormState>(() =>
    buildInitialState(editingGarment)
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [isUploadingGallery, setIsUploadingGallery] = useState(false);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleTitleChange = (value: string) => {
    setFormState((prev) => ({
      ...prev,
      title: value,
      slug: prev.slugTouched ? prev.slug : slugify(value),
    }));
  };

  const handleGalleryUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    setFormError(null);

    for (const file of files) {
      if (!file.type.startsWith("image/")) {
        setFormError(`"${file.name}" is not a valid image file.`);
        return;
      }
      if (file.size > MAX_GALLERY_FILE_BYTES) {
        setFormError(`"${file.name}" exceeds the 5 MB upload limit.`);
        return;
      }
    }

    setIsUploadingGallery(true);
    try {
      const uploadedUrls = await uploadGarmentImagesToCloudinary(files);
      setFormState((prev) => ({
        ...prev,
        images: [...prev.images, ...uploadedUrls],
      }));
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Failed to upload gallery images to Cloudinary."
      );
    } finally {
      setIsUploadingGallery(false);
    }
  };

  const handleAddImageUrlsFromDraft = () => {
    const parsedUrls = formState.imageUrlDraft
      .split(/\r?\n|,/)
      .map((url) => url.trim())
      .filter(Boolean);

    if (parsedUrls.length === 0) return;

    setFormState((prev) => ({
      ...prev,
      images: [...prev.images, ...parsedUrls],
      imageUrlDraft: "",
    }));
  };

  const handleRemoveImage = (index: number) => {
    setFormState((prev) => ({
      ...prev,
      images: prev.images.filter((_, idx) => idx !== index),
    }));
  };

  const handleVariantChange = (
    index: number,
    patch: Partial<ProductVariantInput>
  ) => {
    setFormState((prev) => ({
      ...prev,
      variants: prev.variants.map((variant, idx) =>
        idx === index ? { ...variant, ...patch } : variant
      ),
    }));
  };

  const handleAddVariant = () => {
    setFormState((prev) => ({
      ...prev,
      variants: [...prev.variants, createEmptyVariant()],
    }));
  };

  const handleRemoveVariant = (index: number) => {
    setFormState((prev) => {
      if (prev.variants.length <= 1) return prev;
      return {
        ...prev,
        variants: prev.variants.filter((_, idx) => idx !== index),
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedPrice = Number(formState.priceNgn);
    if (!Number.isInteger(parsedPrice) || parsedPrice <= 0) {
      setFormError("Enter a valid price in NGN greater than 0.");
      return;
    }

    const trimmedCompareAt = formState.compareAt.trim();
    let parsedCompareAt: number | null = null;
    if (trimmedCompareAt.length > 0) {
      const cmp = Number(trimmedCompareAt);
      if (!Number.isInteger(cmp) || cmp <= 0) {
        setFormError("Compare-at price must be a positive whole number.");
        return;
      }
      parsedCompareAt = cmp;
    }

    const pendingDraftUrls = formState.imageUrlDraft
      .split(/\r?\n|,/)
      .map((url) => url.trim())
      .filter(Boolean);

    const finalImages = [...formState.images, ...pendingDraftUrls]
      .map((url) => url.trim())
      .filter(Boolean);

    if (finalImages.length === 0) {
      setFormError(
        "Upload a gallery image to Cloudinary or provide at least one image URL."
      );
      return;
    }

    const normalizedVariants: ProductVariantInput[] = formState.variants.map(
      (v) => ({
        sku: v.sku.trim().toUpperCase(),
        size: v.size.trim(),
        colorName: v.colorName.trim(),
        colorHex: v.colorHex.trim(),
        stock: Math.max(0, Math.floor(Number(v.stock) || 0)),
      })
    );

    const hasInvalidVariant = normalizedVariants.some(
      (v) =>
        v.sku.length < 2 ||
        !v.size ||
        !v.colorName ||
        !/^#[0-9a-fA-F]{6}$/.test(v.colorHex)
    );
    if (hasInvalidVariant) {
      setFormError(
        "Each variant requires SKU (min 2 chars), size, color name, and a valid #RRGGBB hex color."
      );
      return;
    }

    const payload: UpsertProductPayload = {
      ...(editingGarment ? { id: editingGarment.id } : {}),
      slug: slugify(formState.slug || formState.title),
      title: formState.title.trim(),
      subtitle: formState.subtitle.trim(),
      description: formState.description.trim(),
      category: formState.category,
      gender: formState.gender,
      badge: formState.badge,
      priceNgn: parsedPrice,
      compareAt: parsedCompareAt,
      images: finalImages,
      variants: normalizedVariants,
      isPublished: formState.isPublished,
      isFeatured: formState.isFeatured,
    };

    try {
      await onSave(payload);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Unable to save garment."
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={editingGarment ? "Edit Garment" : "Add Garment"}
        className="flex h-full w-full max-w-xl flex-col overflow-y-auto bg-[#F8F7F4] text-[#0D0D0D] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#E2DDD5] bg-[#0D0D0D] px-6 py-5 text-[#F8F7F4]">
          <div>
            <p className="text-[10px] uppercase tracking-[0.22em] text-[#B4975A]">
              MAISON CATALOG RECORD
            </p>
            <h2 className="mt-1 font-[family-name:var(--font-serif)] text-2xl font-normal">
              {editingGarment ? "Edit Garment" : "Add New Garment"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close garment drawer"
            className="border border-white/20 px-3 py-1.5 text-xs text-[#E2DDD5] hover:border-[#B4975A] hover:text-[#B4975A]"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-5 p-6">
          {formError && (
            <div
              role="alert"
              className="border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-800"
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6E6A63]">
                Title
              </label>
              <input
                type="text"
                required
                value={formState.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Alessia Silk Trench"
                className="w-full border border-[#E2DDD5] bg-white px-3 py-2.5 text-xs focus:border-[#B4975A] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6E6A63]">
                Slug
              </label>
              <input
                type="text"
                required
                value={formState.slug}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    slug: e.target.value,
                    slugTouched: true,
                  }))
                }
                placeholder="alessia-silk-trench"
                className="w-full border border-[#E2DDD5] bg-white px-3 py-2.5 font-mono text-xs focus:border-[#B4975A] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6E6A63]">
              Subtitle
            </label>
            <input
              type="text"
              required
              value={formState.subtitle}
              onChange={(e) =>
                setFormState((prev) => ({ ...prev, subtitle: e.target.value }))
              }
              placeholder="Double-faced Italian duchesse satin"
              className="w-full border border-[#E2DDD5] bg-white px-3 py-2.5 text-xs focus:border-[#B4975A] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6E6A63]">
              Description
            </label>
            <textarea
              rows={3}
              required
              value={formState.description}
              onChange={(e) =>
                setFormState((prev) => ({
                  ...prev,
                  description: e.target.value,
                }))
              }
              placeholder="Tailored silhouette constructed in our Lagos atelier..."
              className="w-full border border-[#E2DDD5] bg-white px-3 py-2.5 text-xs focus:border-[#B4975A] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6E6A63]">
                Category
              </label>
              <select
                value={formState.category}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    category: e.target.value,
                  }))
                }
                className="w-full border border-[#E2DDD5] bg-white px-3 py-2.5 text-xs focus:border-[#B4975A] focus:outline-none"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6E6A63]">
                Gender
              </label>
              <select
                value={formState.gender}
                onChange={(e) =>
                  setFormState((prev) => ({ ...prev, gender: e.target.value }))
                }
                className="w-full border border-[#E2DDD5] bg-white px-3 py-2.5 text-xs focus:border-[#B4975A] focus:outline-none"
              >
                {GENDERS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6E6A63]">
                Badge
              </label>
              <select
                value={formState.badge}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    badge: e.target.value as GarmentBadge,
                  }))
                }
                className="w-full border border-[#E2DDD5] bg-white px-3 py-2.5 text-xs focus:border-[#B4975A] focus:outline-none"
              >
                {BADGES.map((b) => (
                  <option key={b.value} value={b.value}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6E6A63]">
                Price (NGN)
              </label>
              <input
                type="number"
                min={1}
                step={1}
                required
                value={formState.priceNgn}
                onChange={(e) =>
                  setFormState((prev) => ({ ...prev, priceNgn: e.target.value }))
                }
                placeholder="245000"
                className="w-full border border-[#E2DDD5] bg-white px-3 py-2.5 text-xs focus:border-[#B4975A] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6E6A63]">
                Compare-At Price (Optional NGN)
              </label>
              <input
                type="number"
                min={1}
                step={1}
                value={formState.compareAt}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    compareAt: e.target.value,
                  }))
                }
                placeholder="290000"
                className="w-full border border-[#E2DDD5] bg-white px-3 py-2.5 text-xs focus:border-[#B4975A] focus:outline-none"
              />
            </div>
          </div>

          {/* Cloudinary Gallery Upload + Image URLs */}
          <div className="space-y-3 border border-[#E2DDD5] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6E6A63]">
                Garment Images (Cloudinary Gallery Upload)
              </span>

              <input
                ref={galleryInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                multiple
                onChange={handleGalleryUpload}
                className="hidden"
              />

              <button
                type="button"
                disabled={isUploadingGallery}
                onClick={() => galleryInputRef.current?.click()}
                className="border border-[#0D0D0D] bg-[#0D0D0D] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F8F7F4] transition hover:border-[#B4975A] hover:bg-[#B4975A] hover:text-[#0D0D0D] disabled:opacity-50"
              >
                {isUploadingGallery
                  ? "Uploading to Cloudinary..."
                  : "Upload from Gallery"}
              </button>
            </div>

            {formState.images.length > 0 && (
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                {formState.images.map((src, idx) => (
                  <div
                    key={`${idx}-${src.slice(-18)}`}
                    className="group relative aspect-[3/4] overflow-hidden border border-[#E2DDD5] bg-[#F8F7F4]"
                  >
                    <Image
                      src={src}
                      alt={`Garment preview ${idx + 1}`}
                      fill
                      sizes="(max-width: 640px) 33vw, 25vw"
                      unoptimized
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(idx)}
                      aria-label={`Remove image ${idx + 1}`}
                      className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center bg-[#0D0D0D]/85 text-[11px] text-white hover:bg-red-700"
                    >
                      ✕
                    </button>
                    {idx === 0 && (
                      <span className="absolute bottom-1.5 left-1.5 bg-[#0D0D0D]/85 px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-[0.14em] text-[#B4975A]">
                        Primary
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2 pt-1">
              <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6E6A63]">
                Or Add Image URLs (one per line)
              </label>
              <div className="flex gap-2">
                <textarea
                  rows={2}
                  value={formState.imageUrlDraft}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      imageUrlDraft: e.target.value,
                    }))
                  }
                  placeholder="https://res.cloudinary.com/..."
                  className="flex-1 border border-[#E2DDD5] bg-[#F8F7F4] px-3 py-2 font-mono text-xs focus:border-[#B4975A] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddImageUrlsFromDraft}
                  className="self-start border border-[#0D0D0D] px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] hover:bg-[#0D0D0D] hover:text-white"
                >
                  Add URL
                </button>
              </div>
            </div>
          </div>

          {/* Variants Editor (sku, size, colorName, colorHex, stock) */}
          <div className="space-y-3 border border-[#E2DDD5] bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6E6A63]">
                Variants (SKU, Size, Color, Hex, Stock)
              </span>
              <button
                type="button"
                onClick={handleAddVariant}
                className="border border-[#0D0D0D] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] hover:bg-[#0D0D0D] hover:text-white"
              >
                + Add Variant
              </button>
            </div>

            {formState.variants.map((variant, index) => (
              <div
                key={index}
                className="grid grid-cols-2 gap-2 border-t border-[#E2DDD5]/70 pt-3 sm:grid-cols-6"
              >
                <input
                  type="text"
                  required
                  value={variant.sku}
                  onChange={(e) =>
                    handleVariantChange(index, { sku: e.target.value })
                  }
                  placeholder="SKU-001"
                  aria-label={`Variant ${index + 1} SKU`}
                  className="border border-[#E2DDD5] bg-[#F8F7F4] px-2.5 py-2 font-mono text-xs sm:col-span-2"
                />
                <input
                  type="text"
                  required
                  value={variant.size}
                  onChange={(e) =>
                    handleVariantChange(index, { size: e.target.value })
                  }
                  placeholder="Size (M)"
                  aria-label={`Variant ${index + 1} size`}
                  className="border border-[#E2DDD5] bg-[#F8F7F4] px-2.5 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  value={variant.colorName}
                  onChange={(e) =>
                    handleVariantChange(index, { colorName: e.target.value })
                  }
                  placeholder="Color"
                  aria-label={`Variant ${index + 1} color name`}
                  className="border border-[#E2DDD5] bg-[#F8F7F4] px-2.5 py-2 text-xs"
                />
                <input
                  type="color"
                  value={variant.colorHex}
                  onChange={(e) =>
                    handleVariantChange(index, { colorHex: e.target.value })
                  }
                  aria-label={`Variant ${index + 1} color hex`}
                  className="h-9 w-full cursor-pointer border border-[#E2DDD5] bg-[#F8F7F4] p-1"
                />
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    step={1}
                    required
                    value={variant.stock}
                    onChange={(e) =>
                      handleVariantChange(index, {
                        stock: Number(e.target.value),
                      })
                    }
                    aria-label={`Variant ${index + 1} stock`}
                    className="w-full border border-[#E2DDD5] bg-[#F8F7F4] px-2 py-2 text-xs"
                  />
                  {formState.variants.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveVariant(index)}
                      aria-label={`Remove variant ${index + 1}`}
                      className="border border-red-200 px-2 py-2 text-xs text-red-700 hover:bg-red-50"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-6 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={formState.isPublished}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    isPublished: e.target.checked,
                  }))
                }
                className="h-4 w-4 accent-[#0D0D0D]"
              />
              Published to Storefront
            </label>

            <label className="inline-flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={formState.isFeatured}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    isFeatured: e.target.checked,
                  }))
                }
                className="h-4 w-4 accent-[#0D0D0D]"
              />
              Featured Piece
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[#E2DDD5] pt-5">
            <button
              type="button"
              onClick={onClose}
              className="border border-[#E2DDD5] bg-white px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#0D0D0D] hover:border-[#0D0D0D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || isUploadingGallery}
              className="bg-[#0D0D0D] px-6 py-2.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F8F7F4] transition hover:bg-[#B4975A] hover:text-[#0D0D0D] disabled:opacity-50"
            >
              {isSaving ? "Saving..." : "Save Garment"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}