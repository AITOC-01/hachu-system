"use client";

import { useState } from "react";

// 梱包形態：「XX pcs/inner × XX ， XX pcs/carton」。
// 数字だけ入力すれば、カートン入数(pcs/carton = 1箱の入数 × 箱数)を自動で計算して表示する。
export function PackingFields({
  defaultInner,
  defaultCarton,
}: {
  defaultInner?: number;
  defaultCarton?: number;
}) {
  const [inner, setInner] = useState<string>(
    defaultInner ? String(defaultInner) : ""
  );
  const [carton, setCarton] = useState<string>(
    defaultCarton ? String(defaultCarton) : ""
  );

  const innerN = Number(inner) || 0;
  const cartonN = Number(carton) || 0;
  const total = innerN > 0 && cartonN > 0 ? innerN * cartonN : 0;

  const numClass =
    "rounded-lg border border-slate-300 px-2 py-2 text-sm text-center focus:border-indigo-500 focus:outline-none";

  return (
    <div style={{ maxWidth: 400 }}>
      <span className="block text-sm font-medium text-slate-700 mb-1">梱包形態</span>
      <div className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="number"
          min="0"
          name="pack_inner"
          value={inner}
          onChange={(e) => setInner(e.target.value)}
          placeholder="18"
          style={{ width: 60 }}
          className={numClass}
        />
        <span className="text-slate-500">pcs/inner</span>
        <span className="text-slate-400">×</span>
        <input
          type="number"
          min="0"
          name="pack_carton"
          value={carton}
          onChange={(e) => setCarton(e.target.value)}
          placeholder="2"
          style={{ width: 60 }}
          className={numClass}
        />
        <span className="text-slate-400">，</span>
        <span className="rounded bg-slate-100 px-3 py-2 font-semibold text-slate-800">
          {total > 0 ? total.toLocaleString("en-US") : "—"}
        </span>
        <span className="text-slate-500">pcs/carton</span>
      </div>
      <p className="text-xs text-slate-400 mt-1">
        数字だけ入力。pcs/carton＝入数×箱数を自動計算。
      </p>
    </div>
  );
}
