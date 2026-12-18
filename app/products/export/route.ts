import { getDB } from "@/lib/db";

export const dynamic = "force-dynamic";

function esc(s: string): string {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function sc(s: string, bold = false): string {
  return `<Cell${bold ? ' ss:StyleID="b"' : ""}><Data ss:Type="String">${esc(s)}</Data></Cell>`;
}
function nc(n: number): string {
  return `<Cell><Data ss:Type="Number">${Number.isFinite(n) ? n : 0}</Data></Cell>`;
}

/** 商品マスタをまとめて Excel(.xls) で出力する。 */
export async function GET() {
  const db = await getDB();
  const res = await db
    .prepare(
      `SELECT p.jp_item_no, p.name, p.factory_name, p.unit_price_usd, p.unit_price_usd2,
              p.pack_inner, p.pack_carton, p.is_active,
              s1.company_name AS sup1, s2.company_name AS sup2
         FROM products p
         LEFT JOIN suppliers s1 ON s1.id = p.supplier_id
         LEFT JOIN suppliers s2 ON s2.id = p.supplier_id2
        ORDER BY p.jp_item_no`
    )
    .all();
  const list = (res.results ?? []) as unknown as Record<string, unknown>[];

  const rows: string[] = [];
  rows.push(
    `<Row>` +
      sc("日本品番", true) + sc("品名", true) + sc("工場品名(英語)", true) +
      sc("仕入先1", true) + sc("単価1(USD)", true) + sc("仕入先2", true) + sc("単価2(USD)", true) +
      sc("入数/inner", true) + sc("カートン", true) + sc("状態", true) +
    `</Row>`
  );
  for (const p of list) {
    rows.push(
      `<Row>` +
        sc(String(p.jp_item_no ?? "")) +
        sc(String(p.name ?? "")) +
        sc(String(p.factory_name ?? "")) +
        sc(String(p.sup1 ?? "")) +
        nc(Number(p.unit_price_usd ?? 0)) +
        sc(String(p.sup2 ?? "")) +
        nc(Number(p.unit_price_usd2 ?? 0)) +
        nc(Number(p.pack_inner ?? 0)) +
        nc(Number(p.pack_carton ?? 0)) +
        sc(Number(p.is_active ?? 1) ? "有効" : "停止") +
      `</Row>`
    );
  }

  const xml =
    `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?>` +
    `<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">` +
    `<Styles><Style ss:ID="b"><Font ss:Bold="1"/></Style></Styles>` +
    `<Worksheet ss:Name="商品マスタ"><Table>` +
    `<Column ss:Width="90"/><Column ss:Width="240"/><Column ss:Width="200"/><Column ss:Width="200"/>` +
    `<Column ss:Width="90"/><Column ss:Width="200"/><Column ss:Width="90"/>` +
    `<Column ss:Width="80"/><Column ss:Width="70"/><Column ss:Width="60"/>` +
    rows.join("") +
    `</Table></Worksheet></Workbook>`;

  const t = new Date();
  const ymd = `${t.getFullYear()}${String(t.getMonth() + 1).padStart(2, "0")}${String(t.getDate()).padStart(2, "0")}`;
  return new Response(xml, {
    headers: {
      "Content-Type": "application/vnd.ms-excel; charset=utf-8",
      "Content-Disposition": `attachment; filename="products_${ymd}.xls"`,
    },
  });
}
