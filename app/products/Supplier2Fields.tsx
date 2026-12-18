"use client";

import { useState } from "react";
import type { SupplierOption } from "./ProductForm";

// 「発注先2・仕入先2・単価2」の行。
// 仕入先2が「なし」のときは、発注先2も「なし」になり、単価2は「－」（入力不可）になる。
export function Supplier2Fields({
  suppliers,
  defaultSupplierId,
  defaultRoute,
  defaultSellerItemNo2,
  defaultPrice,
}: {
  suppliers: SupplierOption[];
  defaultSupplierId?: number | null;
  defaultRoute?: string;
  defaultSellerItemNo2?: string;
  defaultPrice?: number;
}) {
  const [supplierId, setSupplierId] = useState<string>(
    defaultSupplierId != null ? String(defaultSupplierId) : ""
  );
  const [route, setRoute] = useState<string>(
    defaultSupplierId != null ? defaultRoute || "直接工場" : "なし"
  );
  const none = supplierId === "";

  function onSupplierChange(v: string) {
    setSupplierId(v);
    if (v === "") setRoute("なし");
    else if (route === "なし") setRoute("直接工場");
  }

  const selectClass =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none";

  return (
    <div className="grid gap-4" style={{ gridTemplateColumns: "140px 1fr 150px 120px" }}>
      {/* 発注先2 */}
      <label className="block">
        <span className="block text-sm font-medium text-slate-700 mb-1">発注先2</span>
        <select
          name="order_route2"
          value={route}
          onChange={(e) => setRoute(e.target.value)}
          className={selectClass}
        >
          <option value="なし">なし</option>
          <option value="直接工場">直接工場</option>
          <option value="李さん経由">李さん経由</option>
        </select>
      </label>

      {/* 仕入先2 */}
      <label className="block">
        <span className="block text-sm font-medium text-slate-700 mb-1">
          仕入先2<span className="text-xs text-slate-400 ml-2">（別の工場でも発注する場合）</span>
        </span>
        <select
          name="supplier_id2"
          value={supplierId}
          onChange={(e) => onSupplierChange(e.target.value)}
          className={selectClass}
        >
          <option value="">（なし）</option>
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.company_name}
            </option>
          ))}
        </select>
      </label>

      {/* 工場品番2（仕入先2が「なし」なら「－」） */}
      <label className="block">
        <span className="block text-sm font-medium text-slate-700 mb-1">仕入先2 品番</span>
        {none ? (
          <>
            <input
              disabled
              value="－"
              className="w-full rounded border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-center text-slate-400"
            />
            <input type="hidden" name="seller_item_no2" value="" />
          </>
        ) : (
          <input
            name="seller_item_no2"
            defaultValue={defaultSellerItemNo2}
            placeholder="AN0787N"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        )}
      </label>

      {/* 単価2（仕入先2が「なし」なら「－」） */}
      <label className="block">
        <span className="block text-sm font-medium text-slate-700 mb-1">単価2（USD）</span>
        {none ? (
          <>
            <input
              disabled
              value="－"
              className="w-full rounded border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-center text-slate-400"
            />
            <input type="hidden" name="unit_price_usd2" value="0" />
          </>
        ) : (
          <input
            name="unit_price_usd2"
            type="number"
            step="0.001"
            defaultValue={defaultPrice}
            placeholder="3.30"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        )}
      </label>
    </div>
  );
}
