import type { Metadata, Viewport } from "next";
import React from "react";
import "./globals.css";
import { PwaRegistrar } from "@/components/pwa/PwaRegistrar";

export const metadata: Metadata = {
  title: "Taller de Mundos",
  description: "Mundo abierto familiar de misiones, estudio y construcción.",
  applicationName: "Taller de Mundos",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Taller de Mundos" },
};

export const viewport: Viewport = {
  themeColor: "#f59e0b",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="bg-slate-950 text-slate-100 antialiased">
        <PwaRegistrar />
        {children}
      </body>
    </html>
  );
}
