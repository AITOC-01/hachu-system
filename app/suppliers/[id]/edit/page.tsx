import { notFound } from "next/navigation";
import { getDB } from "@/lib/db";
import { PageHeader, Card } from "@/components/ui";
import { SupplierForm, type SupplierData } from "../../SupplierForm";
import { updateSupplier, updateFactoryProducts } from "../../actions";
import { DeleteSupplierButton } from "../../DeleteSupplierButton";
import { FactoryProductsTable } from "../../FactoryProductsTable";

export const dynamic = "force-dynamic";

export default async function EditSupplierPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supplierId = Number(id);
  const db = await getDB();
  const supplier = (await db
    .prepare(`SELECT * FROM suppliers WHERE id = ?`)
    .bind(supplierId)
    .first()) as SupplierData | null;

  if (!supplier) notFound();

  // この工場で作れる商品（日本の品番＋工場品番）。商品マスタ（products）から仕入先ひもづけで取得。
  const prodRes = await db
    .prepare(
      `SELECT p.id, p.jp_item_no, p.seller_item_no, p.name, p.is_active, p.first_order_ym,
              (SELECT COUNT(*) FROM order_items oi WHERE oi.product_id = p.id) AS order_item_count
         FROM products p WHERE p.supplier_id = ?
        ORDER BY (p.jp_item_no = '') , p.jp_item_no, p.name`
    )
    .bind(supplierId)
    .all();
  const products = (prodRes.results ?? []) as unknown as {
    id: number;
    jp_item_no: string;
    seller_item_no: string;
    name: string;
    is_active: number;
    first_order_ym: string;
    order_item_count: number;
  }[];

  // 発注や商品で使われているかを確認（使われている仕入先は削除できない）
  const usage = (await db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM orders WHERE supplier_id = ?1) AS order_count,
         (SELECT COUNT(*) FROM products WHERE supplier_id = ?1 OR supplier_id2 = ?1) AS product_count`
    )
    .bind(supplierId)
    .first()) as { order_count: number; product_count: number } | null;
  const orderCount = usage?.order_count ?? 0;
  const productCount = usage?.product_count ?? 0;
  const inUse = orderCount > 0 || productCount > 0;

  const action = updateSupplier.bind(null, supplierId);
  const productsAction = updateFactoryProducts.bind(null, supplierId);

  return (
    <div>
      <PageHeader title="仕入先を編集" />
      <div className="space-y-6">
      <Card>
        <SupplierForm action={action} data={supplier} submitLabel="更新する" />
      </Card>

      <Card>
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="text-base font-bold text-slate-700">この工場で作れる商品</h2>
          <span className="text-xs text-slate-400">全{products.length}件（商品マスタの「仕入先」でひもづく商品）</span>
        </div>
        <FactoryProductsTable action={productsAction} products={products} />
      </Card>

      <Card>
        <h2 className="text-base font-bold text-red-700 mb-2">この仕入先を削除</h2>
        {inUse ? (
          <p className="text-sm text-slate-500">
            この仕入先は発注{orderCount}件・商品{productCount}件で使われているため、削除できません。
            使わなくなった場合は、上の「取引中」のチェックを外して<span className="font-medium">停止</span>にしてください
            （一覧の選択肢から隠れます）。
          </p>
        ) : (
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-slate-500">
              削除すると元に戻せません。どの発注・商品でも使われていないため、削除できます。
            </p>
            <DeleteSupplierButton id={supplierId} name={supplier.company_name ?? ""} />
          </div>
        )}
      </Card>
      </div>
    </div>
  );
}
