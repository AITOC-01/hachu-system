import { getDB } from "@/lib/db";

export const dynamic = "force-dynamic";

function esc(s: string): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
function sc(s: string, bold = false): string {
  return `<Cell${bold ? ' ss:StyleID="b"' : ""}><Data ss:Type="String">${esc(s)}</Data></Cell>`;
}
function nc(n: number, bold = false): string {
  return `<Cell${bold ? ' ss:StyleID="b"' : ""}><Data ss:Type="Number">${Number.isFinite(n) ? n : 0}</Data></Cell>`;
}
function row(cells: string): string {
  return `<Row>${cells}</Row>`;
}
function sheet(name: string, cols: number, body: string): string {
  const colTags = Array.from({ length: cols }, () => `<Column ss:Width="140"/>`).join("");
  return `<Worksheet ss:Name="${esc(name)}"><Table>${colTags}${body}</Table></Worksheet>`;
}
const num = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : 0;
};

/** 集計（仕入先別・年間・月別・商品別・仕入先×年）をまとめて Excel(.xls) で出力する。 */
export async function GET(req: Request) {
  const db = await getDB();
  const url = new URL(req.url);

  const ordRes = await db.prepare(`SELECT id, order_no, order_date, supplier_id, total_usd FROM orders`).all();
  const orders = (ordRes.results ?? []) as unknown as Record<string, unknown>[];

  const supRes = await db.prepare(`SELECT id, company_name FROM suppliers`).all();
  const supName: Record<string, string> = {};
  for (const s of (supRes.results ?? []) as unknown as { id: number; company_name: string }[])
    supName[String(s.id)] = s.company_name;

  const itemRes = await db
    .prepare(
      `SELECT oi.product_id, oi.name AS item_name, oi.quantity, oi.amount_usd, oi.order_id,
              p.jp_item_no, p.name AS product_name
         FROM order_items oi LEFT JOIN products p ON p.id = oi.product_id`
    )
    .all();
  const itemRows = (itemRes.results ?? []) as unknown as Record<string, unknown>[];

  const yearOf = (o: Record<string, unknown>) => String(o.order_date ?? "").slice(0, 4);
  const monthOf = (o: Record<string, unknown>) => String(o.order_date ?? "").slice(0, 7);
  const years = Array.from(new Set(orders.map(yearOf).filter((y) => /^\d{4}$/.test(y)))).sort().reverse();
  const nowYear = String(new Date().getFullYear());
  const qYear = url.searchParams.get("year") ?? "";
  const selectedYear = years.includes(qYear) ? qYear : years[0] ?? nowYear;

  // 仕入先別
  const supMap = new Map<string, { name: string; count: number; total: number; yearCount: number; yearTotal: number }>();
  for (const o of orders) {
    const id = String(o.supplier_id);
    const cur = supMap.get(id) ?? { name: supName[id] ?? `仕入先ID ${id}`, count: 0, total: 0, yearCount: 0, yearTotal: 0 };
    cur.count += 1;
    cur.total += num(o.total_usd);
    if (yearOf(o) === selectedYear) { cur.yearCount += 1; cur.yearTotal += num(o.total_usd); }
    supMap.set(id, cur);
  }
  const supList = [...supMap.values()].sort((a, b) => b.total - a.total);

  // 年別
  const yearMap = new Map<string, { count: number; total: number }>();
  for (const o of orders) {
    const y = yearOf(o);
    if (!/^\d{4}$/.test(y)) continue;
    const cur = yearMap.get(y) ?? { count: 0, total: 0 };
    cur.count += 1; cur.total += num(o.total_usd);
    yearMap.set(y, cur);
  }
  const yearList = [...yearMap.entries()].sort((a, b) => b[0].localeCompare(a[0]));

  // 月別（選択年）
  const monMap = new Map<string, { count: number; total: number }>();
  for (const o of orders) {
    if (yearOf(o) !== selectedYear) continue;
    const m = monthOf(o);
    if (!/^\d{4}-\d{2}$/.test(m)) continue;
    const cur = monMap.get(m) ?? { count: 0, total: 0 };
    cur.count += 1; cur.total += num(o.total_usd);
    monMap.set(m, cur);
  }
  const monList = [...monMap.entries()].sort((a, b) => a[0].localeCompare(b[0]));

  // 商品別
  const itemMap = new Map<string, { code: string; name: string; qty: number; amount: number; orderIds: Set<string> }>();
  for (const r of itemRows) {
    const pid = r.product_id == null ? "" : String(r.product_id);
    const key = pid || "name:" + String(r.item_name ?? "");
    const cur = itemMap.get(key) ?? { code: String(r.jp_item_no ?? "").trim(), name: String(r.product_name ?? r.item_name ?? "").trim(), qty: 0, amount: 0, orderIds: new Set<string>() };
    cur.qty += num(r.quantity);
    cur.amount += num(r.amount_usd);
    cur.orderIds.add(String(r.order_id));
    itemMap.set(key, cur);
  }
  const itemList = [...itemMap.values()].sort((a, b) => b.amount - a.amount);

  // 仕入先×年
  const crossMap = new Map<string, { name: string; byYear: Record<string, number>; total: number }>();
  for (const o of orders) {
    const y = yearOf(o);
    if (!/^\d{4}$/.test(y)) continue;
    const id = String(o.supplier_id);
    const cur = crossMap.get(id) ?? { name: supName[id] ?? `仕入先ID ${id}`, byYear: {}, total: 0 };
    cur.byYear[y] = (cur.byYear[y] ?? 0) + num(o.total_usd);
    cur.total += num(o.total_usd);
    crossMap.set(id, cur);
  }
  const crossList = [...crossMap.values()].sort((a, b) => b.total - a.total);

  // --- シート生成 ---
  // 仕入先別
  let b1 = row(sc("仕入先", true) + sc("件数（累計）", true) + sc("合計（累計）", true) + sc(`件数（${selectedYear}年）`, true) + sc(`合計（${selectedYear}年）`, true));
  for (const r of supList) b1 += row(sc(r.name) + nc(r.count) + nc(r.total) + nc(r.yearCount) + nc(r.yearTotal));
  const s1 = sheet("仕入先別", 5, b1);

  // 年間
  let b2 = row(sc("年", true) + sc("件数", true) + sc("合計", true));
  for (const [y, v] of yearList) b2 += row(sc(y + "年") + nc(v.count) + nc(v.total));
  const s2 = sheet("年間", 3, b2);

  // 月別
  let b3 = row(sc(`月（${selectedYear}年）`, true) + sc("件数", true) + sc("合計", true));
  for (const [m, v] of monList) b3 += row(sc(m) + nc(v.count) + nc(v.total));
  const s3 = sheet("月別", 3, b3);

  // 商品別
  let b4 = row(sc("品番", true) + sc("品名", true) + sc("発注回数", true) + sc("累計数量", true) + sc("累計金額", true));
  for (const r of itemList) b4 += row(sc(r.code) + sc(r.name) + nc(r.orderIds.size) + nc(r.qty) + nc(r.amount));
  const s4 = sheet("商品別", 5, b4);

  // 仕入先×年
  let hdr = sc("仕入先", true);
  for (const y of years) hdr += sc(y + "年", true);
  hdr += sc("合計", true);
  let b5 = row(hdr);
  for (const r of crossList) {
    let cells = sc(r.name);
    for (const y of years) cells += nc(r.byYear[y] ?? 0);
    cells += nc(r.total);
    b5 += row(cells);
  }
  const s5 = sheet("仕入先x年", years.length + 2, b5);

  const xml =
    `<?xml version="1.0"?>` +
    `<?mso-application progid="Excel.Sheet"?>` +
    `<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">` +
    `<Styles><Style ss:ID="b"><Font ss:Bold="1"/></Style></Styles>` +
    s1 + s2 + s3 + s4 + s5 +
    `</Workbook>`;

  const today = new Date();
  const ymd = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, "0")}${String(today.getDate()).padStart(2, "0")}`;
  return new Response(xml, {
    headers: {
      "Content-Type": "application/vnd.ms-excel; charset=utf-8",
      "Content-Disposition": `attachment; filename="reports_${ymd}.xls"`,
    },
  });
}
