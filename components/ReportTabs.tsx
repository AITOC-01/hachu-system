import Link from "next/link";

// 「集計・分析」まわりの3ページ（集計／支払い管理／納期分析）を切り替えるタブ。
const TABS = [
  { key: "reports", href: "/reports", label: "集計" },
  { key: "payments", href: "/payments", label: "支払い管理" },
  { key: "analytics", href: "/analytics", label: "納期分析" },
  { key: "li-fees", href: "/li-fees", label: "李さん費用" },
] as const;

export function ReportTabs({ current }: { current: "reports" | "payments" | "analytics" | "li-fees" }) {
  return (
    <div className="flex flex-wrap gap-1 mb-5 border-b border-slate-200">
      {TABS.map((t) => {
        const active = t.key === current;
        return (
          <Link
            key={t.key}
            href={t.href}
            className={
              "inline-flex items-center px-4 py-2 text-sm font-medium rounded-t-lg border-b-2 -mb-px transition-colors " +
              (active
                ? "border-slate-800 text-slate-900"
                : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300")
            }
          >
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}
