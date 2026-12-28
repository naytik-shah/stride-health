import type { Metadata, Viewport } from "next";
import { APP } from "@/config/app";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: APP.name, template: `%s | ${APP.name}` },
  description: APP.tagline,
  applicationName: APP.name,
  appleWebApp: { capable: true, title: APP.name, statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="antialiased">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
