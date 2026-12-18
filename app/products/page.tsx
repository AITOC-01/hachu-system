import Link from "next/link";
import { getDB } from "@/lib/db";
import { PageHeader, LinkButton, EmptyState } from "@/components/ui";
import { MasterTabs } from "@/components/MasterTabs";
import { usd } from "@/lib/format";
import HideToggle from "./HideToggle";

export const dynamic = "force-dynamic";

type Product = {
  id: number;
  jp_item_no: string;
  name: string;
  unit_price_usd: number;
  unit_price_usd2: number;
  image_data: string | null;
  is_active: number;
  hide_in_order: number;
  supplier_name: string | null;
  supplier_name2: string | null;
};

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = String(q ?? "").trim();
  const db = await getDB();
  const res = await db
    .prepare(
      `SELECT p.id, p.jp_item_no, p.name, p.unit_price_usd, p.unit_price_usd2,
              p.image_data, p.is_active, p.hide_in_order,
              s1.company_name AS supplier_name,
              s2.company_name AS supplier_name2
         FROM products p
         LEFT JOIN suppliers s1 ON s1.id = p.supplier_id
         LEFT JOIN suppliers s2 ON s2.id = p.supplier_id2
        ORDER BY (CAST(p.jp_item_no AS INTEGER) = 0) ASC,
                 CAST(p.jp_item_no AS INTEGER) DESC,
                 p.jp_item_no DESC`
    )
    .all();
  let products = (res.results ?? []) as unknown as Product[];
  if (query) {
    const needle = query.toLowerCase();
    products = products.filter((p) =>
      [p.jp_item_no, p.name, p.supplier_name, p.supplier_name2]
        .map((v) => String(v ?? "").toLowerCase())
        .some((h) => h.includes(needle))
    );
  }

  return (
    <div>
      <PageHeader
        title="商品マスタ"
        action={
          <div className="flex gap-2">
            <a
              href="/products/export"
              className="inline-flex items-center px-4 py-2 rounded-lg text-sm font-medium text-slate-700 bg-white border border-slate-300 shadow-sm transition-colors hover:bg-slate-50"
            >
              Excelで出力
            </a>
            <LinkButton href="/products/new">＋ 商品を追加</LinkButton>
          </div>
        }
      />
      <MasterTabs current="products" />

      <form method="get" className="mb-4 flex flex-wrap items-center gap-2">
        <input
          type="text"
          name="q"
          defaultValue={query}
          placeholder="品番・品名・仕入先で検索"
          className="w-72 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
        <button type="submit" className="px-4 py-2 rounded-lg text-sm font-medium text-white bg-slate-800 hover:bg-slate-700">
          検索
        </button>
        {query && (
          <Link href="/products" className="text-sm text-slate-500 hover:underline">
            クリア
          </Link>
        )}
        {query && <span className="text-sm text-slate-500">{products.length} 件</span>}
      </form>

      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card overflow-hidden">
        {products.length === 0 ? (
          <EmptyState>
            {query ? "該当する商品がありません。" : "まだ商品がありません。「＋ 商品を追加」から登録してください。"}
          </EmptyState>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-left">
              <tr>
                <th className="px-4 py-2 font-medium">画像</th>
                <th className="px-4 py-2 font-medium">品番</th>
                <th className="px-4 py-2 font-medium">品名</th>
                <th className="px-4 py-2 font-medium">仕入先</th>
                <th className="px-4 py-2 font-medium text-right">単価</th>
                <th className="px-4 py-2 font-medium">発注メニュー</th>
                <th className="px-4 py-2 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-2">
                    {p.image_data ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={p.image_data} alt="" className="h-10 w-10 rounded border border-slate-200 object-contain bg-white" />
                    ) : (
                      <div className="h-10 w-10 rounded border border-dashed border-slate-200 bg-slate-50" />
                    )}
                  </td>
                  <td className="px-4 py-2 font-medium text-slate-700">
                    {p.jp_item_no || "—"}
                  </td>
                  <td className="px-4 py-2 font-medium text-slate-800">
                    {p.name}
                    {!p.is_active && <span className="ml-2 text-xs text-slate-400">停止中</span>}
                  </td>
                  <td className="px-4 py-2 text-slate-600">
                    {p.supplier_name2 ? (
                      <>
                        <div className="text-xs">{p.supplier_name ?? "—"}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{p.supplier_name2}</div>
                      </>
                    ) : (
                      p.supplier_name ?? "—"
                    )}
                  </td>
                  <td className="px-4 py-2 text-right text-slate-700">
                    {p.supplier_name2 ? (
                      <>
                        <div className="text-xs">{usd(p.unit_price_usd)}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{usd(p.unit_price_usd2)}</div>
                      </>
                    ) : (
                      usd(p.unit_price_usd)
                    )}
                  </td>
                  <td className="px-4 py-2">
                    <HideToggle id={p.id} hidden={!!p.hide_in_order} />
                  </td>
                  <td className="px-4 py-2 text-right">
                    <Link href={`/products/${p.id}/edit`} className="text-sm text-slate-600 hover:underline">
                      編集
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
