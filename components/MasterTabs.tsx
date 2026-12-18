import Link from "next/link";

// マスタ・設定まわりの4ページ（商品／仕入先／選択肢／自社情報）を切り替えるタブ。
const TABS = [
  { key: "products", href: "/products", label: "商品マスタ" },
  { key: "suppliers", href: "/suppliers", label: "仕入先マスタ" },
  { key: "agents", href: "/agents", label: "業者マスタ" },
  { key: "masters", href: "/masters", label: "選択肢マスタ" },
  { key: "settings", href: "/settings", label: "自社情報" },
] as const;

export function MasterTabs({ current }: { current: "products" | "suppliers" | "agents" | "masters" | "settings" }) {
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
