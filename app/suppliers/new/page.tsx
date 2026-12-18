import { PageHeader, Card } from "@/components/ui";
import { SupplierForm } from "../SupplierForm";
import { createSupplier } from "../actions";

export default function NewSupplierPage() {
  return (
    <div>
      <PageHeader title="仕入先を追加" />
      <Card>
        <SupplierForm action={createSupplier} submitLabel="登録する" />
      </Card>
    </div>
  );
}
