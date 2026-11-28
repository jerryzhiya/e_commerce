"use client";

import React, { useState } from "react";
import { Navbar } from "@/app/components/layouts/Navbar";
import { Footer } from "@/app/components/layouts/Footer";
import { LandingPage } from "@/app/components/storefront/landingpage";
import { ShoppingBagDrawer } from "@/app/components/ShoppingBagDrawer";
import { MyOrdersDrawer } from "@/app/components/myOderDrawer";
import type { BagCheckoutItem } from "@/app/lib/orders.api";

export default function HomePage() {
  const [bagItems, setBagItems] = useState<BagCheckoutItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [bagDrawerOpen, setBagDrawerOpen] = useState(false);
  const [ordersDrawerOpen, setOrdersDrawerOpen] = useState(false);

  const handleToggleWishlist = (id: string) => {
    setWishlistIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddToBag = (incoming: BagCheckoutItem) => {
    setBagItems((prev) => {
      const existingIndex = prev.findIndex(
        (item) =>
          item.productId === incoming.productId &&
          item.sku === incoming.sku &&
          item.size === incoming.size &&
          item.colorName === incoming.colorName
      );

      if (existingIndex === -1) {
        return [...prev, incoming];
      }

      return prev.map((item, idx) =>
        idx === existingIndex
          ? { ...item, quantity: item.quantity + incoming.quantity }
          : item
      );
    });
    setBagDrawerOpen(true);
  };

  const handleUpdateBagQuantity = (index: number, nextQuantity: number) => {
    if (nextQuantity <= 0) {
      setBagItems((prev) => prev.filter((_, idx) => idx !== index));
      return;
    }

    setBagItems((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, quantity: nextQuantity } : item
      )
    );
  };

  const handleRemoveBagItem = (index: number) => {
    setBagItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleClearBag = () => {
    setBagItems([]);
  };

  const totalBagCount = bagItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#0D0D0D]">
      <Navbar
        bagCount={totalBagCount}
        wishlistCount={wishlistIds.length}
        onOpenSearch={() => {
          document
            .getElementById("curated-pieces")
            ?.scrollIntoView({ behavior: "smooth" });
        }}
        onOpenBag={() => setBagDrawerOpen(true)}
        onOpenOrders={() => setOrdersDrawerOpen(true)}
      />

      <LandingPage
        wishlistIds={wishlistIds}
        onToggleWishlist={handleToggleWishlist}
        onAddToBag={handleAddToBag}
      />

      <Footer />

      <ShoppingBagDrawer
        isOpen={bagDrawerOpen}
        items={bagItems}
        onClose={() => setBagDrawerOpen(false)}
        onUpdateQuantity={handleUpdateBagQuantity}
        onRemoveItem={handleRemoveBagItem}
        onClearBag={handleClearBag}
      />

      <MyOrdersDrawer
        isOpen={ordersDrawerOpen}
        onClose={() => setOrdersDrawerOpen(false)}
      />
    </div>
  );
}