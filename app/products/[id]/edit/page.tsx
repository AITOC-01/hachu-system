import { notFound } from "next/navigation";
import { getDB } from "@/lib/db";
import { PageHeader, Card } from "@/components/ui";
import { ProductForm, type ProductData, type SupplierOption, type PriceHistoryRow } from "../../ProductForm";
import { updateProduct } from "../../actions";
import { DeleteProductButton } from "../../DeleteProductButton";

export const dynamic = "force-dynamic";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const productId = Number(id);
  const db = await getDB();

  const product = (await db
    .prepare(`SELECT * FROM products WHERE id = ?`)
    .bind(productId)
    .first()) as ProductData | null;
  if (!product) notFound();

  const res = await db
    .prepare(`SELECT id, company_name FROM suppliers WHERE is_active = 1 ORDER BY company_name`)
    .all();
  const suppliers = (res.results ?? []) as unknown as SupplierOption[];

  // 単価履歴：この商品の過去の発注明細を、発注日の新しい順で取得（参考＋初期値用）。
  const histRes = await db
    .prepare(
      `SELECT o.order_date, o.order_no, o.supplier_id, s.company_name AS supplier,
              oi.quantity, oi.unit_price_usd
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         LEFT JOIN suppliers s ON s.id = o.supplier_id
        WHERE oi.product_id = ?
        ORDER BY o.order_date DESC, o.id DESC`
    )
    .bind(productId)
    .all();
  const priceHistory = (histRes.results ?? []) as unknown as PriceHistoryRow[];

  const action = updateProduct.bind(null, productId);
  const inUse = priceHistory.length > 0;
  const productName = (product as { name?: string }).name ?? "";

  return (
    <div>
      <PageHeader title="商品を編集" />
      <div className="space-y-6">
        <Card>
          <ProductForm action={action} data={product} suppliers={suppliers} priceHistory={priceHistory} submitLabel="更新する" />
        </Card>

        <Card>
          <h2 className="text-base font-bold text-red-700 mb-2">この商品を削除</h2>
          {inUse ? (
            <p className="text-sm text-slate-500">
              この商品は発注で使われているため、削除できません。
              使わなくなった場合は、商品一覧の「<span className="font-medium">非表示</span>」にチェックを入れて隠してください。
            </p>
          ) : (
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm text-slate-500">
                削除すると元に戻せません。どの発注でも使われていないため、削除できます。
              </p>
              <DeleteProductButton id={productId} name={productName} />
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
