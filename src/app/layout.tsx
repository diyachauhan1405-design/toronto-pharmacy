import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Fraunces } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { fullAddress, pharmacy, siteUrl } from "@/config/pharmacy";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap", axes: ["opsz"] });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${pharmacy.name} | Prescriptions, Vaccines & Pharmacist Care in Toronto`,
    template: `%s | ${pharmacy.name}`,
  },
  description:
    "Book flu shots, COVID-19 vaccines and minor ailment assessments, request prescription refills and transfers online at Renew Toronto Pharmacy.",
  openGraph: { type: "website", siteName: pharmacy.name, locale: "en_CA" },
  twitter: { card: "summary_large_image" },
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = { themeColor: "#1e5a52", width: "device-width", initialScale: 1 };

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Pharmacy",
  name: pharmacy.name,
  url: siteUrl,
  telephone: pharmacy.phone,
  address: {
    "@type": "PostalAddress",
    streetAddress: pharmacy.address.street,
    addressLocality: pharmacy.address.city,
    addressRegion: pharmacy.address.province,
    postalCode: pharmacy.address.postalCode,
    addressCountry: pharmacy.address.country,
  },
  openingHoursSpecification: pharmacy.hours
    .filter((h) => h.open)
    .map((h) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: h.day, opens: h.open, closes: h.close })),
  description: fullAddress(),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-CA" className={`${jakarta.variable} ${fraunces.variable}`}>
      <body className="font-sans antialiased min-h-dvh flex flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:bg-white focus:px-4 focus:py-2 focus:rounded-lg focus:shadow-lg">
          Skip to content
        </a>
        <Header />
        <main id="main" className="flex-1">{children}</main>
        <Footer />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </body>
    </html>
  );
}
