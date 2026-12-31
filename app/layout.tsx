import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const pixel = localFont({
  src: "./fonts/fusion-pixel-12px-zh-hans.woff2",
  variable: "--font-pixel",
  display: "swap",
  weight: "400",
});

export const metadata: Metadata = {
  title: "异界牌徒",
  description: "跌入推崇扑克的异世界。新手村之后是精灵林、矮人矿城、树人古森、兽人荒原、龙裔火山，最后到魔王城。",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#140e0a",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN" className={`${pixel.variable} dark h-full`}>
      <body className="min-h-full bg-[#140e0a] font-pixel text-[#f0e2c4]">{children}</body>
    </html>
  );
}
