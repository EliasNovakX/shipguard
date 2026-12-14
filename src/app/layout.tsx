import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ShipGuard — AI Visual QA & Conversion Sentinel",
  description:
    "Inspect any live URL across Desktop & Mobile in a real cloud browser, catch layout & CRO regressions in 10 seconds, and copy a 1-click Cursor fix contract.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const msProjectSlug = process.env.NEXT_PUBLIC_MS_PROJECT_SLUG || "shipguard";

  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable} dark`}>
      <body className="min-h-screen bg-[#08090C] text-[#F3F4F6] antialiased selection:bg-emerald-400/25 selection:text-emerald-200">
        {children}
        {/* Merry Shipmas real-user telemetry */}
        <Script
          defer
          src="https://app.merryshipmas.com/u.js"
          data-project={msProjectSlug}
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
