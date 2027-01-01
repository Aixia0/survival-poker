import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "纸牌小镇",
  description: "剪纸纸艺风的异界牌桌。新手村之后是精灵林、矮人矿城、树人古森、兽人荒原、龙裔火山，最后到魔王城。",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F6E8CF",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN" className="h-full">
      <body className="min-h-full bg-[var(--paper-cream)] text-[var(--paper-ink)]">{children}</body>
    </html>
  );
}
