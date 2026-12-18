"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { updateOrder } from "../../actions";

export type EditItem = {
  product_id: number | null;
  seller_item_no: string;
  jp_item_no: string;
  name: string;
  quantity: number;
  unit_price_usd: number;
};

type Row = EditItem & { key: string };

function usd(n: number) {
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function EditOrderForm({
  orderId,
  orderNo,
  orderDate,
  supplierName,
  shipment: shipment0,
  remarks: remarks0,
  items,
}: {
  orderId: number;
  orderNo: string;
  orderDate: string;
  supplierName: string;
  shipment: string;
  remarks: string;
  items: EditItem[];
}) {
  const [rows, setRows] = useState<Row[]>(
    items.map((it, i) => ({ ...it, key: `r${i}` }))
  );
  const [shipment, setShipment] = useState(shipment0);
  const [remarks, setRemarks] = useState(remarks0);

  const setRow = (key: string, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const removeRow = (key: string) => setRows((rs) => rs.filter((r) => r.key !== key));
  const addRow = () =>
    setRows((rs) => [
      ...rs,
      { key: `r${Date.now()}`, product_id: null, seller_item_no: "", jp_item_no: "", name: "", quantity: 0, unit_price_usd: 0 },
    ]);

  const total = useMemo(
    () => rows.reduce((s, r) => s + (Number(r.quantity) || 0) * (Number(r.unit_price_usd) || 0), 0),
    [rows]
  );

  const itemsJson = JSON.stringify(
    rows
      .filter((r) => r.name && Number(r.quantity) > 0)
      .map((r) => ({
        product_id: r.product_id,
        seller_item_no: r.seller_item_no,
        jp_item_no: r.jp_item_no,
        name: r.name,
        quantity: Number(r.quantity) || 0,
        unit_price_usd: Number(r.unit_price_usd) || 0,
      }))
  );

  const canSave = rows.some((r) => r.name && Number(r.quantity) > 0);

  return (
    <form action={updateOrder.bind(null, orderId)} className="space-y-5">
      <input type="hidden" name="items" value={itemsJson} />

      {/* 変更できない情報（確認用） */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-5 grid sm:grid-cols-3 gap-4 text-sm">
        <div>
          <div className="text-slate-500 mb-1">発注NO</div>
          <div className="font-semibold text-slate-800">{orderNo}</div>
        </div>
        <div>
          <div className="text-slate-500 mb-1">発注日</div>
          <div className="font-semibold text-slate-800">{orderDate}</div>
        </div>
        <div>
          <div className="text-slate-500 mb-1">仕入先</div>
          <div className="font-semibold text-slate-800">{supplierName}</div>
        </div>
      </div>
      <p className="text-xs text-slate-500 -mt-2">
        ※ 発注NO・発注日・仕入先は変更できません（変える場合は新規発注を作ってください）。
      </p>

      {/* 商品明細 */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-5">
        <h2 className="text-sm font-bold text-slate-700 mb-3">商品</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-slate-500 text-left">
              <tr>
                <th className="py-1.5 pr-2 font-medium" style={{ minWidth: 110 }}>日本品番</th>
                <th className="py-1.5 pr-2 font-medium" style={{ minWidth: 220 }}>品名</th>
                <th className="py-1.5 px-2 font-medium text-right" style={{ minWidth: 100 }}>数量</th>
                <th className="py-1.5 px-2 font-medium text-right" style={{ minWidth: 110 }}>単価(USD)</th>
                <th className="py-1.5 px-2 font-medium text-right" style={{ minWidth: 120 }}>金額</th>
                <th className="py-1.5 pl-2 font-medium text-center" style={{ width: 44 }} />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const amt = (Number(r.quantity) || 0) * (Number(r.unit_price_usd) || 0);
                return (
                  <tr key={r.key} className="border-t border-slate-100">
                    <td className="py-1.5 pr-2">
                      <input
                        value={r.jp_item_no}
                        onChange={(e) => setRow(r.key, { jp_item_no: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                    </td>
                    <td className="py-1.5 pr-2">
                      <input
                        value={r.name}
                        onChange={(e) => setRow(r.key, { name: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                    </td>
                    <td className="py-1.5 px-2">
                      <input
                        type="number"
                        min={0}
                        value={r.quantity === 0 ? "" : r.quantity}
                        onChange={(e) => setRow(r.key, { quantity: Number(e.target.value) || 0 })}
                        className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm text-right focus:border-indigo-500 focus:outline-none"
                      />
                    </td>
                    <td className="py-1.5 px-2">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={r.unit_price_usd === 0 ? "" : r.unit_price_usd}
                        onChange={(e) => setRow(r.key, { unit_price_usd: Number(e.target.value) || 0 })}
                        className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm text-right focus:border-indigo-500 focus:outline-none"
                      />
                    </td>
                    <td className="py-1.5 px-2 text-right text-slate-700 whitespace-nowrap">{usd(amt)}</td>
                    <td className="py-1.5 pl-2 text-center">
                      <button
                        type="button"
                        onClick={() => removeRow(r.key)}
                        className="text-red-500 hover:text-red-700 text-lg leading-none"
                        title="この行を削除"
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-200">
                <td colSpan={4} className="py-2 pr-2 text-right font-medium text-slate-600">合計</td>
                <td className="py-2 px-2 text-right font-bold text-slate-900 whitespace-nowrap">{usd(total)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
        <button
          type="button"
          onClick={addRow}
          className="mt-3 inline-flex items-center px-3 py-1.5 rounded-lg text-sm font-medium bg-slate-50 text-slate-700 border border-slate-300 hover:bg-slate-100"
        >
          ＋ 行を追加
        </button>
      </div>

      {/* 発送条件・備考 */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-5 grid sm:grid-cols-2 gap-4">
        <label className="block">
          <span className="block text-sm font-medium text-slate-700 mb-1">SHIPMENT（発送条件）</span>
          <input
            name="shipment"
            value={shipment}
            onChange={(e) => setShipment(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="block text-sm font-medium text-slate-700 mb-1">REMARKS（備考）</span>
          <input
            name="remarks"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </label>
      </div>

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={!canSave}
          className="inline-flex items-center px-5 py-2.5 rounded-lg text-sm font-medium text-white bg-gradient-to-b from-slate-700 to-slate-900 shadow-sm transition-all hover:from-slate-600 hover:to-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          変更を保存する
        </button>
        <Link
          href={`/orders/${orderId}`}
          className="inline-flex items-center px-5 py-2.5 rounded-lg text-sm font-medium bg-white text-slate-700 border border-slate-300 hover:bg-slate-50"
        >
          キャンセル
        </Link>
      </div>
    </form>
  );
}
