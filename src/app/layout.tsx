import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://zpay-ai.vercel.app"),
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
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-[100dvh] font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
