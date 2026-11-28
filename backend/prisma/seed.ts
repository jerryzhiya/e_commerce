import bcrypt from "bcryptjs";
import { PrismaClient, Role, ClientTier, GarmentCategory, GarmentBadge } from "@prisma/client";
import { env } from "../src/config/env.js";

const prisma = new PrismaClient();

async function seedUsers() {
  const adminPasswordHash = await bcrypt.hash(env.SEED_ADMIN_PASSWORD, 12);

  await prisma.user.upsert({
    where: { email: env.SEED_ADMIN_EMAIL.toLowerCase() },
    update: {
      fullName: env.SEED_ADMIN_NAME,
      phone: env.SEED_ADMIN_PHONE || null,
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
      tier: ClientTier.VIC,
    },
    create: {
      fullName: env.SEED_ADMIN_NAME,
      email: env.SEED_ADMIN_EMAIL.toLowerCase(),
      phone: env.SEED_ADMIN_PHONE || null,
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
      tier: ClientTier.VIC,
    },
  });

  if (env.SEED_CLIENT_EMAIL && env.SEED_CLIENT_PASSWORD) {
    const clientPasswordHash = await bcrypt.hash(env.SEED_CLIENT_PASSWORD, 12);
    const clientEmail = env.SEED_CLIENT_EMAIL.toLowerCase();

    await prisma.user.upsert({
      where: { email: clientEmail },
      update: {
        fullName: env.SEED_CLIENT_NAME || "D & N Private Client",
        phone: env.SEED_CLIENT_PHONE || null,
        passwordHash: clientPasswordHash,
        role: Role.CUSTOMER,
      },
      create: {
        fullName: env.SEED_CLIENT_NAME || "D & N Private Client",
        email: clientEmail,
        phone: env.SEED_CLIENT_PHONE || null,
        passwordHash: clientPasswordHash,
        role: Role.CUSTOMER,
        tier: ClientTier.PRIVATE_CLIENT,
      },
    });
  }
}

async function seedProducts() {
  const garments = [
    {
      slug: "the-nocturne-gown",
      title: "The Nocturne Gown",
      subtitle: "SILK FAILLE · HAND FINISHED IN LAGOS",
      description: "Sculpted evening silhouette cut from structured silk faille for formal occasions.",
      category: GarmentCategory.EVENING_FORMAL,
      gender: "Women",
      badge: GarmentBadge.LIMITED_RUN,
      priceNgn: 7760000,
      images: ["/images/editorial-grid.png"],
      isPublished: true,
      isFeatured: true,
      variants: [
        { sku: "DN-EVN-001-S-BLK", size: "S", colorName: "Obsidian", colorHex: "#0D0D0D", stock: 3 },
        { sku: "DN-EVN-001-M-BLK", size: "M", colorName: "Obsidian", colorHex: "#0D0D0D", stock: 4 },
        { sku: "DN-EVN-001-L-GLD", size: "L", colorName: "Brushed Gold", colorHex: "#B4975A", stock: 2 },
      ],
    },
    {
      slug: "alessia-trench",
      title: "Alessia Trench",
      subtitle: "ITALIAN DOUBLE-FACE CASHMERE",
      description: "Fluid double-faced cashmere trench tailored for clean movement and layering.",
      category: GarmentCategory.TAILORED_OUTERWEAR,
      gender: "Women",
      badge: GarmentBadge.NEW_SEASON,
      priceNgn: 5120000,
      images: ["/images/campaign-hero.png"],
      isPublished: true,
      isFeatured: true,
      variants: [
        { sku: "DN-OUT-002-S-ALB", size: "S", colorName: "Alabaster", colorHex: "#F8F7F4", stock: 5 },
        { sku: "DN-OUT-002-M-ALB", size: "M", colorName: "Alabaster", colorHex: "#F8F7F4", stock: 6 },
        { sku: "DN-OUT-002-L-BLK", size: "L", colorName: "Obsidian", colorHex: "#0D0D0D", stock: 2 },
      ],
    },
    {
      slug: "sofia-cashmere-set",
      title: "Sofia Cashmere Set",
      subtitle: "100% ITALIAN CASHMERE",
      description: "Refined knitwear two-piece crafted in fine Italian cashmere for understated ease.",
      category: GarmentCategory.CASHMERE_KNITWEAR,
      gender: "Women",
      badge: GarmentBadge.NEW_SEASON,
      priceNgn: 2320000,
      images: ["/images/editorial-grid.png"],
      isPublished: true,
      isFeatured: true,
      variants: [
        { sku: "DN-KNT-003-XS-STN", size: "XS", colorName: "Stone", colorHex: "#6E6A63", stock: 4 },
        { sku: "DN-KNT-003-S-STN", size: "S", colorName: "Stone", colorHex: "#6E6A63", stock: 7 },
        { sku: "DN-KNT-003-M-STN", size: "M", colorName: "Stone", colorHex: "#6E6A63", stock: 5 },
      ],
    },
  ];

  for (const garment of garments) {
    await prisma.product.upsert({
      where: { slug: garment.slug },
      update: garment,
      create: garment,
    });
  }
}

async function main() {
  await seedUsers();
  await seedProducts();
  console.log("Seeded D & N — Home of Luxury Collections successfully.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    throw err;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });