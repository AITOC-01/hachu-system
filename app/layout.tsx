import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { currentUserEmail } from "@/lib/auth";
import { NavLink } from "./NavLink";

export const metadata: Metadata = {
  title: "輸入管理システム",
  description: "中国仕入先への発注・輸入・入荷を管理する社内システム",
};

// 毎日使う作業
const workItems = [
  { href: "/", label: "ホーム" },
  { href: "/orders", label: "発注一覧" },
  { href: "/orders/new", label: "新規発注" },
  { href: "/shipments", label: "出荷" },
  { href: "/reports", label: "集計・分析" },
];
// たまに使う設定・マスタ（1つにまとめ、開いた先でタブ切り替え）
const settingItems = [
  { href: "/products", label: "マスタ・設定" },
];

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const email = await currentUserEmail();
  return (
    <html lang="ja" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <header className="sticky top-0 z-40 bg-gradient-to-b from-slate-900 to-slate-800 text-white shadow-card-lg">
          <div className="px-4 lg:px-6 py-3 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2.5 group">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white shadow-md ring-1 ring-black/5 overflow-hidden">
                {/* 会社ロゴ（public/logo.gif） */}
                <img src="/logo.gif" alt="AITOC CORPORATION" className="h-7 w-7 object-contain" />
              </span>
              <span className="flex flex-col leading-tight">
                <span className="text-base font-bold tracking-tight">輸入管理システム</span>
                <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-indigo-300/80">AITOC CORPORATION</span>
              </span>
            </Link>
            <span className="text-xs text-slate-300/90">{email}</span>
          </div>
          <nav className="bg-white/5 backdrop-blur-sm border-t border-white/10">
            <div className="px-4 lg:px-6 flex flex-wrap items-center gap-1">
              {workItems.map((item) => (
                <NavLink key={item.href} href={item.href} label={item.label} variant="work" />
              ))}
              <div className="ml-auto flex flex-wrap gap-1 border-l border-white/10 pl-2">
                {settingItems.map((item) => (
                  <NavLink key={item.href} href={item.href} label={item.label} variant="setting" />
                ))}
              </div>
            </div>
          </nav>
        </header>
        <main className="flex-1">
          <div className="mx-auto max-w-6xl px-4 py-7 animate-rise">{children}</div>
        </main>
        <footer className="border-t border-slate-200/70 bg-white/70 backdrop-blur-sm">
          <div className="px-4 lg:px-6 py-3 text-xs text-slate-500">
            社内利用専用 ／ 輸入管理システム
          </div>
        </footer>
      </body>
    </html>
  );
}
