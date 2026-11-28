"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAccountGate } from "@/app/context/AccountGateContext";

export interface NavbarProps {
  bagCount: number;
  wishlistCount: number;
  onOpenSearch: () => void;
  onOpenBag: () => void;
  onOpenOrders?: () => void;
  onOpenAdmin?: () => void;
}

const COLLECTION_ITEMS = [
  {
    label: "Runway",
    href: "#curated-pieces",
    note: "Autumn / Winter MMXXV edit",
  },
  {
    label: "Ready-to-Wear",
    href: "#curated-collections",
    note: "Evening & Cashmere silhouettes",
  },
  {
    label: "Outerwear",
    href: "#curated-collections",
    note: "Sculpted coats & tailoring",
  },
];

const DIRECT_NAV_LINKS = [
  { label: "Bespoke", href: "#atelier-standard" },
  { label: "Atelier", href: "#atelier-standard" },
];

export function Navbar({
  bagCount,
  wishlistCount,
  onOpenSearch,
  onOpenBag,
  onOpenOrders,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [collectionsDropdownOpen, setCollectionsDropdownOpen] = useState(false);
  const [accountDropdownOpen, setAccountDropdownOpen] = useState(false);

  const collectionsRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  const { user, openAuthModal, requireAccountAction, logout } = useAccountGate();

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (collectionsRef.current && !collectionsRef.current.contains(target)) {
        setCollectionsDropdownOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(target)) {
        setAccountDropdownOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setCollectionsDropdownOpen(false);
        setAccountDropdownOpen(false);
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleBagClick = () => {
    setCollectionsDropdownOpen(false);
    setAccountDropdownOpen(false);
    setMobileMenuOpen(false);
    requireAccountAction(
      () => {
        onOpenBag();
      },
      {
        mode: "signin",
        reason:
          "Sign in or create your D & N client account to view your shopping bag and proceed to checkout.",
      }
    );
  };

  const handleOpenOrdersClick = () => {
    setCollectionsDropdownOpen(false);
    setAccountDropdownOpen(false);
    setMobileMenuOpen(false);
    if (!onOpenOrders) return;
    requireAccountAction(
      () => {
        onOpenOrders();
      },
      {
        mode: "signin",
        reason:
          "Sign in or create your D & N client account to view your order history.",
      }
    );
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-[#F8F7F4]/95 backdrop-blur-sm">
      {/* Top Announcement Bar */}
      <div className="bg-[#0D0D0D] px-4 py-2.5 text-center text-[9px] font-medium uppercase tracking-[0.22em] text-[#F8F7F4] sm:text-[10px]">
        COMPLIMENTARY ABUJA (FCT) DELIVERY ON ORDERS ABOVE ₦250,000 · NATIONWIDE DELIVERY AVAILABLE
      </div>

      {/* Main Header */}
      <div className="border-b border-[#E2DDD5]">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:h-20 lg:px-12">
          {/* Left: Mobile Menu Toggle + D & N Logo + Spacious Desktop Navigation */}
          <div className="flex items-center gap-4 lg:gap-10">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle navigation menu"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center text-[#0D0D0D] transition hover:text-[#B4975A] lg:hidden"
            >
              {mobileMenuOpen ? (
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                >
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              ) : (
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                >
                  <path d="M3 7h18M3 12h18M3 17h18" />
                </svg>
              )}
            </button>

            <Link
              href="/"
              className="flex shrink-0 flex-col items-start whitespace-nowrap"
            >
              <span className="font-[family-name:var(--font-serif)] text-2xl font-medium tracking-[0.22em] text-[#0D0D0D] sm:text-3xl">
                D &amp; N
              </span>
              <span className="hidden text-[8px] uppercase tracking-[0.26em] text-[#6E6A63] sm:block">
                Home of Luxury Collections
              </span>
            </Link>

            <nav
              aria-label="Primary"
              className="hidden items-center gap-7 lg:flex xl:gap-9"
            >
              {/* Desktop Collections Dropdown */}
              <div ref={collectionsRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setAccountDropdownOpen(false);
                    setCollectionsDropdownOpen((prev) => !prev);
                  }}
                  aria-expanded={collectionsDropdownOpen}
                  aria-haspopup="menu"
                  className="inline-flex items-center gap-1.5 whitespace-nowrap text-[11px] font-medium uppercase tracking-[0.18em] text-[#0D0D0D] transition-colors hover:text-[#B4975A]"
                >
                  <span>Collections</span>
                  <svg
                    className={`h-3 w-3 text-[#6E6A63] transition-transform ${
                      collectionsDropdownOpen ? "rotate-180 text-[#0D0D0D]" : ""
                    }`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>

                {collectionsDropdownOpen && (
                  <div
                    role="menu"
                    aria-label="Collections menu"
                    className="absolute left-0 mt-3 w-64 border border-[#E2DDD5] bg-[#F8F7F4] py-2 shadow-sm"
                  >
                    {COLLECTION_ITEMS.map((item) => (
                      <a
                        key={item.label}
                        role="menuitem"
                        href={item.href}
                        onClick={() => setCollectionsDropdownOpen(false)}
                        className="block border-b border-[#E2DDD5]/60 px-4 py-3 transition last:border-b-0 hover:bg-[#E2DDD5]/40"
                      >
                        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#0D0D0D]">
                          {item.label}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6E6A63]">
                          {item.note}
                        </p>
                      </a>
                    ))}
                  </div>
                )}
              </div>

              {DIRECT_NAV_LINKS.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  className="shrink-0 whitespace-nowrap text-[11px] font-medium uppercase tracking-[0.18em] text-[#0D0D0D] transition-colors hover:text-[#B4975A]"
                >
                  {link.label}
                </a>
              ))}
            </nav>
          </div>

          {/* Right: Utility Icons + Account Dropdown */}
          <div className="flex shrink-0 items-center justify-end gap-3 sm:gap-4 lg:gap-5">
            {/* Search */}
            <button
              type="button"
              onClick={() => {
                setCollectionsDropdownOpen(false);
                setAccountDropdownOpen(false);
                onOpenSearch();
              }}
              aria-label="Search collections"
              className="shrink-0 p-1.5 text-[#0D0D0D] transition-colors hover:text-[#B4975A]"
            >
              <svg
                className="h-[18px] w-[18px]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </button>

            {/* Client Account Dropdown */}
            <div ref={accountRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  setCollectionsDropdownOpen(false);
                  setAccountDropdownOpen((prev) => !prev);
                }}
                aria-expanded={accountDropdownOpen}
                aria-haspopup="menu"
                aria-label="Client account menu"
                title={user ? `Signed in as ${user.fullName}` : "Account Menu"}
                className="inline-flex items-center gap-1.5 whitespace-nowrap p-1.5 text-[#0D0D0D] transition-colors hover:text-[#B4975A]"
              >
                <svg
                  className="h-[18px] w-[18px]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                >
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 20c1.8-3.8 5-5.5 8-5.5s6.2 1.7 8 5.5" />
                </svg>
                {user && (
                  <span className="hidden max-w-[90px] truncate text-[10px] uppercase tracking-[0.14em] text-[#6E6A63] xl:inline">
                    {user.fullName.split(" ")[0]}
                  </span>
                )}
                <svg
                  className={`hidden h-3 w-3 text-[#6E6A63] transition-transform sm:inline ${
                    accountDropdownOpen ? "rotate-180" : ""
                  }`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              {accountDropdownOpen && (
                <div
                  role="menu"
                  aria-label="Client account options"
                  className="absolute right-0 mt-3 w-64 border border-[#E2DDD5] bg-[#F8F7F4] py-2 shadow-sm"
                >
                  {user ? (
                    <>
                      <div className="border-b border-[#E2DDD5] px-4 py-3">
                        <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-[#B4975A]">
                          Client Profile
                        </p>
                        <p className="mt-1 truncate text-xs font-medium text-[#0D0D0D]">
                          {user.fullName}
                        </p>
                        <p className="truncate text-[11px] text-[#6E6A63]">
                          {user.email}
                        </p>
                      </div>

                      <div className="py-1">
                        {onOpenOrders && (
                          <button
                            role="menuitem"
                            type="button"
                            onClick={handleOpenOrdersClick}
                            className="w-full px-4 py-2 text-left text-[11px] uppercase tracking-[0.15em] text-[#0D0D0D] transition hover:bg-[#E2DDD5]/45 hover:text-[#B4975A]"
                          >
                            My Orders
                          </button>
                        )}
                        <a
                          role="menuitem"
                          href="#curated-pieces"
                          onClick={() => setAccountDropdownOpen(false)}
                          className="block px-4 py-2 text-[11px] uppercase tracking-[0.15em] text-[#0D0D0D] transition hover:bg-[#E2DDD5]/45 hover:text-[#B4975A]"
                        >
                          Saved Pieces ({wishlistCount})
                        </a>
                        <a
                          role="menuitem"
                          href="#atelier-standard"
                          onClick={() => setAccountDropdownOpen(false)}
                          className="block px-4 py-2 text-[11px] uppercase tracking-[0.15em] text-[#0D0D0D] transition hover:bg-[#E2DDD5]/45 hover:text-[#B4975A]"
                        >
                          Private Styling
                        </a>
                      </div>

                      <div className="border-t border-[#E2DDD5] pt-1">
                        <button
                          role="menuitem"
                          type="button"
                          onClick={() => {
                            setAccountDropdownOpen(false);
                            void logout();
                          }}
                          className="w-full px-4 py-2.5 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-[#0D0D0D] transition hover:bg-[#0D0D0D] hover:text-[#F8F7F4]"
                        >
                          Sign Out
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-1 p-2">
                      <p className="px-2.5 py-1.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#6E6A63]">
                        D &amp; N Client Access
                      </p>
                      <button
                        role="menuitem"
                        type="button"
                        onClick={() => {
                          setAccountDropdownOpen(false);
                          openAuthModal("signin");
                        }}
                        className="w-full px-2.5 py-2 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-[#0D0D0D] transition hover:bg-[#E2DDD5]/50"
                      >
                        Sign In
                      </button>
                      <button
                        role="menuitem"
                        type="button"
                        onClick={() => {
                          setAccountDropdownOpen(false);
                          openAuthModal("create");
                        }}
                        className="w-full bg-[#0D0D0D] px-2.5 py-2 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-[#F8F7F4] transition hover:bg-[#B4975A] hover:text-[#0D0D0D]"
                      >
                        Create Account
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Wishlist */}
            <a
              href="#curated-pieces"
              aria-label={`Wishlist (${wishlistCount})`}
              className="relative hidden shrink-0 p-1.5 text-[#0D0D0D] transition-colors hover:text-[#B4975A] sm:inline-flex"
            >
              <svg
                className="h-[18px] w-[18px]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
              >
                <path d="M12 20.5s-7-4.5-9-9.2C1.4 7.6 4.1 4.5 7.5 4.5c2 0 3.6 1 4.5 2.5.9-1.5 2.5-2.5 4.5-2.5 3.4 0 6.1 3.1 4.5 6.8-2 4.7-9 9.2-9 9.2Z" />
              </svg>
              {wishlistCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#0D0D0D] text-[9px] font-medium text-[#F8F7F4]">
                  {wishlistCount}
                </span>
              )}
            </a>

            {/* Shopping Bag with Count Badge */}
            <button
              type="button"
              onClick={handleBagClick}
              aria-label={`Shopping bag (${bagCount})`}
              className="relative shrink-0 p-1.5 text-[#0D0D0D] transition-colors hover:text-[#B4975A]"
            >
              <svg
                className="h-[18px] w-[18px]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
              >
                <path d="M6 8h12l1 12H5L6 8Z" />
                <path d="M9 8V6a3 3 0 0 1 6 0v2" />
              </svg>
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0D0D0D] px-1 text-[9px] font-semibold text-[#F8F7F4]">
                {bagCount}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Responsive Mobile & Tablet Drawer */}
      {mobileMenuOpen && (
        <div className="border-b border-[#E2DDD5] bg-[#F8F7F4] px-6 py-6 lg:hidden">
          <nav aria-label="Mobile Navigation" className="flex flex-col space-y-4">
            {COLLECTION_ITEMS.map((item) => (
              <a
                key={item.label}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="border-b border-[#E2DDD5]/70 pb-3 text-xs font-medium uppercase tracking-[0.2em] text-[#0D0D0D] transition hover:text-[#B4975A]"
              >
                {item.label}
              </a>
            ))}
            {DIRECT_NAV_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="border-b border-[#E2DDD5]/70 pb-3 text-xs font-medium uppercase tracking-[0.2em] text-[#0D0D0D] transition hover:text-[#B4975A]"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="mt-6 flex flex-col gap-3">
            {user ? (
              <>
                {onOpenOrders && (
                  <button
                    type="button"
                    onClick={handleOpenOrdersClick}
                    className="w-full border border-[#0D0D0D] bg-white py-2.5 text-[11px] font-medium uppercase tracking-[0.18em] text-[#0D0D0D]"
                  >
                    My Orders
                  </button>
                )}
                <div className="flex items-center justify-between border border-[#E2DDD5] bg-white/60 px-4 py-3 text-xs">
                  <div>
                    <p className="font-medium text-[#0D0D0D]">{user.fullName}</p>
                    <p className="text-[11px] text-[#6E6A63]">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void logout();
                    }}
                    className="text-[11px] uppercase tracking-[0.16em] text-[#0D0D0D] underline"
                  >
                    Sign Out
                  </button>
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openAuthModal("create");
                }}
                className="w-full bg-[#0D0D0D] py-3 text-[11px] font-medium uppercase tracking-[0.18em] text-[#F8F7F4]"
              >
                Create Account / Sign In
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}