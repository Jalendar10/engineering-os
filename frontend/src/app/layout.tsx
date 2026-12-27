import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "EngineeringOS — Unified Engineering Intelligence Platform",
  description: "Enterprise engineering, architecture, AI agent, data lineage, and observability operating system.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body>{children}</body>
    </html>
  );
}
