"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { formatNgn } from "@/app/lib/orders.api";
import type { EditorialGarment } from "@/app/components/storefront/landingpage";

interface SearchCatalogModalProps {
  isOpen: boolean;
  pieces: EditorialGarment[];
  onClose: () => void;
  onSelectGarment: (garment: EditorialGarment) => void;
}

export function SearchCatalogModal({
  isOpen,
  ...props
}: SearchCatalogModalProps) {
  if (!isOpen) return null;

  return <SearchCatalogModalContent {...props} />;
}

function SearchCatalogModalContent({
  pieces,
  onClose,
  onSelectGarment,
}: Omit<SearchCatalogModalProps, "isOpen">) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return pieces.slice(0, 4);
    return pieces.filter((piece) => {
      const haystack = [
        piece.title,
        piece.subtitle,
        piece.fabric,
        piece.category,
        piece.sku,
        piece.filterGroup,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [pieces, query]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-20 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search D & N catalog"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl border border-[#E2DDD5] bg-[#F8F7F4] text-[#0D0D0D] shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-[#E2DDD5] bg-white px-5 py-4">
          <svg
            className="h-4 w-4 text-[#6E6A63]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by garment, fabric, category, or SKU..."
            aria-label="Search catalog garments"
            className="flex-1 bg-transparent text-xs text-[#0D0D0D] placeholder:text-[#6E6A63] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="border border-[#E2DDD5] px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.16em] text-[#6E6A63] hover:border-[#0D0D0D] hover:text-[#0D0D0D]"
          >
            Close
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-5">
          <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#6E6A63]">
            {query.trim()
              ? `${matches.length} ${matches.length === 1 ? "result" : "results"}`
              : "Featured Catalog Pieces"}
          </p>

          {matches.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#6E6A63]">
              No published garments matched &ldquo;{query.trim()}&rdquo;.
            </p>
          ) : (
            <div className="divide-y divide-[#E2DDD5]">
              {matches.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectGarment(item);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-4 py-3 text-left transition hover:bg-white/70"
                >
                  <div className="flex items-center gap-3.5">
                    <Image
                      src={item.image}
                      alt={item.title}
                      width={44}
                      height={56}
                      unoptimized
                      className="h-14 w-11 shrink-0 object-cover bg-[#E6E2DB]"
                    />
                    <div>
                      <p className="font-[family-name:var(--font-serif)] text-lg text-[#0D0D0D]">
                        {item.title}
                      </p>
                      <p className="text-[10px] uppercase tracking-[0.15em] text-[#6E6A63]">
                        {item.category} · {item.sku}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-[#0D0D0D]">
                    {formatNgn(item.priceNgn)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}