import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Practice Portal",
  description: "A multi-tenant client portal for firms.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
