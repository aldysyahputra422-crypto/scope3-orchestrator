import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Nav from "@/components/Nav";
import { PEMBELI } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Scope 3 Supplier Carbon & ESG Orchestrator",
  description: "Audit emisi pemasok dari bukti primer: portal pemasok, n8n, AI Vision, carbon engine GHG Protocol, dan command center ESG.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased`}>
        <Nav />
        <main className="mx-auto max-w-6xl px-5 py-8">{children}</main>
        <footer className="no-print mx-auto max-w-6xl px-5 pb-10 text-xs text-slate-500">{PEMBELI.catatan}</footer>
      </body>
    </html>
  );
}
