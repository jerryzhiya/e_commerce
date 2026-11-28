import type { Metadata } from "next";
import { Cormorant_Garamond, Poppins } from "next/font/google";
import "./globals.css";
import { Providers } from "./provider";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-serif",
});

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-sans",
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "") ||
  "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "D & N — Home of Luxury Collections",
    template: "%s | D & N — Home of Luxury Collections",
  },
  description:
    "The Art of Tailored Silhouette. Quiet luxury, bespoke tailoring, cashmere knitwear, outerwear, and evening pieces crafted for Abuja, Lagos & beyond.",
  keywords: [
    "D & N",
    "luxury collections Nigeria",
    "Abuja luxury fashion",
    "Lagos couture",
    "tailored silhouette",
    "cashmere knitwear",
    "evening formal wear",
    "private styling Abuja",
  ],
  applicationName: "D & N — Home of Luxury Collections",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_NG",
    url: "/",
    siteName: "D & N — Home of Luxury Collections",
    title: "D & N — Home of Luxury Collections",
    description:
      "Quiet luxury, tailored silhouettes, and seasonal maison pieces with complimentary Abuja (FCT) delivery above ₦250,000 and nationwide dispatch.",
  },
  twitter: {
    card: "summary_large_image",
    title: "D & N — Home of Luxury Collections",
    description:
      "The Art of Tailored Silhouette. Curated luxury collections crafted for Abuja, Lagos & beyond.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${cormorant.variable} ${poppins.variable}`}
    >
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#F8F7F4] font-[family-name:var(--font-sans)] text-[#0D0D0D] antialiased selection:bg-[#B4975A]/25"
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}