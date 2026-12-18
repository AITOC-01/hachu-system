import { getDB } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { ReportTabs } from "@/components/ReportTabs";

export const dynamic = "force-dynamic";

const num = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : 0;
};
const usd = (n: number) =>
  "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const sp = await searchParams;
  const db = await getDB();

  const ordRes = await db
    .prepare(`SELECT id, order_no, order_date, supplier_id, total_usd FROM orders`)
    .all();
  const orders = (ordRes.results ?? []) as unknown as Record<string, unknown>[];

  const supRes = await db.prepare(`SELECT id, company_name FROM suppliers`).all();
  const supName: Record<string, string> = {};
  for (const s of (supRes.results ?? []) as unknown as { id: number; company_name: string }[])
    supName[String(s.id)] = s.company_name;

  // 商品別集計の元データ（明細＋商品マスタの品番・品名）
  const itemRes = await db
    .prepare(
      `SELECT oi.product_id, oi.name AS item_name, oi.quantity, oi.amount_usd, oi.order_id,
              p.jp_item_no, p.name AS product_name
         FROM order_items oi
         LEFT JOIN products p ON p.id = oi.product_id`
    )
    .all();
  const itemRows = (itemRes.results ?? []) as unknown as Record<string, unknown>[];

  const yearOf = (o: Record<string, unknown>) => String(o.order_date ?? "").slice(0, 4);
  const monthOf = (o: Record<string, unknown>) => String(o.order_date ?? "").slice(0, 7);

  // 年の一覧（新しい順）
  const years = Array.from(new Set(orders.map(yearOf).filter((y) => /^\d{4}$/.test(y)))).sort().reverse();
  const nowYear = String(new Date().getFullYear());
  const selectedYear = sp.year && years.includes(sp.year) ? sp.year : years[0] ?? nowYear;

  // ① 仕入先別（累計＋選択年）
  type SupAgg = { id: string; name: string; count: number; total: number; yearCount: number; yearTotal: number };
  const supMap = new Map<string, SupAgg>();
  for (const o of orders) {
    const id = String(o.supplier_id);
    const cur = supMap.get(id) ?? { id, name: supName[id] ?? `仕入先ID ${id}`, count: 0, total: 0, yearCount: 0, yearTotal: 0 };
    cur.count += 1;
    cur.total += num(o.total_usd);
    if (yearOf(o) === selectedYear) {
      cur.yearCount += 1;
      cur.yearTotal += num(o.total_usd);
    }
    supMap.set(id, cur);
  }
  const supList = [...supMap.values()].sort((a, b) => b.total - a.total);
  const grandTotal = supList.reduce((s, r) => s + r.total, 0);
  const grandCount = supList.reduce((s, r) => s + r.count, 0);
  const yearGrandTotal = supList.reduce((s, r) => s + r.yearTotal, 0);
  const yearGrandCount = supList.reduce((s, r) => s + r.yearCount, 0);

  // ② 年別
  type YearAgg = { year: string; count: number; total: number };
  const yearMap = new Map<string, YearAgg>();
  for (const o of orders) {
    const y = yearOf(o);
    if (!/^\d{4}$/.test(y)) continue;
    const cur = yearMap.get(y) ?? { year: y, count: 0, total: 0 };
    cur.count += 1;
    cur.total += num(o.total_usd);
    yearMap.set(y, cur);
  }
  const yearList = [...yearMap.values()].sort((a, b) => b.year.localeCompare(a.year));

  // ③ 月別（選択年）
  type MonAgg = { month: string; count: number; total: number };
  const monMap = new Map<string, MonAgg>();
  for (const o of orders) {
    if (yearOf(o) !== selectedYear) continue;
    const m = monthOf(o);
    if (!/^\d{4}-\d{2}$/.test(m)) continue;
    const cur = monMap.get(m) ?? { month: m, count: 0, total: 0 };
    cur.count += 1;
    cur.total += num(o.total_usd);
    monMap.set(m, cur);
  }
  const monList = [...monMap.values()].sort((a, b) => a.month.localeCompare(b.month));

  // ④ 商品別（累計の発注数・金額・回数）
  type ItemAgg = { key: string; code: string; name: string; qty: number; amount: number; orderIds: Set<string> };
  const itemMap = new Map<string, ItemAgg>();
  for (const r of itemRows) {
    const pid = r.product_id == null ? "" : String(r.product_id);
    const key = pid || "name:" + String(r.item_name ?? "");
    const code = String(r.jp_item_no ?? "").trim();
    const name = String(r.product_name ?? r.item_name ?? "").trim();
    const cur = itemMap.get(key) ?? { key, code, name, qty: 0, amount: 0, orderIds: new Set<string>() };
    cur.qty += num(r.quantity);
    cur.amount += num(r.amount_usd);
    cur.orderIds.add(String(r.order_id));
    itemMap.set(key, cur);
  }
  const itemList = [...itemMap.values()].sort((a, b) => b.amount - a.amount);

  // ⑤ 仕入先×年 クロス集計（セル＝合計USD）
  const crossYears = years; // 新しい順
  type CrossRow = { id: string; name: string; byYear: Record<string, number>; total: number };
  const crossMap = new Map<string, CrossRow>();
  for (const o of orders) {
    const y = yearOf(o);
    if (!/^\d{4}$/.test(y)) continue;
    const id = String(o.supplier_id);
    const cur = crossMap.get(id) ?? { id, name: supName[id] ?? `仕入先ID ${id}`, byYear: {}, total: 0 };
    cur.byYear[y] = (cur.byYear[y] ?? 0) + num(o.total_usd);
    cur.total += num(o.total_usd);
    crossMap.set(id, cur);
  }
  const crossList = [...crossMap.values()].sort((a, b) => b.total - a.total);
  const crossColTotal: Record<string, number> = {};
  for (const y of crossYears) crossColTotal[y] = crossList.reduce((s, r) => s + (r.byYear[y] ?? 0), 0);

  const card = "bg-white rounded-2xl border border-slate-200/70 shadow-card p-6";
  const th = "py-2 px-3 text-left font-medium text-slate-500 border-b border-slate-200";
  const td = "py-2 px-3 border-b border-slate-100";
  const tdr = td + " text-right tabular-nums";

  return (
    <div>
      <PageHeader
        title="集計"
        action={
          <a
            href={`/reports/export?year=${selectedYear}`}
            className="inline-flex items-center px-4 py-2 rounded-lg text-sm font-medium text-slate-700 bg-white border border-slate-300 shadow-sm transition-colors hover:bg-slate-50"
          >
            Excelで出力
          </a>
        }
      />
      <ReportTabs current="reports" />

      <div className="space-y-6">
        {/* 年の切り替え */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-slate-500">対象年：</span>
          {years.length === 0 && <span className="text-sm text-slate-400">発注データがありません。</span>}
          {years.map((y) => (
            <a
              key={y}
              href={`/reports?year=${y}`}
              className={
                "inline-flex items-center px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors " +
                (y === selectedYear
                  ? "bg-slate-800 text-white border-slate-800"
                  : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50")
              }
            >
              {y}年
            </a>
          ))}
        </div>

        {/* サマリー */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <SummaryTile label="発注 合計（累計）" value={usd(grandTotal)} sub={`${grandCount}件`} />
          <SummaryTile label={`発注 合計（${selectedYear}年）`} value={usd(yearGrandTotal)} sub={`${yearGrandCount}件`} />
          <SummaryTile label="仕入先 数" value={`${supList.length}`} sub="取引した仕入先" />
          <SummaryTile label="年数" value={`${yearList.length}`} sub="発注のある年" />
        </div>

        {/* ① 仕入先別 */}
        <div className={card}>
          <h2 className="text-base font-bold text-slate-800 mb-3">仕入先別 発注金額</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className={th}>仕入先</th>
                  <th className={th + " text-right"}>件数（累計）</th>
                  <th className={th + " text-right"}>合計（累計）</th>
                  <th className={th + " text-right"}>件数（{selectedYear}年）</th>
                  <th className={th + " text-right"}>合計（{selectedYear}年）</th>
                </tr>
              </thead>
              <tbody>
                {supList.map((r) => (
                  <tr key={r.id}>
                    <td className={td}>{r.name}</td>
                    <td className={tdr}>{r.count}</td>
                    <td className={tdr}>{usd(r.total)}</td>
                    <td className={tdr}>{r.yearCount || "—"}</td>
                    <td className={tdr}>{r.yearTotal ? usd(r.yearTotal) : "—"}</td>
                  </tr>
                ))}
                {supList.length === 0 && (
                  <tr>
                    <td className={td} colSpan={5}>
                      データがありません。
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ② 年別 */}
        <div className={card}>
          <h2 className="text-base font-bold text-slate-800 mb-3">年間 発注金額</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className={th}>年</th>
                  <th className={th + " text-right"}>件数</th>
                  <th className={th + " text-right"}>合計</th>
                </tr>
              </thead>
              <tbody>
                {yearList.map((r) => (
                  <tr key={r.year}>
                    <td className={td}>{r.year}年</td>
                    <td className={tdr}>{r.count}</td>
                    <td className={tdr}>{usd(r.total)}</td>
                  </tr>
                ))}
                {yearList.length === 0 && (
                  <tr>
                    <td className={td} colSpan={3}>
                      データがありません。
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ③ 月別（選択年） */}
        <div className={card}>
          <h2 className="text-base font-bold text-slate-800 mb-3">月別 発注金額（{selectedYear}年）</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className={th}>月</th>
                  <th className={th + " text-right"}>件数</th>
                  <th className={th + " text-right"}>合計</th>
                </tr>
              </thead>
              <tbody>
                {monList.map((r) => (
                  <tr key={r.month}>
                    <td className={td}>{r.month.replace("-", "年") + "月"}</td>
                    <td className={tdr}>{r.count}</td>
                    <td className={tdr}>{usd(r.total)}</td>
                  </tr>
                ))}
                {monList.length === 0 && (
                  <tr>
                    <td className={td} colSpan={3}>
                      {selectedYear}年の発注はありません。
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ④ 商品別 */}
        <div className={card}>
          <h2 className="text-base font-bold text-slate-800 mb-3">商品別 累計（発注数・金額）</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className={th}>品番</th>
                  <th className={th}>品名</th>
                  <th className={th + " text-right"}>発注回数</th>
                  <th className={th + " text-right"}>累計数量</th>
                  <th className={th + " text-right"}>累計金額</th>
                </tr>
              </thead>
              <tbody>
                {itemList.map((r) => (
                  <tr key={r.key}>
                    <td className={td + " font-medium"}>{r.code || "—"}</td>
                    <td className={td}>{r.name || "—"}</td>
                    <td className={tdr}>{r.orderIds.size}</td>
                    <td className={tdr}>{r.qty.toLocaleString("en-US")}</td>
                    <td className={tdr}>{usd(r.amount)}</td>
                  </tr>
                ))}
                {itemList.length === 0 && (
                  <tr>
                    <td className={td} colSpan={5}>
                      データがありません。
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ⑤ 仕入先×年 クロス集計 */}
        <div className={card}>
          <h2 className="text-base font-bold text-slate-800 mb-3">仕入先 × 年（発注金額）</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className={th}>仕入先</th>
                  {crossYears.map((y) => (
                    <th key={y} className={th + " text-right"}>{y}年</th>
                  ))}
                  <th className={th + " text-right"}>合計</th>
                </tr>
              </thead>
              <tbody>
                {crossList.map((r) => (
                  <tr key={r.id}>
                    <td className={td}>{r.name}</td>
                    {crossYears.map((y) => (
                      <td key={y} className={tdr}>{r.byYear[y] ? usd(r.byYear[y]) : "—"}</td>
                    ))}
                    <td className={tdr + " font-medium"}>{usd(r.total)}</td>
                  </tr>
                ))}
                {crossList.length > 0 && (
                  <tr>
                    <td className={td + " font-bold"}>合計</td>
                    {crossYears.map((y) => (
                      <td key={y} className={tdr + " font-bold"}>{usd(crossColTotal[y] ?? 0)}</td>
                    ))}
                    <td className={tdr + " font-bold"}>{usd(grandTotal)}</td>
                  </tr>
                )}
                {crossList.length === 0 && (
                  <tr>
                    <td className={td} colSpan={crossYears.length + 2}>データがありません。</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <p className="text-xs text-slate-400">
          ※ 金額は各発注の商品合計（USD）です。商品ごとの単価の履歴は、商品マスタで各商品を開くと確認できます。
        </p>
      </div>
    </div>
  );
}

function SummaryTile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-4">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-xl font-bold text-slate-800 mt-1 tabular-nums">{value}</div>
      <div className="text-xs text-slate-400 mt-0.5">{sub}</div>
    </div>
  );
}
