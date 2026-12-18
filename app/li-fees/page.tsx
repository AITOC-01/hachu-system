import Link from "next/link";
import { getDB } from "@/lib/db";
import { PageHeader, Card, SubmitButton } from "@/components/ui";
import { ReportTabs } from "@/components/ReportTabs";
import { createLiShipment, deleteLiShipment } from "./actions";

export const dynamic = "force-dynamic";

type Row = {
  id: number;
  ship_date: string;
  invoice_total: number;
  rate_pct: number;
  note: string;
};

const usd = (n: number) =>
  "$" + (n ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function todayStr() {
  const d = new Date();
  const z = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

export default async function LiFeesPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const { year } = await searchParams;
  const db = await getDB();
  const res = await db.prepare(`SELECT * FROM li_shipments ORDER BY ship_date DESC, id DESC`).all();
  const all = (res.results ?? []) as unknown as Row[];

  // 年の一覧（出荷日の先頭4桁）
  const years = Array.from(new Set(all.map((r) => (r.ship_date || "").slice(0, 4)).filter((y) => y.length === 4))).sort().reverse();
  const selectedYear = year && years.includes(year) ? year : "all";
  const rows = selectedYear === "all" ? all : all.filter((r) => (r.ship_date || "").slice(0, 4) === selectedYear);

  const totalInvoice = rows.reduce((s, r) => s + (r.invoice_total || 0), 0);
  const totalFee = rows.reduce((s, r) => s + (r.invoice_total || 0) * (r.rate_pct || 0) / 100, 0);

  const th = "px-3 py-2 text-left text-xs font-semibold text-slate-500 border-b border-slate-200";
  const thr = "px-3 py-2 text-right text-xs font-semibold text-slate-500 border-b border-slate-200";
  const td = "px-3 py-2 text-sm text-slate-700 border-b border-slate-100";
  const tdr = "px-3 py-2 text-sm text-slate-700 border-b border-slate-100 text-right tabular-nums";

  return (
    <div>
      <PageHeader title="李さん費用" />
      <ReportTabs current="li-fees" />

      <p className="text-sm text-slate-500 mb-5">
        李さん経由の出荷ごとに、INVOICE合計（USD）を入力すると、費用（INVOICE合計 × 率）が自動で計算されます。
      </p>

      {/* 年の絞り込み */}
      {years.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-4">
          <Link
            href="/li-fees"
            className={"px-3 py-1 rounded-lg text-sm " + (selectedYear === "all" ? "bg-slate-800 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200")}
          >
            すべて
          </Link>
          {years.map((y) => (
            <Link
              key={y}
              href={`/li-fees?year=${y}`}
              className={"px-3 py-1 rounded-lg text-sm " + (selectedYear === y ? "bg-slate-800 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200")}
            >
              {y}年
            </Link>
          ))}
        </div>
      )}

      {/* 集計タイル */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        <div className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-card">
          <div className="text-xs text-slate-500">出荷件数{selectedYear !== "all" ? `（${selectedYear}年）` : ""}</div>
          <div className="mt-1 text-2xl font-bold text-slate-800 tabular-nums">{rows.length}</div>
        </div>
        <div className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-card">
          <div className="text-xs text-slate-500">INVOICE合計</div>
          <div className="mt-1 text-2xl font-bold text-slate-800 tabular-nums">{usd(totalInvoice)}</div>
        </div>
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 shadow-card">
          <div className="text-xs text-indigo-600">李さん費用（合計）</div>
          <div className="mt-1 text-2xl font-bold text-indigo-700 tabular-nums">{usd(totalFee)}</div>
        </div>
      </div>

      {/* 追加フォーム */}
      <Card>
        <h2 className="text-base font-bold text-slate-800 mb-3">出荷を追加</h2>
        <form action={createLiShipment} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <label className="block sm:col-span-3">
            <span className="block text-sm font-medium text-slate-700 mb-1">出荷日</span>
            <input type="date" name="ship_date" defaultValue={todayStr()} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none" />
          </label>
          <label className="block sm:col-span-3">
            <span className="block text-sm font-medium text-slate-700 mb-1">INVOICE合計（USD）</span>
            <input type="number" step="0.01" name="invoice_total" placeholder="0.00" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-right focus:border-indigo-500 focus:outline-none" />
          </label>
          <label className="block sm:col-span-2">
            <span className="block text-sm font-medium text-slate-700 mb-1">率（%）</span>
            <input type="number" step="0.1" name="rate_pct" defaultValue="3" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-right focus:border-indigo-500 focus:outline-none" />
          </label>
          <label className="block sm:col-span-2">
            <span className="block text-sm font-medium text-slate-700 mb-1">備考</span>
            <input type="text" name="note" placeholder="任意" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none" />
          </label>
          <div className="sm:col-span-2">
            <SubmitButton>追加する</SubmitButton>
          </div>
        </form>
      </Card>

      {/* 一覧 */}
      <div className="mt-6 rounded-2xl border border-slate-200/70 bg-white shadow-card overflow-hidden">
        <table className="w-full">
          <thead className="bg-slate-50">
            <tr>
              <th className={th}>出荷日</th>
              <th className={thr}>INVOICE合計</th>
              <th className={thr}>率</th>
              <th className={thr}>李さん費用</th>
              <th className={th}>備考</th>
              <th className={th}>操作</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td className={td} colSpan={6}>
                  <span className="text-slate-400">まだ出荷が登録されていません。上の「出荷を追加」から入力してください。</span>
                </td>
              </tr>
            ) : (
              rows.map((r) => {
                const fee = (r.invoice_total || 0) * (r.rate_pct || 0) / 100;
                const del = deleteLiShipment.bind(null, r.id);
                return (
                  <tr key={r.id} className="hover:bg-slate-50/50">
                    <td className={td}>{r.ship_date || "―"}</td>
                    <td className={tdr}>{usd(r.invoice_total)}</td>
                    <td className={tdr}>{r.rate_pct}%</td>
                    <td className={tdr + " font-semibold text-indigo-700"}>{usd(fee)}</td>
                    <td className={td}>{r.note}</td>
                    <td className={td}>
                      <div className="flex gap-3 items-center">
                        <Link href={`/li-fees/${r.id}/edit`} className="text-sm text-indigo-600 hover:underline">編集</Link>
                        <form action={del}>
                          <button type="submit" className="text-sm text-red-600 hover:underline">削除</button>
                        </form>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
