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
        <div className="mx-auto my-6 max-w-7xl rounded-[2rem] bg-panel p-6 shadow-sm md:p-8 print:m-0 print:rounded-none print:bg-white print:p-0 print:shadow-none">
          <Nav />
          <main>{children}</main>
          <footer className="no-print pt-8 text-xs text-neutral-500">{PEMBELI.catatan}</footer>
        </div>
      </body>
    </html>
  );
}
