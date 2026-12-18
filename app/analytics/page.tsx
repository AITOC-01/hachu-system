import Link from "next/link";
import { getDB } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { ReportTabs } from "@/components/ReportTabs";
import { applyProgress } from "@/lib/stages";

export const dynamic = "force-dynamic";

function parseDate(s: unknown): Date | null {
  const t = String(s ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}/.test(t)) return null;
  const d = new Date(t.slice(0, 10) + "T00:00:00");
  return isNaN(d.getTime()) ? null : d;
}
function diffDays(a: Date | null, b: Date | null): number | null {
  if (!a || !b) return null;
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}
const avg = (arr: number[]) => (arr.length ? Math.round(arr.reduce((s, n) => s + n, 0) / arr.length) : null);
const show = (n: number | null) => (n === null ? "—" : `${n}日`);

export default async function AnalyticsPage() {
  const db = await getDB();
  const ordRes = await db.prepare(`SELECT * FROM orders`).all();
  const orders = (ordRes.results ?? []) as unknown as Record<string, unknown>[];
  const supRes = await db.prepare(`SELECT id, company_name FROM suppliers`).all();
  const supName: Record<string, string> = {};
  for (const s of (supRes.results ?? []) as unknown as { id: number; company_name: string }[])
    supName[String(s.id)] = s.company_name;

  type Row = {
    id: number;
    order_no: string;
    supplier: string;
    supplierId: string;
    d_make: number | null; // 発注→完成
    d_ship: number | null; // 完成→出港
    d_port: number | null; // 出港→入港
    d_arr: number | null; // 入港→入荷
    d_total: number | null; // 発注→入荷
    delayMake: number | null; // 完成遅延（実際−予定）
  };

  const rows: Row[] = [];
  for (const o of orders) {
    applyProgress(o);
    const order = parseDate(o.order_date);
    const make = parseDate(o.actual_ready_date);
    const etd = parseDate(o.etd_changed);
    const port = parseDate(o.eta_port);
    const arr = parseDate(o.arrival_date);
    const makePlan = parseDate(o.goods_ready_date);
    rows.push({
      id: Number(o.id),
      order_no: String(o.order_no ?? ""),
      supplier: supName[String(o.supplier_id)] ?? "",
      supplierId: String(o.supplier_id),
      d_make: diffDays(order, make),
      d_ship: diffDays(make, etd),
      d_port: diffDays(etd, port),
      d_arr: diffDays(port, arr),
      d_total: diffDays(order, arr),
      delayMake: diffDays(makePlan, make), // 正=予定より遅い
    });
  }

  // 全体サマリー
  const totals = rows.map((r) => r.d_total).filter((n): n is number => n !== null);
  const makes = rows.map((r) => r.d_make).filter((n): n is number => n !== null);
  const delays = rows.map((r) => r.delayMake).filter((n): n is number => n !== null);
  const lateCount = delays.filter((n) => n > 0).length;

  // 仕入先別
  const bySup: Record<string, Row[]> = {};
  for (const r of rows) (bySup[r.supplierId] ??= []).push(r);
  const supStats = Object.entries(bySup)
    .map(([sid, list]) => {
      const mk = list.map((r) => r.d_make).filter((n): n is number => n !== null);
      const dl = list.map((r) => r.delayMake).filter((n): n is number => n !== null);
      const late = dl.filter((n) => n > 0).length;
      return {
        supplier: supName[sid] ?? "",
        count: list.length,
        avgMake: avg(mk),
        avgDelay: avg(dl),
        lateRate: dl.length ? Math.round((late / dl.length) * 100) : null,
        dlN: dl.length,
      };
    })
    .sort((a, b) => b.count - a.count);

  const Tile = ({ label, value }: { label: string; value: string }) => (
    <div className="rounded-2xl border border-slate-200/70 bg-white px-4 py-5 text-center shadow-card">
      <div className="text-sm font-medium text-slate-500">{label}</div>
      <div className="mt-1 text-2xl md:text-3xl font-bold text-slate-800 tabular-nums">{value}</div>
    </div>
  );

  return (
    <div>
      <PageHeader title="リードタイム・遅延分析" />
      <ReportTabs current="analytics" />
      <p className="text-sm text-slate-500 mb-5">
        各発注の実績日付（発注日・完成日・出港日・入港日・入荷日）から、工程ごとの日数と遅延を自動で集計します。日付が入っていない工程は「—」です。
      </p>

      {/* サマリー */}
      <div className="mb-6 grid grid-cols-2 md:grid-cols-4 gap-4">
        <Tile label="平均 発注→入荷" value={show(avg(totals))} />
        <Tile label="平均 発注→完成" value={show(avg(makes))} />
        <Tile label="完成が遅れた件数" value={`${lateCount}件`} />
        <Tile label="平均 完成遅延" value={show(avg(delays))} />
      </div>

      {/* 仕入先別 */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-6 mb-6">
        <h2 className="text-base font-semibold text-slate-800 border-l-4 border-indigo-500 pl-2 mb-4">仕入先別の納期</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm whitespace-nowrap">
            <thead className="text-slate-500 text-left border-b border-slate-200">
              <tr>
                <th className="py-2 pr-2 font-medium">仕入先</th>
                <th className="py-2 px-2 font-medium text-right">発注 件数</th>
                <th className="py-2 px-2 font-medium text-right">平均 納期（発注→完成）</th>
                <th className="py-2 px-2 font-medium text-right">平均 完成遅延</th>
                <th className="py-2 pl-2 font-medium text-right">遅延率</th>
              </tr>
            </thead>
            <tbody>
              {supStats.map((s, i) => (
                <tr key={i} className="border-b border-slate-100">
                  <td className="py-2 pr-2 text-slate-700 max-w-[260px] truncate">{s.supplier}</td>
                  <td className="py-2 px-2 text-right tabular-nums text-slate-600">{s.count}</td>
                  <td className="py-2 px-2 text-right tabular-nums text-slate-700">{show(s.avgMake)}</td>
                  <td className={`py-2 px-2 text-right tabular-nums ${s.avgDelay !== null && s.avgDelay > 0 ? "text-red-600 font-medium" : "text-slate-700"}`}>
                    {show(s.avgDelay)}
                  </td>
                  <td className={`py-2 pl-2 text-right tabular-nums ${s.lateRate !== null && s.lateRate > 0 ? "text-red-600 font-medium" : "text-slate-500"}`}>
                    {s.lateRate === null ? "—" : `${s.lateRate}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate-400">※ 遅延率＝完成予定日より実際の完成日が遅れた発注の割合（完成予定日・完成日の両方が入っている発注のみで計算）。</p>
      </div>

      {/* 発注別の工程日数 */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-6">
        <h2 className="text-base font-semibold text-slate-800 border-l-4 border-indigo-500 pl-2 mb-4">発注ごとの工程日数</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm whitespace-nowrap">
            <thead className="text-slate-500 text-left border-b border-slate-200">
              <tr>
                <th className="py-2 pr-2 font-medium">発注NO</th>
                <th className="py-2 px-2 font-medium">仕入先</th>
                <th className="py-2 px-2 font-medium text-right">発注→完成</th>
                <th className="py-2 px-2 font-medium text-right">完成→出港</th>
                <th className="py-2 px-2 font-medium text-right">出港→入港</th>
                <th className="py-2 px-2 font-medium text-right">入港→入荷</th>
                <th className="py-2 px-2 font-medium text-right">合計(発注→入荷)</th>
                <th className="py-2 pl-2 font-medium text-right">完成遅延</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="py-2 pr-2">
                    <Link href={`/orders/${r.id}`} className="text-slate-800 font-medium hover:underline">{r.order_no}</Link>
                  </td>
                  <td className="py-2 px-2 text-slate-600 max-w-[200px] truncate">{r.supplier}</td>
                  <td className="py-2 px-2 text-right tabular-nums text-slate-600">{show(r.d_make)}</td>
                  <td className="py-2 px-2 text-right tabular-nums text-slate-600">{show(r.d_ship)}</td>
                  <td className="py-2 px-2 text-right tabular-nums text-slate-600">{show(r.d_port)}</td>
                  <td className="py-2 px-2 text-right tabular-nums text-slate-600">{show(r.d_arr)}</td>
                  <td className="py-2 px-2 text-right tabular-nums text-slate-800 font-medium">{show(r.d_total)}</td>
                  <td className={`py-2 pl-2 text-right tabular-nums ${r.delayMake !== null && r.delayMake > 0 ? "text-red-600 font-medium" : "text-slate-500"}`}>
                    {r.delayMake === null ? "—" : r.delayMake > 0 ? `+${r.delayMake}日` : `${r.delayMake}日`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
