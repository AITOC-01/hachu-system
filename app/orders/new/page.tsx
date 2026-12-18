import { getDB } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { todayYmd } from "@/lib/format";
import { OrderForm, type SupplierOption, type ProductOption } from "./OrderForm";

export const dynamic = "force-dynamic";

export default async function NewOrderPage() {
  const db = await getDB();

  const supRes = await db
    .prepare(`SELECT id, company_name, order_route FROM suppliers WHERE is_active = 1 ORDER BY company_name`)
    .all();
  const suppliers = (supRes.results ?? []) as unknown as SupplierOption[];

  // 発注先（直接工場 / 李さん経由）の初期値を引くための「仕入先ID→発注先」対応表。
  // 取引を止めた（is_active=0）仕入先の商品でも正しく引けるよう、全仕入先を対象にする。
  const routeRes = await db.prepare(`SELECT id, order_route FROM suppliers`).all();
  const routeById: Record<string, string> = {};
  for (const r of (routeRes.results ?? []) as unknown as { id: number; order_route: string }[]) {
    routeById[String(r.id)] = r.order_route || "直接工場";
  }

  const prodRes = await db
    .prepare(
      `SELECT id, name, seller_item_no, jp_item_no, unit_price_usd, unit_price_usd2, supplier_id, supplier_id2, pack_inner, pack_carton
         FROM products WHERE is_active = 1 AND hide_in_order = 0 ORDER BY jp_item_no, name`
    )
    .all();
  const products = (prodRes.results ?? []) as unknown as ProductOption[];

  const noMaster = suppliers.length === 0 || products.length === 0;

  return (
    <div>
      <PageHeader title="新規発注" />
      {noMaster ? (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 text-sm rounded-lg p-5">
          発注するには、先に
          {suppliers.length === 0 && <a href="/suppliers/new" className="underline font-medium"> 仕入先 </a>}
          {suppliers.length === 0 && products.length === 0 && "と"}
          {products.length === 0 && <a href="/products/new" className="underline font-medium"> 商品 </a>}
          を登録してください。
        </div>
      ) : (
        <OrderForm suppliers={suppliers} products={products} routeById={routeById} defaultDate={todayYmd()} />
      )}
    </div>
  );
}
