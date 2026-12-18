import { getDB } from "@/lib/db";
import { PrintButton } from "../[id]/po/PrintButton";
import { currentStageNo, STAGE_SHORTS, applyProgress } from "@/lib/stages";

export const dynamic = "force-dynamic";

const num = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : 0;
};
const usd = (n: number) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default async function OrdersPrintPage() {
  const db = await getDB();
  const ordRes = await db.prepare(`SELECT * FROM orders ORDER BY created_at DESC`).all();
  const orders = (ordRes.results ?? []) as unknown as Record<string, unknown>[];

  const supRes = await db.prepare(`SELECT id, company_name FROM suppliers`).all();
  const supName: Record<string, string> = {};
  for (const s of (supRes.results ?? []) as unknown as { id: number; company_name: string }[])
    supName[String(s.id)] = s.company_name;

  const aggRes = await db
    .prepare(
      `SELECT order_id, COALESCE(SUM(quantity),0) AS total_qty,
              (SELECT name FROM order_items x WHERE x.order_id = order_items.order_id ORDER BY line_no LIMIT 1) AS first_item
         FROM order_items GROUP BY order_id`
    )
    .all();
  const agg: Record<string, { total_qty: number; first_item: string }> = {};
  for (const a of (aggRes.results ?? []) as unknown as { order_id: number; total_qty: number; first_item: string }[])
    agg[String(a.order_id)] = { total_qty: a.total_qty, first_item: a.first_item };

  const shortByNo: Record<number, string> = {};
  for (const s of STAGE_SHORTS) shortByNo[s.no] = s.short;

  const today = new Date();
  const todayStr = `${today.getFullYear()}/${today.getMonth() + 1}/${today.getDate()}`;

  return (
    <div className="px-4 lg:px-6 py-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-800">発注 管理表</h1>
          <p className="text-xs text-slate-500">出力日：{todayStr}　全 {orders.length} 件</p>
        </div>
        <PrintButton />
      </div>

      <table className="print-table w-full text-sm border-collapse">
        <thead>
          <tr className="bg-slate-100 text-left">
            <th className="px-2 py-1 border border-slate-300">発注NO</th>
            <th className="px-2 py-1 border border-slate-300">発注日</th>
            <th className="px-2 py-1 border border-slate-300">仕入先</th>
            <th className="px-2 py-1 border border-slate-300">商品</th>
            <th className="px-2 py-1 border border-slate-300 text-right">数量</th>
            <th className="px-2 py-1 border border-slate-300 text-right">合計</th>
            <th className="px-2 py-1 border border-slate-300">現在の段階</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => {
            applyProgress(o);
            const id = String(o.id);
            const a = agg[id] ?? { total_qty: 0, first_item: "" };
            const stageNo = currentStageNo(o);
            const stageText = stageNo === 0 ? "完了" : `${stageNo}. ${shortByNo[stageNo] ?? ""}`;
            return (
              <tr key={id}>
                <td className="px-2 py-1 border border-slate-300 font-medium">{String(o.order_no ?? "")}</td>
                <td className="px-2 py-1 border border-slate-300">{String(o.order_date ?? "")}</td>
                <td className="px-2 py-1 border border-slate-300">{supName[String(o.supplier_id)] ?? ""}</td>
                <td className="px-2 py-1 border border-slate-300">{a.first_item ?? ""}</td>
                <td className="px-2 py-1 border border-slate-300 text-right tabular-nums">{num(a.total_qty).toLocaleString("en-US")}</td>
                <td className="px-2 py-1 border border-slate-300 text-right tabular-nums">{usd(num(o.total_usd))}</td>
                <td className="px-2 py-1 border border-slate-300">{stageText}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
