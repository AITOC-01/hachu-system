import Link from "next/link";
import { notFound } from "next/navigation";
import { getDB } from "@/lib/db";
import { PageHeader, Card, SubmitButton, LinkButton } from "@/components/ui";
import { ShipmentFields, type ShipmentData } from "@/components/ShipmentFields";
import { loadShipmentOptions } from "@/lib/options";
import { itemCbm, type CbmItem } from "@/lib/cbm";
import { updateShipment, deleteShipment, saveShipmentDocs, addOrdersToShipment, removeOrderFromShipment } from "../actions";

export const dynamic = "force-dynamic";

type LinkedOrder = {
  id: number;
  order_no: string;
  order_date: string;
  total_usd: number;
  order_destination: string;
  factory: string;
  region: string;
  invoice_received: string;
  co_received: string;
  docs_note: string;
  items: string | null;
};

type FreeOrder = {
  id: number;
  order_no: string;
  order_date: string;
  total_usd: number;
  factory: string;
  region: string;
  items: string | null;
};

const usd = (n: number) => "$" + (n ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inputCls = "w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none";

export default async function ShipmentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sid = Number(id);
  const db = await getDB();
  const options = await loadShipmentOptions();

  const shipment = (await db.prepare(`SELECT * FROM shipments WHERE id = ?`).bind(sid).first()) as (ShipmentData & { id: number; shipment_no: string }) | null;
  if (!shipment) notFound();

  const linkedRes = await db
    .prepare(
      `SELECT o.id, o.order_no, o.order_date, o.total_usd, o.order_destination,
              s.company_name AS factory, s.region,
              so.invoice_received, so.co_received, so.docs_note,
              (SELECT GROUP_CONCAT(oi.name, ' / ') FROM order_items oi WHERE oi.order_id = o.id) AS items
         FROM shipment_orders so
         JOIN orders o ON o.id = so.order_id
         LEFT JOIN suppliers s ON s.id = o.supplier_id
        WHERE so.shipment_id = ?
        ORDER BY s.company_name, o.order_date`
    )
    .bind(sid)
    .all();
  const linked = (linkedRes.results ?? []) as unknown as LinkedOrder[];

  const freeRes = await db
    .prepare(
      `SELECT o.id, o.order_no, o.order_date, o.total_usd,
              s.company_name AS factory, s.region,
              (SELECT GROUP_CONCAT(oi.name, ' / ') FROM order_items oi WHERE oi.order_id = o.id) AS items
         FROM orders o
         LEFT JOIN suppliers s ON s.id = o.supplier_id
        WHERE o.id NOT IN (SELECT order_id FROM shipment_orders)
          AND o.status <> 'rejected'
        ORDER BY s.region, s.company_name, o.order_date`
    )
    .all();
  const free = (freeRes.results ?? []) as unknown as FreeOrder[];
  const freeByRegion: Record<string, FreeOrder[]> = {};
  for (const o of free) (freeByRegion[o.region || "（地域未設定）"] ??= []).push(o);

  const docsReceived = linked.filter((l) => l.invoice_received).length;
  const idsCsv = linked.map((l) => l.id).join(",");

  // ── 費用按分（体積CBM） ──
  const allocRes = await db
    .prepare(
      `SELECT oi.order_id, oi.quantity,
              COALESCE(p.pack_inner,0) AS pack_inner, COALESCE(p.pack_carton,0) AS pack_carton,
              COALESCE(p.carton_length,0) AS carton_length, COALESCE(p.carton_width,0) AS carton_width,
              COALESCE(p.carton_height,0) AS carton_height
         FROM shipment_orders so
         JOIN order_items oi ON oi.order_id = so.order_id
         LEFT JOIN products p ON p.id = oi.product_id
        WHERE so.shipment_id = ?`
    )
    .bind(sid)
    .all();
  const allocItems = (allocRes.results ?? []) as unknown as (CbmItem & { order_id: number })[];
  const cbmByOrder = new Map<number, number>();
  const qtyByOrder = new Map<number, number>();
  for (const it of allocItems) {
    cbmByOrder.set(it.order_id, (cbmByOrder.get(it.order_id) ?? 0) + itemCbm(it));
    qtyByOrder.set(it.order_id, (qtyByOrder.get(it.order_id) ?? 0) + Number(it.quantity || 0));
  }
  const totalCbm = [...cbmByOrder.values()].reduce((s, v) => s + v, 0);
  const totalValueUsd = linked.reduce((s, l) => s + (l.total_usd || 0), 0);
  const totalCost = (shipment.freight_cost || 0) + (shipment.customs_cost || 0) + (shipment.delivery_cost || 0);
  const useValue = totalCbm <= 0; // 体積が全く無ければ金額比で按分（フォールバック）
  const alloc = linked.map((l) => {
    const cbm = cbmByOrder.get(l.id) ?? 0;
    const qty = qtyByOrder.get(l.id) ?? 0;
    const share = useValue
      ? (totalValueUsd > 0 ? (l.total_usd || 0) / totalValueUsd : 1 / Math.max(linked.length, 1))
      : (totalCbm > 0 ? cbm / totalCbm : 0);
    const cost = totalCost * share;
    const perPiece = qty > 0 ? cost / qty : 0;
    return { l, cbm, qty, share, cost, perPiece };
  });
  const jpy = (n: number) => "¥" + Math.round(n).toLocaleString("en-US");

  const update = updateShipment.bind(null, sid);
  const del = deleteShipment.bind(null, sid);
  const saveDocs = saveShipmentDocs.bind(null, sid);
  const addOrders = addOrdersToShipment.bind(null, sid);

  const th = "px-3 py-2 text-left text-xs font-semibold text-slate-500";
  const td = "px-3 py-2 text-sm text-slate-700 border-t border-slate-100 align-top";

  return (
    <div>
      <PageHeader
        title={`出荷 ${shipment.shipment_no || `#${shipment.id}`}（${shipment.container_type}）`}
        action={<LinkButton href="/shipments" variant="secondary">一覧へ戻る</LinkButton>}
      />

      {/* 書類そろい状況 */}
      <div className="mb-5 text-sm">
        {linked.length === 0 ? (
          <span className="text-slate-400">発注が紐づいていません。下で追加してください。</span>
        ) : docsReceived === linked.length ? (
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-green-50 text-green-700 border border-green-200">
            書類すべて受領済み（{docsReceived}/{linked.length} 工場）→ 通関へ
          </span>
        ) : (
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-red-50 text-red-700 border border-red-200">
            書類 受領 {docsReceived}/{linked.length} 工場（未着あり）
          </span>
        )}
      </div>

      <div className="space-y-6">
        {/* 船積み・通関情報の編集 */}
        <Card>
          <h2 className="text-base font-bold text-slate-800 mb-3">船積み・通関の情報</h2>
          <form action={update} className="space-y-4">
            <ShipmentFields data={shipment} options={options} />
            <SubmitButton>保存する</SubmitButton>
          </form>
        </Card>

        {/* 紐づく発注＋工場ごとの書類受領 */}
        <Card>
          <h2 className="text-base font-bold text-slate-800 mb-1">この出荷の発注（工場ごとの書類受領）</h2>
          <p className="text-sm text-slate-500 mb-3">
            書類は工場ごとに届きます。届いた発注の「INVOICE・PL受領」「原産地証明」に日付を入れてください。空欄は未着です。
          </p>
          {linked.length === 0 ? (
            <p className="text-sm text-slate-400">まだ発注が紐づいていません。</p>
          ) : (
            <form action={saveDocs}>
              <input type="hidden" name="order_ids_csv" value={idsCsv} />
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className={th}>発注No / 工場</th>
                      <th className={th}>品名</th>
                      <th className={th}>金額</th>
                      <th className={th}>INVOICE・PL受領</th>
                      <th className={th}>原産地証明受領</th>
                      <th className={th}>書類メモ</th>
                      <th className={th}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {linked.map((l) => (
                      <tr key={l.id} className={l.invoice_received ? "" : "bg-red-50/40"}>
                        <td className={td}>
                          <Link href={`/orders/${l.id}`} className="font-semibold text-indigo-600 hover:underline">{l.order_no}</Link>
                          <div className="text-xs text-slate-500">{l.factory}</div>
                          {l.order_destination === "李さん経由" && <div className="text-xs text-amber-700">李さん経由</div>}
                        </td>
                        <td className={td}>
                          <div className="text-xs text-slate-600 max-w-xs">{l.items}</div>
                        </td>
                        <td className={td + " text-right tabular-nums"}>{usd(l.total_usd)}</td>
                        <td className={td}>
                          <input type="date" name={`inv_${l.id}`} defaultValue={l.invoice_received} className={inputCls} />
                        </td>
                        <td className={td}>
                          <input type="date" name={`co_${l.id}`} defaultValue={l.co_received} className={inputCls} />
                        </td>
                        <td className={td}>
                          <input type="text" name={`dnote_${l.id}`} defaultValue={l.docs_note} className={inputCls} placeholder="任意" />
                        </td>
                        <td className={td}>
                          <button
                            type="submit"
                            formAction={removeOrderFromShipment.bind(null, sid, l.id)}
                            className="text-xs text-red-600 hover:underline whitespace-nowrap"
                          >
                            外す
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-3">
                <SubmitButton>書類の受領を保存</SubmitButton>
              </div>
            </form>
          )}
        </Card>

        {/* 費用の按分（体積CBM） */}
        <Card>
          <h2 className="text-base font-bold text-slate-800 mb-1">費用の按分（体積CBM）</h2>
          <p className="text-sm text-slate-500 mb-3">
            この出荷の費用（船賃＋通関費＋配送費＝<strong>{jpy(totalCost)}</strong>）を、各発注の体積（CBM）の割合で割り振ります。1個あたりの金額は各発注の輸入原価に反映されます。
            {useValue && totalCost > 0 && (
              <span className="block text-xs text-amber-700 mt-1">※ 商品にカートン寸法が未登録のため、今は金額比で按分しています。商品マスタに寸法を入れると体積按分になります。</span>
            )}
          </p>
          {linked.length === 0 ? (
            <p className="text-sm text-slate-400">発注が紐づいていません。</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50">
                  <tr>
                    <th className={th}>発注No / 工場</th>
                    <th className={th + " text-right"}>体積 CBM</th>
                    <th className={th + " text-right"}>占有率</th>
                    <th className={th + " text-right"}>按分費用</th>
                    <th className={th + " text-right"}>1個あたり</th>
                  </tr>
                </thead>
                <tbody>
                  {alloc.map((a) => (
                    <tr key={a.l.id}>
                      <td className={td}>
                        <span className="font-semibold text-slate-800">{a.l.order_no}</span>
                        <div className="text-xs text-slate-500">{a.l.factory}</div>
                      </td>
                      <td className={td + " text-right tabular-nums"}>{a.cbm > 0 ? a.cbm.toFixed(3) : "―"}</td>
                      <td className={td + " text-right tabular-nums"}>{(a.share * 100).toFixed(1)}%</td>
                      <td className={td + " text-right tabular-nums"}>{totalCost > 0 ? jpy(a.cost) : "―"}</td>
                      <td className={td + " text-right tabular-nums font-semibold text-indigo-700"}>{totalCost > 0 && a.qty > 0 ? jpy(a.perPiece) : "―"}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50">
                    <td className={td + " font-semibold"}>合計</td>
                    <td className={td + " text-right tabular-nums font-semibold"}>{totalCbm > 0 ? totalCbm.toFixed(3) : "―"}</td>
                    <td className={td + " text-right tabular-nums"}>100%</td>
                    <td className={td + " text-right tabular-nums font-semibold"}>{totalCost > 0 ? jpy(totalCost) : "―"}</td>
                    <td className={td}></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </Card>

        {/* 発注を追加 */}
        <Card>
          <h2 className="text-base font-bold text-slate-800 mb-1">発注を追加する</h2>
          <p className="text-sm text-slate-500 mb-3">他の出荷に入っていない発注を、この出荷に追加できます（地域ごと）。</p>
          {free.length === 0 ? (
            <p className="text-sm text-slate-400">追加できる発注がありません。</p>
          ) : (
            <form action={addOrders} className="space-y-4">
              {Object.keys(freeByRegion).map((region) => (
                <div key={region}>
                  <div className="text-sm font-semibold text-slate-700 mb-1 border-b border-slate-100 pb-1">{region}</div>
                  <div className="space-y-1">
                    {freeByRegion[region].map((o) => (
                      <label key={o.id} className="flex items-start gap-2 text-sm text-slate-700 hover:bg-slate-50 rounded px-2 py-1 cursor-pointer">
                        <input type="checkbox" name="order_ids" value={o.id} className="mt-1" />
                        <span className="flex-1">
                          <span className="font-medium text-slate-800">{o.order_no}</span>
                          <span className="ml-2 text-slate-500">{o.order_date}</span>
                          <span className="ml-2">{o.factory}</span>
                          <span className="ml-2 text-slate-400">{usd(o.total_usd)}</span>
                          {o.items && <span className="block text-xs text-slate-500">{o.items}</span>}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
              <SubmitButton>選んだ発注を追加</SubmitButton>
            </form>
          )}
        </Card>

        {/* 削除 */}
        <Card>
          <h2 className="text-base font-bold text-red-700 mb-2">この出荷を削除</h2>
          <p className="text-sm text-slate-500 mb-3">出荷を削除しても、紐づいていた発注は消えません（出荷から外れるだけです）。</p>
          <form action={del}>
            <SubmitButton variant="danger">削除する</SubmitButton>
          </form>
        </Card>
      </div>
    </div>
  );
}
