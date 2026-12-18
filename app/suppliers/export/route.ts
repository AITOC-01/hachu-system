import { getDB } from "@/lib/db";

export const dynamic = "force-dynamic";

function esc(s: string): string {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function sc(s: string, bold = false): string {
  return `<Cell${bold ? ' ss:StyleID="b"' : ""}><Data ss:Type="String">${esc(s)}</Data></Cell>`;
}

/** 仕入先マスタをまとめて Excel(.xls) で出力する。 */
export async function GET() {
  const db = await getDB();
  const res = await db
    .prepare(
      `SELECT company_name, contact_person, region, email, phone, fax, address,
              order_route, trade_terms, payment_terms, note, is_active
         FROM suppliers ORDER BY is_active DESC, company_name`
    )
    .all();
  const list = (res.results ?? []) as unknown as Record<string, unknown>[];

  const rows: string[] = [];
  rows.push(
    `<Row>` +
      sc("社名", true) + sc("担当者", true) + sc("地域", true) + sc("メール", true) +
      sc("電話", true) + sc("FAX", true) + sc("住所", true) +
      sc("発注ルート", true) + sc("貿易条件", true) + sc("前金条件", true) + sc("備考", true) + sc("状態", true) +
    `</Row>`
  );
  for (const s of list) {
    rows.push(
      `<Row>` +
        sc(String(s.company_name ?? "")) +
        sc(String(s.contact_person ?? "")) +
        sc(String(s.region ?? "")) +
        sc(String(s.email ?? "")) +
        sc(String(s.phone ?? "")) +
        sc(String(s.fax ?? "")) +
        sc(String(s.address ?? "")) +
        sc(String(s.order_route ?? "")) +
        sc(String(s.trade_terms ?? "")) +
        sc(String(s.payment_terms ?? "")) +
        sc(String(s.note ?? "")) +
        sc(Number(s.is_active ?? 1) ? "取引中" : "停止") +
      `</Row>`
    );
  }

  const xml =
    `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?>` +
    `<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">` +
    `<Styles><Style ss:ID="b"><Font ss:Bold="1"/></Style></Styles>` +
    `<Worksheet ss:Name="仕入先マスタ"><Table>` +
    rows.join("") +
    `</Table></Worksheet></Workbook>`;

  const t = new Date();
  const ymd = `${t.getFullYear()}${String(t.getMonth() + 1).padStart(2, "0")}${String(t.getDate()).padStart(2, "0")}`;
  return new Response(xml, {
    headers: {
      "Content-Type": "application/vnd.ms-excel; charset=utf-8",
      "Content-Disposition": `attachment; filename="suppliers_${ymd}.xls"`,
    },
  });
}
