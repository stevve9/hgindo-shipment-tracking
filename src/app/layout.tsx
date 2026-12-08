import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "HGINDO Shipment Tracking System",
  description:
    "Sistem manajemen booking, pelacakan kargo AIR/SEA, Pre-Alert otomatis, dan analisis risiko demurrage PT HGINDO.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
