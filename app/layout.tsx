import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "WealthFlow Pro",
  description: "Quản lý tài sản, mục tiêu và kế hoạch tài chính cá nhân",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
