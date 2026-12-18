import { getDB } from "@/lib/db";
import { currentStageNo, STAGE_SHORTS, applyProgress } from "@/lib/stages";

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
const num = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : 0;
};

/** 発注の一覧をまとめて Excel(.xls) で出力する（バックアップ・集計用）。 */
export async function GET() {
  const db = await getDB();
  const ordRes = await db.prepare(`SELECT * FROM orders ORDER BY created_at DESC`).all();
  const orders = (ordRes.results ?? []) as unknown as Record<string, unknown>[];

  const supRes = await db.prepare(`SELECT id, company_name FROM suppliers`).all();
  const supName: Record<string, string> = {};
  for (const s of (supRes.results ?? []) as unknown as { id: number; company_name: string }[])
    supName[String(s.id)] = s.company_name;

  // 明細集計（先頭商品名・数量合計）
  const aggRes = await db
    .prepare(
      `SELECT order_id,
              COALESCE(SUM(quantity),0) AS total_qty,
              (SELECT name FROM order_items x WHERE x.order_id = order_items.order_id ORDER BY line_no LIMIT 1) AS first_item
         FROM order_items GROUP BY order_id`
    )
    .all();
  const agg: Record<string, { total_qty: number; first_item: string }> = {};
  for (const a of (aggRes.results ?? []) as unknown as { order_id: number; total_qty: number; first_item: string }[])
    agg[String(a.order_id)] = { total_qty: a.total_qty, first_item: a.first_item };

  const shortByNo: Record<number, string> = {};
  for (const s of STAGE_SHORTS) shortByNo[s.no] = s.short;

  const rows: string[] = [];
  rows.push(
    `<Row>` +
      sc("発注NO", true) + sc("発注日", true) + sc("仕入先", true) + sc("商品（先頭）", true) +
      sc("数量合計", true) + sc("合計USD", true) + sc("現在の段階", true) +
      sc("前金$", true) + sc("前金送金日", true) + sc("残金$", true) + sc("残金送金日", true) +
    `</Row>`
  );

  for (const o of orders) {
    applyProgress(o);
    const id = String(o.id);
    const a = agg[id] ?? { total_qty: 0, first_item: "" };
    const stageNo = currentStageNo(o);
    const stageText = stageNo === 0 ? "完了" : `${stageNo}. ${shortByNo[stageNo] ?? ""}`;
    rows.push(
      `<Row>` +
        sc(String(o.order_no ?? "")) +
        sc(String(o.order_date ?? "")) +
        sc(supName[String(o.supplier_id)] ?? "") +
        sc(a.first_item ?? "") +
        nc(num(a.total_qty)) +
        nc(num(o.total_usd)) +
        sc(stageText) +
        nc(num(o.pay1_usd)) +
        sc(String(o.pay1_date ?? "")) +
        nc(num(o.pay2_usd)) +
        sc(String(o.pay2_date ?? "")) +
      `</Row>`
    );
  }

  const xml =
    `<?xml version="1.0"?>` +
    `<?mso-application progid="Excel.Sheet"?>` +
    `<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">` +
    `<Styles><Style ss:ID="b"><Font ss:Bold="1"/></Style></Styles>` +
    `<Worksheet ss:Name="発注一覧"><Table>` +
    `<Column ss:Width="90"/><Column ss:Width="90"/><Column ss:Width="220"/><Column ss:Width="220"/>` +
    `<Column ss:Width="70"/><Column ss:Width="90"/><Column ss:Width="120"/>` +
    `<Column ss:Width="80"/><Column ss:Width="90"/><Column ss:Width="90"/><Column ss:Width="90"/>` +
    rows.join("") +
    `</Table></Worksheet></Workbook>`;

  const today = new Date();
  const ymd = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, "0")}${String(today.getDate()).padStart(2, "0")}`;
  return new Response(xml, {
    headers: {
      "Content-Type": "application/vnd.ms-excel; charset=utf-8",
      "Content-Disposition": `attachment; filename="orders_${ymd}.xls"`,
    },
  });
}
