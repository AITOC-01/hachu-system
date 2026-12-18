import { notFound } from "next/navigation";
import { getDB } from "@/lib/db";
import { PageHeader, Card, SubmitButton, LinkButton } from "@/components/ui";
import { updateLiShipment } from "../../actions";

export const dynamic = "force-dynamic";

type Row = {
  id: number;
  ship_date: string;
  invoice_total: number;
  rate_pct: number;
  note: string;
};

export default async function EditLiShipmentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const sid = Number(id);
  const db = await getDB();
  const row = (await db.prepare(`SELECT * FROM li_shipments WHERE id = ?`).bind(sid).first()) as Row | null;
  if (!row) notFound();

  const action = updateLiShipment.bind(null, sid);

  return (
    <div>
      <PageHeader title="出荷を編集（李さん費用）" />
      <Card>
        <form action={action} className="space-y-4 max-w-lg">
          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1">出荷日</span>
            <input type="date" name="ship_date" defaultValue={row.ship_date} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none" />
          </label>
          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1">INVOICE合計（USD）</span>
            <input type="number" step="0.01" name="invoice_total" defaultValue={row.invoice_total} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-right focus:border-indigo-500 focus:outline-none" />
          </label>
          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1">率（%）</span>
            <input type="number" step="0.1" name="rate_pct" defaultValue={row.rate_pct} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-right focus:border-indigo-500 focus:outline-none" />
          </label>
          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1">備考</span>
            <input type="text" name="note" defaultValue={row.note} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none" />
          </label>
          <div className="flex gap-3 pt-2">
            <SubmitButton>更新する</SubmitButton>
            <LinkButton href="/li-fees" variant="secondary">キャンセル</LinkButton>
          </div>
        </form>
      </Card>
    </div>
  );
}
