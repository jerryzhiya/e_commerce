"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { useAccountGate } from "@/app/context/AccountGateContext";
import { getApiErrorMessage, http } from "@/app/lib/axios";
import { formatNgn, type BagCheckoutItem } from "@/app/lib/orders.api";
import type { GarmentBadge, ProductRecord } from "@/app/lib/admin.api";
import {
  GarmentQuickViewDrawer,
  type QuickViewGarment,
} from "@/app/components/GarmentQuickView";

export interface EditorialGarment {
  id: string;
  sku: string;
  title: string;
  subtitle: QuickViewGarment["subtitle"];
  description: QuickViewGarment["description"];
  variants: QuickViewGarment["variants"];
  fabric: string;
  category: string;
  priceNgn: number;
  tag: "LIMITED RUN" | "NEW SEASON" | "ATELIER";
  filterGroup: "Women" | "Men" | "Limited Edition";
  image: string;
  defaultSize: string;
  defaultColor: string;
}

interface DynamicCollectionCard {
  index: string;
  categoryKey: string;
  title: string;
  subtitle: string;
  image: string;
  count: number;
}

const FILTERS = ["All", "Women", "Men", "Limited Edition"] as const;

const CATEGORY_META: Record<
  string,
  { title: string; subtitle: string; fallbackImage: string }
> = {
  EVENING: {
    title: "Evening & Formal",
    subtitle: "Composure after dark",
    fallbackImage:
      "https://images.unsplash.com/photo-1539008835657-9e8e9680c956?auto=format&fit=crop&w=900&q=80",
  },
  OUTERWEAR: {
    title: "Tailored Outerwear",
    subtitle: "Sculptural lines for the season",
    fallbackImage:
      "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=900&q=80",
  },
  TAILORING: {
    title: "Atelier Tailoring",
    subtitle: "Architectural suiting & form",
    fallbackImage:
      "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=900&q=80",
  },
  KNITWEAR: {
    title: "Cashmere & Knitwear",
    subtitle: "Exceptional softness, refined",
    fallbackImage:
      "https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=900&q=80",
  },
  RESORT: {
    title: "Resort & Daylight",
    subtitle: "Fluidity in warm light",
    fallbackImage:
      "https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?auto=format&fit=crop&w=900&q=80",
  },
  ACCESSORIES: {
    title: "Maison Accessories",
    subtitle: "Finishing details & leather goods",
    fallbackImage:
      "https://images.unsplash.com/photo-1548624313-0396c75e4b1a?auto=format&fit=crop&w=900&q=80",
  },
};

interface StorefrontProductsEnvelope {
  success?: boolean;
  message?: string;
  data?: ProductRecord[] | { products?: ProductRecord[] };
}

function mapBadgeToTag(
  badge: GarmentBadge | string | undefined
): EditorialGarment["tag"] {
  if (badge === "LIMITED_RUN") return "LIMITED RUN";
  if (badge === "ATELIER") return "ATELIER";
  return "NEW SEASON";
}

function mapProductToFilterGroup(
  product: ProductRecord
): EditorialGarment["filterGroup"] {
  if (product.badge === "LIMITED_RUN") return "Limited Edition";
  const normalizedGender = String(product.gender ?? "").toLowerCase();
  if (normalizedGender.includes("men") && !normalizedGender.includes("women")) {
    return "Men";
  }
  return "Women";
}

function mapProductToEditorialGarment(
  product: ProductRecord
): EditorialGarment {
  const firstVariant = product.variants[0];
  return {
    id: product.id,
    sku: firstVariant?.sku ?? product.slug.toUpperCase(),
    title: product.title,
    subtitle: product.subtitle,
    description: product.description,
    fabric: (product.subtitle || String(product.category)).toUpperCase(),
    category: String(product.category || "EVENING").toUpperCase(),
    priceNgn: Number(product.priceNgn) || 0,
    tag: mapBadgeToTag(product.badge),
    filterGroup: mapProductToFilterGroup(product),
    image:
      product.images[0] ||
      "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=900&q=80",
    defaultSize: firstVariant?.size ?? "M",
    defaultColor: firstVariant?.colorName ?? "Obsidian",
    variants: product.variants,
  };
}

async function fetchStorefrontProducts(): Promise<EditorialGarment[]> {
  try {
    const { data } = await http.get<StorefrontProductsEnvelope>(
      "/api/products"
    );

    if (!data || data.success === false) {
      throw new Error(data?.message ?? "Unable to load storefront catalog.");
    }

    const rawList = Array.isArray(data.data)
      ? data.data
      : data.data && Array.isArray(data.data.products)
        ? data.data.products
        : [];

    const publishedOnly = rawList.filter((item) => item.isPublished !== false);
    return publishedOnly.map(mapProductToEditorialGarment);
  } catch (error) {
    throw new Error(
      getApiErrorMessage(error, "Unable to load storefront catalog.")
    );
  }
}

interface LandingPageProps {
  wishlistIds: string[];
  onToggleWishlist: (id: string) => void;
  onAddToBag: (item: BagCheckoutItem) => void;
}

export function LandingPage({
  wishlistIds,
  onToggleWishlist,
  onAddToBag,
}: LandingPageProps) {
  const [activeFilter, setActiveFilter] =
    useState<(typeof FILTERS)[number]>("All");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [quickViewGarment, setQuickViewGarment] =
    useState<QuickViewGarment | null>(null);
  const { requireAccountAction } = useAccountGate();

  const {
    data: catalogPieces = [],
    isLoading: isCatalogLoading,
    isError: isCatalogError,
    error: catalogError,
  } = useQuery<EditorialGarment[]>({
    queryKey: ["storefront", "products"],
    queryFn: fetchStorefrontProducts,
    staleTime: 30_000,
  });

  const curatedCollections = useMemo<DynamicCollectionCard[]>(() => {
    const grouped = new Map<
      string,
      { items: EditorialGarment[]; coverImage: string }
    >();

    for (const piece of catalogPieces) {
      const key = piece.category || "EVENING";
      const existing = grouped.get(key);
      if (existing) {
        existing.items.push(piece);
      } else {
        grouped.set(key, {
          items: [piece],
          coverImage: piece.image,
        });
      }
    }

    return Array.from(grouped.entries()).map(([categoryKey, entry], idx) => {
      const meta = CATEGORY_META[categoryKey] ?? {
        title: categoryKey.replace(/_/g, " "),
        subtitle: "Published maison selection",
        fallbackImage: entry.coverImage,
      };

      return {
        index: String(idx + 1).padStart(2, "0"),
        categoryKey,
        title: meta.title,
        subtitle: `${meta.subtitle} · ${entry.items.length} ${
          entry.items.length === 1 ? "piece" : "pieces"
        }`,
        image: entry.coverImage || meta.fallbackImage,
        count: entry.items.length,
      };
    });
  }, [catalogPieces]);

  const visiblePieces = useMemo(() => {
    return catalogPieces.filter((piece) => {
      const matchesFilter =
        activeFilter === "All" || piece.filterGroup === activeFilter;
      const matchesCategory =
        !selectedCategory || piece.category === selectedCategory;
      return matchesFilter && matchesCategory;
    });
  }, [activeFilter, selectedCategory, catalogPieces]);

  const handleConfirmQuickViewAdd = (
    garment: QuickViewGarment,
    item: BagCheckoutItem
  ) => {
    requireAccountAction(
      () => {
        onAddToBag(item);
        setQuickViewGarment(null);
      },
      {
        mode: "create",
        reason: `Create a D & N client account or sign in to add "${garment.title}" (${item.size} · ${item.colorName}) to your shopping bag.`,
      }
    );
  };

  const handleSelectCollectionCard = (categoryKey: string) => {
    setSelectedCategory((prev) => (prev === categoryKey ? null : categoryKey));
    const el = document.getElementById("curated-pieces");
    el?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <main className="w-full">
      {/* 1. Editorial Hero Banner */}
      <section className="relative h-[78vh] min-h-[560px] w-full overflow-hidden bg-[#0D0D0D] lg:h-[86vh]">
        <Image
          src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=2000&q=85"
          alt="Autumn winter collection in an architectural gallery"
          fill
          sizes="100vw"
          unoptimized
          className="h-full w-full object-cover object-center opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D0D0D]/80 via-[#0D0D0D]/30 to-transparent lg:bg-gradient-to-r lg:from-[#0D0D0D]/75 lg:via-[#0D0D0D]/35 lg:to-transparent" />

        <div className="absolute inset-0 mx-auto flex max-w-[1440px] flex-col justify-end px-6 pb-14 lg:justify-center lg:px-12 lg:pb-0">
          <div className="max-w-xl text-[#F8F7F4]">
            <p className="text-[10px] font-medium uppercase tracking-[0.26em] text-[#B4975A]">
              AUTUMN / WINTER MMXXV
            </p>
            <h1 className="mt-4 font-[family-name:var(--font-serif)] text-5xl font-normal leading-[1.04] tracking-tight sm:text-6xl lg:text-7xl">
              The Art of Tailored Silhouette
            </h1>
            <p className="mt-5 max-w-md text-sm leading-relaxed text-[#E2DDD5] sm:text-base">
              A study in restraint, form and the enduring beauty of exceptional craftsmanship.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a
                href="#curated-pieces"
                className="inline-flex items-center justify-center gap-3 bg-[#0D0D0D] px-7 py-4 text-[10px] font-medium uppercase tracking-[0.2em] text-[#F8F7F4] transition hover:bg-[#B4975A] hover:text-[#0D0D0D]"
              >
                <span>Explore Collection</span>
                <span aria-hidden="true">→</span>
              </a>
              <a
                href="#atelier-standard"
                className="inline-flex items-center justify-center border border-[#F8F7F4]/75 px-7 py-4 text-[10px] font-medium uppercase tracking-[0.2em] text-[#F8F7F4] transition hover:border-[#F8F7F4] hover:bg-[#F8F7F4] hover:text-[#0D0D0D]"
              >
                Book Private Styling
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 2. 4-Column Service Promise Strip */}
      <section className="border-b border-[#E2DDD5] bg-[#F8F7F4]">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 divide-y divide-[#E2DDD5] px-6 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x lg:px-12">
          {[
            {
              title: "COMPLIMENTARY ABUJA DELIVERY",
              desc: "Same-day service across Maitama, Wuse II & Asokoro",
            },
            {
              title: "SECURE LOCAL PAYMENTS",
              desc: "Cards, transfer and Paystack checkout",
            },
            {
              title: "PRIVATE CLIENT CONCIERGE",
              desc: "WhatsApp styling, Monday—Saturday",
            },
            {
              title: "14-DAY RETURNS",
              desc: "Complimentary collection in Nigeria",
            },
          ].map((benefit) => (
            <div
              key={benefit.title}
              className="py-7 first:sm:pl-0 last:sm:pr-0 sm:px-6"
            >
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#0D0D0D]">
                {benefit.title}
              </p>
              <p className="mt-1.5 text-xs text-[#6E6A63]">{benefit.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Curated Collections (Dynamic From Admin-Published Garments) */}
      <section
        id="curated-collections"
        className="mx-auto max-w-[1440px] px-6 py-20 lg:px-12 lg:py-28"
      >
        <div className="flex flex-col justify-between gap-4 border-b border-[#E2DDD5] pb-8 md:flex-row md:items-end">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-[#B4975A]">
              THE HOUSE SELECTION
            </p>
            <h2 className="mt-2 font-[family-name:var(--font-serif)] text-4xl font-normal text-[#0D0D0D] sm:text-5xl">
              Curated Collections
            </h2>
          </div>
          <p className="max-w-sm text-xs leading-relaxed text-[#6E6A63]">
            Published collections curated directly from the D &amp; N catalog.
          </p>
        </div>

        {isCatalogLoading ? (
          <div className="mt-12 border border-[#E2DDD5] bg-white/60 px-6 py-14 text-center text-xs uppercase tracking-[0.2em] text-[#6E6A63]">
            Loading published collections...
          </div>
        ) : curatedCollections.length === 0 ? (
          <div className="mt-12 border border-[#E2DDD5] bg-white/60 px-6 py-14 text-center">
            <p className="font-[family-name:var(--font-serif)] text-2xl text-[#0D0D0D]">
              No published collections yet
            </p>
            <p className="mt-2 text-xs text-[#6E6A63]">
              Publish garments from the admin catalog to populate collections on the storefront.
            </p>
          </div>
        ) : (
          <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-3">
            {curatedCollections.map((col) => {
              const isSelected = selectedCategory === col.categoryKey;
              return (
                <article
                  key={col.categoryKey}
                  onClick={() => handleSelectCollectionCard(col.categoryKey)}
                  className={`group cursor-pointer ${
                    isSelected ? "ring-1 ring-[#B4975A]" : ""
                  }`}
                >
                  <div className="relative aspect-[3/4] overflow-hidden bg-[#E2DDD5]">
                    <Image
                      src={col.image}
                      alt={col.title}
                      fill
                      sizes="(max-width: 640px) 100vw, 25vw"
                      unoptimized
                      className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                    />
                    <span className="absolute bottom-4 left-4 bg-[#F8F7F4]/95 px-3 py-1.5 text-[9px] font-medium uppercase tracking-[0.2em] text-[#0D0D0D]">
                      {isSelected ? "Filtered" : "Explore"}
                    </span>
                  </div>
                  <div className="mt-4 flex items-baseline justify-between border-b border-[#E2DDD5] pb-4">
                    <div>
                      <h3 className="font-[family-name:var(--font-serif)] text-2xl font-medium text-[#0D0D0D]">
                        {col.title}
                      </h3>
                      <p className="mt-1 text-xs text-[#6E6A63]">{col.subtitle}</p>
                    </div>
                    <span className="font-[family-name:var(--font-serif)] text-sm tracking-[0.2em] text-[#6E6A63]">
                      {col.index}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Curated Pieces (Live Admin-Published Garments) */}
      <section
        id="curated-pieces"
        className="mx-auto max-w-[1440px] border-t border-[#E2DDD5] px-6 py-20 lg:px-12 lg:py-28"
      >
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-[#B4975A]">
              {isCatalogLoading
                ? "SYNCING LIVE ATELIER CATALOG..."
                : selectedCategory
                  ? `COLLECTION · ${selectedCategory}`
                  : "AUTUMN / WINTER MMXXV"}
            </p>
            <div className="mt-2 flex flex-wrap items-baseline gap-4">
              <h2 className="font-[family-name:var(--font-serif)] text-4xl font-normal text-[#0D0D0D] sm:text-5xl">
                Curated Pieces
              </h2>
              {selectedCategory && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory(null)}
                  className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#6E6A63] underline hover:text-[#0D0D0D]"
                >
                  Clear Category Filter
                </button>
              )}
            </div>
          </div>

          {/* Minimal Filter Links */}
          <div className="flex flex-wrap gap-6 border-b border-[#E2DDD5] pb-2">
            {FILTERS.map((filter) => {
              const active = activeFilter === filter;
              return (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setActiveFilter(filter)}
                  className={`pb-2 text-[11px] font-medium uppercase tracking-[0.18em] transition ${
                    active
                      ? "border-b-2 border-[#B4975A] text-[#0D0D0D]"
                      : "text-[#6E6A63] hover:text-[#0D0D0D]"
                  }`}
                >
                  {filter}
                </button>
              );
            })}
          </div>
        </div>

        {isCatalogLoading ? (
          <div className="mt-12 border border-[#E2DDD5] bg-white/60 px-6 py-16 text-center text-xs uppercase tracking-[0.2em] text-[#6E6A63]">
            Loading published garments from catalog...
          </div>
        ) : isCatalogError ? (
          <div className="mt-12 border border-red-200 bg-red-50/70 px-6 py-12 text-center">
            <p className="font-[family-name:var(--font-serif)] text-2xl text-[#0D0D0D]">
              Catalog Unavailable
            </p>
            <p className="mt-2 text-xs text-red-800">
              {catalogError instanceof Error
                ? catalogError.message
                : "Unable to load garments from the API."}
            </p>
          </div>
        ) : visiblePieces.length === 0 ? (
          <div className="mt-12 border border-[#E2DDD5] bg-white/60 px-6 py-16 text-center">
            <p className="font-[family-name:var(--font-serif)] text-2xl text-[#0D0D0D]">
              No published garments match this filter
            </p>
            <p className="mt-2 text-xs text-[#6E6A63]">
              Add and publish garments in the admin dashboard to display them here.
            </p>
          </div>
        ) : (
          <div className="mt-12 grid grid-cols-1 gap-x-5 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
            {visiblePieces.map((piece) => {
              const isLiked = wishlistIds.includes(piece.id);
              return (
                <article key={piece.id} className="group flex flex-col">
                  <div className="relative aspect-[3/4] overflow-hidden bg-[#E6E2DB]">
                    <Image
                      src={piece.image}
                      alt={piece.title}
                      fill
                      sizes="(max-width: 640px) 100vw, 25vw"
                      unoptimized
                      onClick={() => setQuickViewGarment(piece)}
                      className="h-full w-full cursor-pointer object-cover transition duration-700 group-hover:scale-105"
                    />

                    {/* Tag */}
                    <span className="absolute left-3 top-3 bg-[#F8F7F4]/95 px-2.5 py-1.5 text-[9px] font-medium uppercase tracking-[0.18em] text-[#0D0D0D]">
                      {piece.tag}
                    </span>

                    {/* Wishlist Button */}
                    <button
                      type="button"
                      onClick={() => onToggleWishlist(piece.id)}
                      aria-label={`Save ${piece.title} to wishlist`}
                      className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-[#F8F7F4]/95 text-[#0D0D0D] transition hover:text-[#B4975A]"
                    >
                      <svg
                        className="h-4 w-4"
                        viewBox="0 0 24 24"
                        fill={isLiked ? "#B4975A" : "none"}
                        stroke={isLiked ? "#B4975A" : "currentColor"}
                        strokeWidth="1.5"
                      >
                        <path d="M12 20.5s-7-4.5-9-9.2C1.4 7.6 4.1 4.5 7.5 4.5c2 0 3.6 1 4.5 2.5.9-1.5 2.5-2.5 4.5-2.5 3.4 0 6.1 3.1 4.5 6.8-2 4.7-9 9.2-9 9.2Z" />
                      </svg>
                    </button>

                    {/* Open Quick-View Variant Selector */}
                    <button
                      type="button"
                      onClick={() => setQuickViewGarment(piece)}
                      className="absolute inset-x-0 bottom-0 bg-[#0D0D0D] py-3.5 text-[10px] font-medium uppercase tracking-[0.2em] text-[#F8F7F4] transition-transform duration-300 hover:bg-[#B4975A] hover:text-[#0D0D0D] lg:translate-y-full lg:group-hover:translate-y-0"
                    >
                      Select Size &amp; Color
                    </button>
                  </div>

                  {/* Editorial Details */}
                  <div className="pt-4">
                    <p className="text-[9px] font-medium uppercase tracking-[0.18em] text-[#6E6A63]">
                      {piece.fabric}
                    </p>
                    <div className="mt-1.5 flex items-baseline justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setQuickViewGarment(piece)}
                        className="text-left font-[family-name:var(--font-serif)] text-xl font-medium text-[#0D0D0D] transition hover:text-[#B4975A]"
                      >
                        {piece.title}
                      </button>
                      <strong className="whitespace-nowrap text-xs font-medium tracking-wide text-[#0D0D0D]">
                        {formatNgn(piece.priceNgn)}
                      </strong>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. 50/50 Brand Heritage Split Banner */}
      <section
        id="atelier-standard"
        className="grid grid-cols-1 border-t border-[#E2DDD5] bg-[#0D0D0D] text-[#F8F7F4] lg:grid-cols-2"
      >
        <div className="relative min-h-[420px] overflow-hidden lg:min-h-[600px]">
          <Image
            src="https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=1400&q=80"
            alt="D & N atelier craftsmanship"
            fill
            sizes="(max-width: 1024px) 100vw, 50vw"
            unoptimized
            className="h-full w-full object-cover opacity-85"
          />
        </div>

        <div className="flex flex-col justify-center px-6 py-16 sm:px-12 lg:px-20">
          <p className="text-[10px] font-medium uppercase tracking-[0.24em] text-[#B4975A]">
            THE D &amp; N STANDARD
          </p>
          <h2 className="mt-4 font-[family-name:var(--font-serif)] text-4xl font-normal leading-tight sm:text-5xl lg:text-6xl">
            Crafted for Abuja &amp; Beyond
          </h2>
          <p className="mt-6 max-w-lg text-sm leading-relaxed text-[#E2DDD5]">
            Every D &amp; N creation brings European atelier tradition into dialogue with the
            confidence and energy of Abuja and modern Nigeria. From the first chalk line to the
            final hand-sewn buttonhole, patience is our most precious material.
          </p>
          <div className="mt-9">
            <a
              href="#curated-collections"
              className="inline-flex items-center justify-center border border-[#F8F7F4] px-7 py-4 text-[10px] font-medium uppercase tracking-[0.2em] text-[#F8F7F4] transition hover:bg-[#B4975A] hover:border-[#B4975A] hover:text-[#0D0D0D]"
            >
              Discover Our Savoir-Faire
            </a>
          </div>
        </div>
      </section>

      <GarmentQuickViewDrawer
        key={quickViewGarment?.id ?? "closed"}
        garment={quickViewGarment}
        isWishlisted={
          quickViewGarment ? wishlistIds.includes(quickViewGarment.id) : false
        }
        onClose={() => setQuickViewGarment(null)}
        onToggleWishlist={onToggleWishlist}
        onConfirmAddToBag={handleConfirmQuickViewAdd}
      />
    </main>
  );
}