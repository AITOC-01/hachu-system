import { notFound } from "next/navigation";
import { getDB } from "@/lib/db";
import { PageHeader, LinkButton } from "@/components/ui";
import { EditOrderForm, type EditItem } from "./EditOrderForm";

export const dynamic = "force-dynamic";

export default async function EditOrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const orderId = Number(id);
  const db = await getDB();

  const order = (await db
    .prepare(
      `SELECT o.id, o.order_no, o.order_date, o.shipment, o.remarks, s.company_name AS supplier_name
         FROM orders o JOIN suppliers s ON s.id = o.supplier_id WHERE o.id = ?`
    )
    .bind(orderId)
    .first()) as Record<string, unknown> | null;
  if (!order) notFound();

  const itemsRes = await db
    .prepare(
      `SELECT oi.product_id, oi.seller_item_no, oi.name, oi.quantity, oi.unit_price_usd,
              COALESCE(p.jp_item_no, '') AS jp_item_no
         FROM order_items oi
         LEFT JOIN products p ON p.id = oi.product_id
        WHERE oi.order_id = ?
        ORDER BY oi.line_no, oi.id`
    )
    .bind(orderId)
    .all();
  const items = (itemsRes.results ?? []).map((r) => {
    const x = r as Record<string, unknown>;
    return {
      product_id: x.product_id == null ? null : Number(x.product_id),
      seller_item_no: String(x.seller_item_no ?? ""),
      jp_item_no: String(x.jp_item_no ?? ""),
      name: String(x.name ?? ""),
      quantity: Number(x.quantity ?? 0),
      unit_price_usd: Number(x.unit_price_usd ?? 0),
    } as EditItem;
  });

  return (
    <div>
      <PageHeader
        title={`発注の編集 ${String(order.order_no)}`}
        action={<LinkButton href={`/orders/${orderId}`} variant="secondary">発注へ戻る</LinkButton>}
      />
      <EditOrderForm
        orderId={orderId}
        orderNo={String(order.order_no)}
        orderDate={String(order.order_date)}
        supplierName={String(order.supplier_name ?? "")}
        shipment={String(order.shipment ?? "")}
        remarks={String(order.remarks ?? "")}
        items={items}
      />
    </div>
  );
}
