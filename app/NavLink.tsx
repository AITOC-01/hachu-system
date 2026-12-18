"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// 今いるページのメニューを判定する。
function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  // 発注一覧は /orders と /orders/123 など。ただし /orders/new は「新規発注」側。
  if (href === "/orders")
    return pathname === "/orders" || (pathname.startsWith("/orders/") && pathname !== "/orders/new");
  return pathname === href || pathname.startsWith(href + "/");
}

export function NavLink({
  href,
  label,
  variant,
}: {
  href: string;
  label: string;
  variant: "work" | "setting";
}) {
  const pathname = usePathname();
  const active = isActive(pathname, href);
  const base =
    "relative px-3.5 py-2.5 text-sm rounded-t-lg transition-colors duration-150";

  if (active) {
    // 今いるページ：白いタブ＋下に藍のラインで強調
    return (
      <Link
        href={href}
        aria-current="page"
        className={`${base} font-semibold bg-white text-slate-900 shadow-sm`}
      >
        {label}
        <span className="pointer-events-none absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-indigo-500" />
      </Link>
    );
  }

  const inactive =
    variant === "work"
      ? "font-medium text-slate-100 hover:bg-white/10"
      : "text-slate-300 hover:bg-white/10 hover:text-white";
  return (
    <Link href={href} className={`${base} ${inactive}`}>
      {label}
    </Link>
  );
}
