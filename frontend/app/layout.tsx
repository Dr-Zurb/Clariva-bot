import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { ContainerQueryPolyfillLoader } from "@/components/ContainerQueryPolyfillLoader";
import { RegisterConsultWorker } from "@/components/pwa/RegisterConsultWorker";
import { THEME_BOOT_SCRIPT } from "@/lib/theme";
import "./globals.css";

/**
 * Inter via next/font (UI-1).
 *
 * `--font-sans` is consumed by tailwind.config.ts `fontFamily.sans` so
 * every component picking up the default sans stack inherits Inter
 * automatically. `display: "swap"` keeps the first paint readable on
 * slow connections.
 */
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: process.env.NEXT_PUBLIC_APP_URL
    ? new URL(process.env.NEXT_PUBLIC_APP_URL)
    : undefined,
  title: {
    default: "Halo Aid",
    template: "%s · Halo Aid",
  },
  description: "Social media assistance for doctors.",
  applicationName: "Halo Aid",
  manifest: "/manifest.json",
  icons: {
    icon: [{ url: "/icon-halo.svg", type: "image/svg+xml" }],
    shortcut: "/icon-halo.svg",
    apple: "/icon-halo.svg",
  },
  openGraph: {
    title: "Halo Aid",
    description: "Social media assistance for doctors.",
    type: "website",
    siteName: "Halo Aid",
    images: [{ url: "/brand/og.svg", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    images: ["/brand/og.svg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <ContainerQueryPolyfillLoader />
        <RegisterConsultWorker />
        {children}
      </body>
    </html>
  );
}
