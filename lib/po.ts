import { getDB } from "@/lib/db";

export type PoData = {
  company: { name: string; homepage: string; address: string; phone: string; fax: string };
  order_no: string;
  date_str: string;
  status: string;
  trade_terms: string;
  seller: { contact_person: string; company_name: string; address: string; phone: string; fax: string };
  items: { description: string; quantity: number; unit_price_usd: number; amount_usd: number }[];
  total_usd: number;
  shipment: string;
  remarks: string;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** 2026-07-31 → "31st.Jul.2026"（AN0787 と同じ体裁） */
export function formatPoDate(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return ymd;
  const ord =
    d % 10 === 1 && d !== 11 ? "st" :
    d % 10 === 2 && d !== 12 ? "nd" :
    d % 10 === 3 && d !== 13 ? "rd" : "th";
  return `${d}${ord}.${MONTHS[m - 1]}.${y}`;
}

export async function getPoData(orderId: number): Promise<PoData | null> {
  const db = await getDB();
  const order = (await db
    .prepare(
      `SELECT o.order_no, o.order_date, o.status, o.shipment, o.remarks, o.total_usd,
              s.company_name, s.contact_person, s.address, s.phone, s.fax, s.trade_terms
         FROM orders o JOIN suppliers s ON s.id = o.supplier_id
        WHERE o.id = ?`
    )
    .bind(orderId)
    .first()) as
    | {
        order_no: string; order_date: string; status: string; shipment: string;
        remarks: string; total_usd: number; company_name: string; contact_person: string;
        address: string; phone: string; fax: string; trade_terms: string;
      }
    | null;
  if (!order) return null;

  const company = ((await db
    .prepare(`SELECT name, homepage, address, phone, fax FROM company WHERE id = 1`)
    .first()) as PoData["company"] | null) ?? { name: "", homepage: "", address: "", phone: "", fax: "" };

  // 明細は発注時の控え（数量・単価・金額・工場品番）を使い、英語品名や梱包などは商品マスタから補う。
  const itemsRes = await db
    .prepare(
      `SELECT oi.seller_item_no, oi.name, oi.quantity, oi.unit_price_usd, oi.amount_usd,
              p.factory_name, p.po_spec_en, p.jp_item_no, p.pack_inner, p.pack_carton
         FROM order_items oi
         LEFT JOIN products p ON p.id = oi.product_id
        WHERE oi.order_id = ?
        ORDER BY oi.line_no`
    )
    .bind(orderId)
    .all();
  const rows = (itemsRes.results ?? []) as unknown as {
    seller_item_no: string; name: string; quantity: number; unit_price_usd: number; amount_usd: number;
    factory_name: string | null; po_spec_en: string | null; jp_item_no: string | null;
    pack_inner: number | null; pack_carton: number | null;
  }[];

  return {
    company,
    order_no: order.order_no,
    date_str: formatPoDate(order.order_date),
    status: order.status,
    trade_terms: order.trade_terms ?? "",
    seller: {
      contact_person: order.contact_person,
      company_name: order.company_name,
      address: order.address,
      phone: order.phone,
      fax: order.fax,
    },
    items: rows.map((r) => ({
      description: buildDescription(r),
      quantity: r.quantity,
      unit_price_usd: r.unit_price_usd,
      amount_usd: r.amount_usd,
    })),
    total_usd: order.total_usd,
    shipment: order.shipment,
    remarks: order.remarks,
  };
}

/**
 * PO の商品説明（英語）を組み立てる。複数行（\n 区切り）。
 *  1行目: 工場品番 ＋ 英語品名（工場品名。無ければ日本品名で代用）
 *  続き : 英語の補足説明（po_spec_en、複数行可）
 *  続き : 梱包（例 10pcs/inner×3=30pcs/carton。入数が登録されている場合のみ）
 *  末尾 : *Japanese item number is 〇〇（日本品番がある場合のみ）
 */
function buildDescription(r: {
  seller_item_no: string; name: string;
  factory_name: string | null; po_spec_en: string | null; jp_item_no: string | null;
  pack_inner: number | null; pack_carton: number | null;
}): string {
  const lines: string[] = [];
  const enName = (r.factory_name || "").trim() || r.name;
  lines.push([r.seller_item_no, enName].filter(Boolean).join(" "));

  const spec = (r.po_spec_en || "").trim();
  if (spec) {
    for (const l of spec.split(/\r?\n/)) {
      if (l.trim() !== "") lines.push(l.trim());
    }
  }

  const inner = Number(r.pack_inner || 0);
  const carton = Number(r.pack_carton || 0);
  if (inner > 0 && carton > 0) {
    lines.push(`${inner}pcs/inner×${carton}=${inner * carton}pcs/carton`);
  }

  const jp = (r.jp_item_no || "").trim();
  if (jp) lines.push(`*Japanese item number is ${jp}`);

  return lines.join("\n");
}
