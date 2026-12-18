import Link from "next/link";
import { getDB } from "@/lib/db";
import { PageHeader, LinkButton, EmptyState } from "@/components/ui";
import { MasterTabs } from "@/components/MasterTabs";

export const dynamic = "force-dynamic";

type Supplier = {
  id: number;
  company_name: string;
  contact_person: string;
  order_route: string;
  region: string;
  email: string;
  homepage: string;
  note: string;
  is_active: number;
};

export default async function SuppliersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = String(q ?? "").trim();
  const db = await getDB();
  const res = await db
    .prepare(
      `SELECT id, company_name, contact_person, order_route, region, email, homepage, note, is_active
         FROM suppliers ORDER BY is_active DESC, company_name`
    )
    .all();
  let suppliers = (res.results ?? []) as unknown as Supplier[];
  if (query) {
    const needle = query.toLowerCase();
    suppliers = suppliers.filter((s) =>
      [s.company_name, s.contact_person, s.region, s.email, s.note]
        .map((v) => String(v ?? "").toLowerCase())
        .some((h) => h.includes(needle))
    );
  }

  return (
    <div>
      <PageHeader
        title="仕入先マスタ"
        action={
          <div className="flex gap-2">
            <a
              href="/suppliers/export"
              className="inline-flex items-center px-4 py-2 rounded-lg text-sm font-medium text-slate-700 bg-white border border-slate-300 shadow-sm transition-colors hover:bg-slate-50"
            >
              Excelで出力
            </a>
            <LinkButton href="/suppliers/new">＋ 仕入先を追加</LinkButton>
          </div>
        }
      />
      <MasterTabs current="suppliers" />

      <form method="get" className="mb-4 flex flex-wrap items-center gap-2">
        <input
          type="text"
          name="q"
          defaultValue={query}
          placeholder="社名・担当者・地域で検索"
          className="w-72 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
        <button type="submit" className="px-4 py-2 rounded-lg text-sm font-medium text-white bg-slate-800 hover:bg-slate-700">
          検索
        </button>
        {query && (
          <Link href="/suppliers" className="text-sm text-slate-500 hover:underline">
            クリア
          </Link>
        )}
        {query && <span className="text-sm text-slate-500">{suppliers.length} 件</span>}
      </form>

      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card overflow-hidden">
        {suppliers.length === 0 ? (
          <EmptyState>
            {query ? "該当する仕入先がありません。" : "まだ仕入先がありません。「＋ 仕入先を追加」から登録してください。"}
          </EmptyState>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-left">
              <tr>
                <th className="px-4 py-2 font-medium">社名</th>
                <th className="px-4 py-2 font-medium">担当者</th>
                <th className="px-4 py-2 font-medium">地域</th>
                <th className="px-4 py-2 font-medium">メール</th>
                <th className="px-4 py-2 font-medium">サイト</th>
                <th className="px-4 py-2 font-medium">状態</th>
                <th className="px-4 py-2 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {suppliers.map((s) => (
                <tr key={s.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-2 font-medium text-slate-800">
                    {s.company_name}
                    {s.note && <span className="ml-2 text-xs text-slate-400">{s.note}</span>}
                  </td>
                  <td className="px-4 py-2 text-slate-600">
                    <div>{s.contact_person}</div>
                    {s.order_route === "李さん経由" && (
                      <div className="mt-0.5 text-xs text-amber-700">李さん経由</div>
                    )}
                  </td>
                  <td className="px-4 py-2 text-slate-600">{s.region}</td>
                  <td className="px-4 py-2 text-slate-600">{s.email}</td>
                  <td className="px-4 py-2">
                    {s.homepage ? (
                      <a
                        href={s.homepage}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-indigo-600 hover:underline"
                      >
                        開く
                      </a>
                    ) : (
                      <span className="text-xs text-slate-300">―</span>
                    )}
                  </td>
                  <td className="px-4 py-2">
                    {s.is_active ? (
                      <span className="text-xs text-green-700">取引中</span>
                    ) : (
                      <span className="text-xs text-slate-400">停止</span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <Link href={`/suppliers/${s.id}/edit`} className="text-sm text-slate-600 hover:underline">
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
