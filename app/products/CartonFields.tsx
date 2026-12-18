"use client";

import { useState } from "react";

// カートン(外箱)のサイズと重量。
// 縦×横×高さ(cm)を入力すると、体積(CBM = m³)を自動計算して表示する。
export function CartonFields({
  defaultLength,
  defaultWidth,
  defaultHeight,
  defaultWeight,
}: {
  defaultLength?: number;
  defaultWidth?: number;
  defaultHeight?: number;
  defaultWeight?: number;
}) {
  const v = (n?: number) => (n ? String(n) : "");
  const [length, setLength] = useState<string>(v(defaultLength));
  const [width, setWidth] = useState<string>(v(defaultWidth));
  const [height, setHeight] = useState<string>(v(defaultHeight));
  const [weight, setWeight] = useState<string>(v(defaultWeight));

  const l = Number(length) || 0;
  const w = Number(width) || 0;
  const h = Number(height) || 0;
  // 体積 CBM(m³) = L×W×H(cm) ÷ 1,000,000
  const cbm = l > 0 && w > 0 && h > 0 ? (l * w * h) / 1_000_000 : 0;

  const numClass =
    "rounded-lg border border-slate-300 px-2 py-2 text-sm text-center focus:border-indigo-500 focus:outline-none";

  return (
    <div className="flex items-start flex-wrap" style={{ gap: 40 }}>
      {/* カートンサイズ */}
      <div>
        <span className="block text-sm font-medium text-slate-700 mb-1">カートンサイズ（cm）</span>
        <div className="flex items-center gap-1 text-sm text-slate-500">
          <input type="number" min="0" step="0.1" name="carton_length" value={length} onChange={(e) => setLength(e.target.value)} placeholder="縦" style={{ width: 60 }} className={numClass} />
          <span>×</span>
          <input type="number" min="0" step="0.1" name="carton_width" value={width} onChange={(e) => setWidth(e.target.value)} placeholder="横" style={{ width: 60 }} className={numClass} />
          <span>×</span>
          <input type="number" min="0" step="0.1" name="carton_height" value={height} onChange={(e) => setHeight(e.target.value)} placeholder="高" style={{ width: 60 }} className={numClass} />
        </div>
        <p className="text-xs text-slate-500 mt-1">
          体積：
          <span className="font-semibold text-slate-800">
            {cbm > 0 ? cbm.toFixed(4) : "—"}
          </span>{" "}
          m³（CBM）
        </p>
      </div>

      {/* カートン重量 */}
      <div>
        <span className="block text-sm font-medium text-slate-700 mb-1">カートン重量（kg）</span>
        <input
          type="number"
          min="0"
          step="0.1"
          name="carton_weight"
          value={weight}
          onChange={(e) => setWeight(e.target.value)}
          placeholder="12.5"
          style={{ width: 96 }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>
    </div>
  );
}
