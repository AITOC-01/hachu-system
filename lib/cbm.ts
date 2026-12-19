// 体積（CBM, m³）の計算。カートン寸法(cm)と1カートンの入数から、発注の総体積を出す。
// 出荷（コンテナ）の費用を各発注へ按分するときに使う。

export type CbmItem = {
  quantity?: number | string;
  pack_inner?: number | string;
  pack_carton?: number | string;
  carton_length?: number | string; // cm
  carton_width?: number | string; // cm
  carton_height?: number | string; // cm
};

const n = (v: unknown) => {
  const x = Number(String(v ?? "").replace(/,/g, "").trim());
  return Number.isFinite(x) ? x : 0;
};

// カートン1個の体積(CBM) = 縦×横×高(cm) ÷ 1,000,000
export function cartonCbm(it: CbmItem): number {
  return (n(it.carton_length) * n(it.carton_width) * n(it.carton_height)) / 1_000_000;
}

// 1明細の体積 = カートン数 × カートン体積。カートン数 = 数量 ÷ (内箱入数 × 内箱数)
export function itemCbm(it: CbmItem): number {
  const q = n(it.quantity);
  const perCarton = n(it.pack_inner) * n(it.pack_carton);
  const cartons = perCarton > 0 ? Math.ceil(q / perCarton) : 0;
  return cartonCbm(it) * cartons;
}

// 複数明細の体積合計
export function sumCbm(items: CbmItem[]): number {
  return items.reduce((s, it) => s + itemCbm(it), 0);
}
