import { getPoData } from "@/lib/po";

export const dynamic = "force-dynamic";

function esc(s: string): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
function strCell(s: string, bold = false): string {
  return `<Cell${bold ? ' ss:StyleID="b"' : ""}><Data ss:Type="String">${esc(s)}</Data></Cell>`;
}
// 複数行セル（商品説明用）。改行を Excel の改行(&#10;)に変換し、折り返し表示スタイルを適用。
function multiCell(s: string): string {
  const body = esc(s).replace(/\r?\n/g, "&#10;");
  return `<Cell ss:StyleID="wrap"><Data ss:Type="String">${body}</Data></Cell>`;
}
function numCell(n: number, bold = false): string {
  return `<Cell${bold ? ' ss:StyleID="b"' : ""}><Data ss:Type="Number">${n}</Data></Cell>`;
}
function row(cells: string): string {
  return `<Row>${cells}</Row>`;
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const po = await getPoData(Number(id));
  if (!po) return new Response("Not found", { status: 404 });

  const rows: string[] = [];
  rows.push(row(strCell(po.company.name, true)));
  if (po.company.homepage) rows.push(row(strCell(po.company.homepage)));
  if (po.company.address) rows.push(row(strCell(po.company.address)));
  if (po.company.phone || po.company.fax)
    rows.push(row(strCell(`TEL : ${po.company.phone}   FAX : ${po.company.fax}`)));
  rows.push(row(""));
  rows.push(row(strCell("PURCHASE ORDER", true)));
  rows.push(row(strCell(`NO. ${po.order_no}`) + strCell(`DATE : ${po.date_str}`)));
  rows.push(row(""));
  rows.push(row(strCell("SELLERS :") + strCell(po.seller.contact_person)));
  rows.push(row(strCell("") + strCell(po.seller.company_name)));
  if (po.seller.address) rows.push(row(strCell("") + strCell(po.seller.address)));
  if (po.seller.phone || po.seller.fax)
    rows.push(row(strCell("") + strCell(`Tel: ${po.seller.phone}  Fax: ${po.seller.fax}`)));
  rows.push(row(""));
  rows.push(
    row(
      strCell("Description", true) +
        strCell("Quantity", true) +
        strCell("Unit Price USD$", true) +
        strCell("Amount USD$", true)
    )
  );
  if (po.trade_terms) {
    rows.push(row(strCell("") + strCell(po.trade_terms, true)));
  }
  for (const it of po.items) {
    rows.push(
      row(
        multiCell(it.description) +
          numCell(it.quantity) +
          numCell(Number(it.unit_price_usd.toFixed(3))) +
          numCell(Number(it.amount_usd.toFixed(2)))
      )
    );
  }
  rows.push(row(strCell("") + strCell("") + strCell("Total", true) + numCell(Number(po.total_usd.toFixed(2)), true)));
  rows.push(row(""));
  rows.push(row(strCell(`SHIPMENT: ${po.shipment}`)));
  rows.push(row(strCell(`REMARKS: ${po.remarks}`)));

  const xml =
    `<?xml version="1.0"?>` +
    `<?mso-application progid="Excel.Sheet"?>` +
    `<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">` +
    `<Styles>` +
    `<Style ss:ID="b"><Font ss:Bold="1"/></Style>` +
    `<Style ss:ID="wrap"><Alignment ss:Vertical="Top" ss:WrapText="1"/></Style>` +
    `</Styles>` +
    `<Worksheet ss:Name="PurchaseOrder"><Table>` +
    `<Column ss:Width="320"/><Column ss:Width="80"/><Column ss:Width="90"/><Column ss:Width="100"/>` +
    rows.join("") +
    `</Table></Worksheet></Workbook>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/vnd.ms-excel; charset=utf-8",
      "Content-Disposition": `attachment; filename="PO_${po.order_no}.xls"`,
    },
  });
}
