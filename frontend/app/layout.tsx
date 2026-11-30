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
  // Without a base, Next uses the listen address (localhost:10000 on Render)
  // for link-preview images.
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://axolem.com"),
  title: {
    default: "Axolem",
    template: "%s · Axolem",
  },
  description: "Social media assistance for doctors.",
  applicationName: "Axolem",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/brand/axolem/favicon.svg", type: "image/svg+xml" },
      { url: "/brand/axolem/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/axolem/favicon-16.png", sizes: "16x16", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: "/brand/axolem/app-icon-dark-180.png",
  },
  openGraph: {
    title: "Axolem",
    description: "Social media assistance for doctors.",
    type: "website",
    siteName: "Axolem",
    images: [{ url: "/brand/axolem/logo-light-1200w.png", width: 1200, height: 465 }],
  },
  twitter: {
    card: "summary_large_image",
    images: ["/brand/axolem/logo-light-1200w.png"],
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
