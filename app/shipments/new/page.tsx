import { getDB } from "@/lib/db";
import { PageHeader, Card, SubmitButton, LinkButton } from "@/components/ui";
import { ShipmentFields } from "@/components/ShipmentFields";
import { loadShipmentOptions } from "@/lib/options";
import { createShipment } from "../actions";

export const dynamic = "force-dynamic";

type OrderRow = {
  id: number;
  order_no: string;
  order_date: string;
  total_usd: number;
  order_destination: string;
  factory: string;
  region: string;
  items: string | null;
};

const usd = (n: number) => "$" + (n ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default async function NewShipmentPage() {
  const db = await getDB();
  const options = await loadShipmentOptions();
  const res = await db
    .prepare(
      `SELECT o.id, o.order_no, o.order_date, o.total_usd, o.order_destination,
              s.company_name AS factory, s.region,
              (SELECT GROUP_CONCAT(oi.name, ' / ') FROM order_items oi WHERE oi.order_id = o.id) AS items
         FROM orders o
         LEFT JOIN suppliers s ON s.id = o.supplier_id
        WHERE o.id NOT IN (SELECT order_id FROM shipment_orders)
          AND o.status <> 'rejected'
        ORDER BY s.region, s.company_name, o.order_date`
    )
    .all();
  const orders = (res.results ?? []) as unknown as OrderRow[];

  // 地域ごとにまとめる
  const byRegion: Record<string, OrderRow[]> = {};
  for (const o of orders) {
    const key = o.region || "（地域未設定）";
    (byRegion[key] ??= []).push(o);
  }
  const regions = Object.keys(byRegion);

  return (
    <div>
      <PageHeader title="出荷を作成" />
      <form action={createShipment} className="space-y-6">
        <Card>
          <h2 className="text-base font-bold text-slate-800 mb-3">船積み・通関の情報</h2>
          <ShipmentFields options={options} />
        </Card>

        <Card>
          <h2 className="text-base font-bold text-slate-800 mb-1">この出荷にまとめる発注を選ぶ</h2>
          <p className="text-sm text-slate-500 mb-3">
            同じ地域ごとに並べています。1本のコンテナ（またはLCL）に積む発注にチェックを入れてください。あとから追加・削除もできます。
          </p>
          {orders.length === 0 ? (
            <p className="text-sm text-slate-400">まだ出荷に紐づけられる発注がありません（すべて他の出荷に入っているか、発注が未登録です）。</p>
          ) : (
            <div className="space-y-5">
              {regions.map((region) => (
                <div key={region}>
                  <div className="text-sm font-semibold text-slate-700 mb-2 border-b border-slate-100 pb-1">
                    {region}
                  </div>
                  <div className="space-y-1.5">
                    {byRegion[region].map((o) => (
                      <label key={o.id} className="flex items-start gap-2 text-sm text-slate-700 hover:bg-slate-50 rounded-lg px-2 py-1.5 cursor-pointer">
                        <input type="checkbox" name="order_ids" value={o.id} className="mt-1" />
                        <span className="flex-1">
                          <span className="font-medium text-slate-800">{o.order_no}</span>
                          <span className="ml-2 text-slate-500">{o.order_date}</span>
                          <span className="ml-2">{o.factory}</span>
                          {o.order_destination === "李さん経由" && <span className="ml-2 text-xs text-amber-700">李さん経由</span>}
                          <span className="ml-2 text-slate-400">{usd(o.total_usd)}</span>
                          {o.items && <span className="block text-xs text-slate-500">{o.items}</span>}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="flex gap-3">
          <SubmitButton>出荷を作成する</SubmitButton>
          <LinkButton href="/shipments" variant="secondary">キャンセル</LinkButton>
        </div>
      </form>
    </div>
  );
}
