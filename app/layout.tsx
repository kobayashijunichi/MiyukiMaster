import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Miyuki Master - みゆき食堂メニューダッシュボード",
  description: "みゆき食堂の全メニューを検索・閲覧・集計できるダッシュボード",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
