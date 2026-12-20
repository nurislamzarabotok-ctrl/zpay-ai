import type { Metadata, Viewport } from "next";
import { Instrument_Serif, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin", "cyrillic-ext"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const serif = Instrument_Serif({
  subsets: ["latin"],
  variable: "--font-serif",
  weight: ["400"],
  style: ["normal", "italic"],
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin", "cyrillic"],
  variable: "--font-mono",
  weight: ["400", "500", "600"],
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export const metadata: Metadata = {
  title: "ZPayAI — Private AI, paid in Zcash",
  description:
    "Zero-account, zero-retention AI services settled via Zcash shielded ZIP-321 payment requests and powered by Overpay metered inference.",
  manifest: "/manifest.json",
  icons: {
    icon: "/brand/zpay-emblem.png",
    apple: "/brand/zpay-emblem.png",
  },
  openGraph: {
    title: "ZPayAI — Private AI, settled in Zcash",
    description:
      "Pay per AI request with a shielded ZIP-321 QR code and Overpay metered inference. Zero accounts, zero bank cards, zero stored prompts.",
    images: [{ url: "/brand/zpay-hero-banner.png", width: 1200, height: 675, alt: "ZPayAI Banner" }],
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable} ${mono.variable}`}>
      <body className="min-h-screen font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
