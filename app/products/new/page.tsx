import { getDB } from "@/lib/db";
import { PageHeader, Card } from "@/components/ui";
import { ProductForm, type SupplierOption } from "../ProductForm";
import { createProduct } from "../actions";

export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  const db = await getDB();
  const res = await db
    .prepare(`SELECT id, company_name FROM suppliers WHERE is_active = 1 ORDER BY company_name`)
    .all();
  const suppliers = (res.results ?? []) as unknown as SupplierOption[];

  return (
    <div>
      <PageHeader title="商品を追加" />
      <Card>
        <ProductForm action={createProduct} suppliers={suppliers} submitLabel="登録する" />
      </Card>
    </div>
  );
}
