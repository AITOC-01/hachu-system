"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createOrder } from "../actions";
import { APPROVAL_ENABLED } from "@/lib/config";

// 入力中の内容を一時保存する場所（このパソコンのブラウザ内。登録するまでDBには入れない）
const DRAFT_KEY = "hachu:new-order-draft:v1";

export type SupplierOption = { id: number; company_name: string; order_route?: string };
export type ProductOption = {
  id: number;
  name: string;
  seller_item_no: string;
  jp_item_no: string;
  unit_price_usd: number;
  unit_price_usd2: number;
  supplier_id: number | null;
  supplier_id2: number | null;
  pack_inner: number;
  pack_carton: number;
};

type Row = {
  key: string;
  product_id: number | null;
  name: string;
  seller_item_no: string;
  jp_item_no: string;
  unit_price_usd: number;
  quantity: number;
  // 1カートンの入数（pcs/carton＝入数×箱数）。0なら整箱の切り上げをしない。
  carton_qty: number;
  // 発注先（工場）に合わせて単価を切り替えるための控え
  price1: number;
  price2: number;
  p_supplier_id: number | null;
  p_supplier_id2: number | null;
};

// 数量を「整箱（1カートン）単位」に切り上げる。
// 例: 1カートン60pcsで2000個を入力 → 34カートン＝2040個。
function roundUpToCarton(q: number, cartonQty: number): number {
  if (!cartonQty || cartonQty <= 0 || q <= 0) return q;
  return Math.ceil(q / cartonQty) * cartonQty;
}

// 選んだ仕入先（工場）に対応する単価を返す。仕入先2の工場なら単価2、それ以外は単価1。
function priceForSupplier(supplierId: number | "", r: Pick<Row, "price1" | "price2" | "p_supplier_id2">): number {
  if (supplierId !== "" && r.p_supplier_id2 && Number(supplierId) === r.p_supplier_id2) return r.price2;
  return r.price1;
}

function usd(n: number) {
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// 数字を含む「本当の品番」かどうか（「部材」「化粧箱」などの文字だけの区分は品番ではない）
function hasItemNo(s: string): boolean {
  return /[0-9０-９]/.test(s || "");
}

/**
 * 下拉メニュー表示用に、品名の前後にある数字・工場品番を取り除いて
 * 日本語の品名だけにする。（元データ・注文書には影響しない）
 */
function cleanName(name: string): string {
  let s = name;
  // 先頭の工場品番（数字を含む英数字トークン。半角/全角対応）を除去。
  //   例: "ＡＮ0787N ..."→..., "0811 ..."→...   ただし "AC"/"Micro"/"Type" など数字なしの語は残す
  s = s.replace(
    /^[\s　]*([0-9０-９A-Za-zＡ-Ｚａ-ｚ][0-9０-９A-Za-zＡ-Ｚａ-ｚ.\-－]*)[\s　]+/,
    (m, tok) => (/[0-9０-９]/.test(tok) ? "" : m)
  );
  // 入数（例: 600入, 36入。半角/全角）を除去
  s = s.replace(/[\s　]*[0-9０-９]+[\s　]*入/g, "");
  // 番号だけの (…)（…) を位置に関係なく除去。例: "（6137）","(178-16)"
  //   ※ 中に文字が入るもの（（コード付）,（3種）など）は残す
  s = s.replace(/[\s　]*[（(][0-9０-９\-ー－\s]+[)）]/g, "");
  // 末尾に残る単独の番号を除去
  s = s.replace(/[\s　]+[0-9０-９][0-9０-９\-ー－]*$/, "");
  s = s.replace(/[\s　]+/g, " ").trim();
  return s || name;
}

export function OrderForm({
  suppliers,
  products,
  routeById,
  defaultDate,
}: {
  suppliers: SupplierOption[];
  products: ProductOption[];
  routeById: Record<string, string>;
  defaultDate: string;
}) {
  const [supplierId, setSupplierId] = useState<number | "">("");
  const [orderDestination, setOrderDestination] = useState("直接工場");
  const [orderDate, setOrderDate] = useState(defaultDate);
  const [shipment, setShipment] = useState("as soon as possible");
  const [remarks, setRemarks] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  // 包装データ：変更あり/なし＋（ありのとき）化粧箱・カートン・取説・その他＋内容メモ
  const [pkgChanged, setPkgChanged] = useState(false); // false=変更なし / true=変更あり
  const [dcColor, setDcColor] = useState(false);
  const [dcCarton, setDcCarton] = useState(false);
  const [dcManual, setDcManual] = useState(false);
  const [dcOther, setDcOther] = useState(false);
  const [dataChange, setDataChange] = useState("");
  // 下書き（localStorage）を読み込み終えたか。読み込み前に保存すると空で上書きしてしまうため。
  const [loaded, setLoaded] = useState(false);

  // 仕入先（工場）を変更したときの連動処理。ユーザーが選んだときだけ呼ぶ
  // （下書き復元では呼ばない＝手直しした単価や発注先が消えないようにするため）。
  //  ・発注先（直接工場/李さん経由）をその仕入先の既定に
  //  ・各明細の単価をその仕入先に対応する単価へ入れ替え
  function changeSupplier(sid: number | "") {
    setSupplierId(sid);
    if (sid !== "") setOrderDestination(routeById[String(sid)] || "直接工場");
    setRows((prev) => prev.map((r) => ({ ...r, unit_price_usd: priceForSupplier(sid, r) })));
  }

  // 入力中の内容を、このパソコンのブラウザに一時保存（下書き）する。
  // 画面を切り替えても消えないようにするため。登録するまではDBには保存しない。
  // ※ページを開いたときに前回の下書きがあれば復元する。
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const d = JSON.parse(raw) as Record<string, unknown>;
        if (d.supplierId === "" || typeof d.supplierId === "number") setSupplierId(d.supplierId as number | "");
        if (typeof d.orderDestination === "string") setOrderDestination(d.orderDestination);
        if (typeof d.orderDate === "string" && d.orderDate) setOrderDate(d.orderDate);
        if (typeof d.shipment === "string") setShipment(d.shipment);
        if (typeof d.remarks === "string") setRemarks(d.remarks);
        if (Array.isArray(d.rows)) setRows(d.rows as Row[]);
        if (typeof d.pkgChanged === "boolean") setPkgChanged(d.pkgChanged);
        if (typeof d.dcColor === "boolean") setDcColor(d.dcColor);
        if (typeof d.dcCarton === "boolean") setDcCarton(d.dcCarton);
        if (typeof d.dcManual === "boolean") setDcManual(d.dcManual);
        if (typeof d.dcOther === "boolean") setDcOther(d.dcOther);
        if (typeof d.dataChange === "string") setDataChange(d.dataChange);
      }
    } catch {}
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 入力が変わるたびに下書きを保存する。
  useEffect(() => {
    if (!loaded) return;
    const draft = {
      supplierId, orderDestination, orderDate, shipment, remarks, rows,
      pkgChanged, dcColor, dcCarton, dcManual, dcOther, dataChange,
    };
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch {}
  }, [loaded, supplierId, orderDestination, orderDate, shipment, remarks, rows,
      pkgChanged, dcColor, dcCarton, dcManual, dcOther, dataChange]);

  // 下書きを消して、フォームを最初の状態に戻す。
  function clearDraft() {
    try { localStorage.removeItem(DRAFT_KEY); } catch {}
    setSupplierId("");
    setOrderDestination("直接工場");
    setOrderDate(defaultDate);
    setShipment("as soon as possible");
    setRemarks("");
    setRows([]);
    setPkgChanged(false);
    setDcColor(false);
    setDcCarton(false);
    setDcManual(false);
    setDcOther(false);
    setDataChange("");
  }

  // 「変更なし」を選んだら、入力済みのチェック・メモをすべてクリアする。
  function setPkgChange(v: boolean) {
    setPkgChanged(v);
    if (!v) {
      setDcColor(false);
      setDcCarton(false);
      setDcManual(false);
      setDcOther(false);
      setDataChange("");
    }
  }

  // 実際に発注する数量（整箱に切り上げた値）。入力欄を離れる前に「登録」した場合でも、
  // 合計・金額・保存データは必ず整箱単位になるようにする。
  const effQty = (r: Row) => roundUpToCarton(r.quantity, r.carton_qty);
  const total = rows.reduce((s, r) => s + effQty(r) * r.unit_price_usd, 0);

  // 品番で選ぶ用・品名で選ぶ用に並び替えたリスト（Excel由来の商品マスタ）
  // 数字の品番がない商品（部材・化粧箱など）は「品番で選ぶ」には出さない（「品名で選ぶ」から選ぶ）
  const byNo = useMemo(
    () =>
      products
        .filter((p) => hasItemNo(p.jp_item_no))
        // 品番の大きい順（大→小）。商品一覧と同じ並び。
        .sort((a, b) => b.jp_item_no.localeCompare(a.jp_item_no, "ja", { numeric: true })),
    [products]
  );
  // 「品名で選ぶ」は、品番が無い商品（部材・化粧箱など）だけを出す。
  // 品番がある商品は「品番で選ぶ」から選べるので、こちらには出さない。
  const byName = useMemo(
    () =>
      products
        .filter((p) => !hasItemNo(p.jp_item_no))
        .sort((a, b) => cleanName(a.name).localeCompare(cleanName(b.name), "ja")),
    [products]
  );

  function addProduct(idStr: string) {
    if (!idStr) return;
    const p = products.find((x) => x.id === Number(idStr));
    if (!p) return;
    // 仕入先が未選択なら、追加商品の仕入先1を自動セット（その場合は単価1）。
    const effSupplier: number | "" = supplierId === "" ? (p.supplier_id ?? "") : supplierId;
    const rowBase = {
      price1: p.unit_price_usd,
      price2: p.unit_price_usd2,
      p_supplier_id: p.supplier_id,
      p_supplier_id2: p.supplier_id2,
    };
    setRows((prev) => [
      ...prev,
      {
        key: `${p.id}-${Date.now()}`,
        product_id: p.id,
        name: p.name,
        seller_item_no: p.seller_item_no,
        jp_item_no: p.jp_item_no,
        unit_price_usd: priceForSupplier(effSupplier, rowBase),
        quantity: 0,
        carton_qty: (p.pack_inner || 0) * (p.pack_carton || 0),
        ...rowBase,
      },
    ]);
    // 仕入先が未選択なら、追加した商品の仕入先を自動セット（発注先・単価も連動）
    if (supplierId === "" && p.supplier_id) changeSupplier(p.supplier_id);
  }

  function updateRow(key: string, patch: Partial<Row>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function removeRow(key: string) {
    setRows((prev) => prev.filter((r) => r.key !== key));
  }

  // 単価が「仕入先2の単価」かどうか（登録時に商品マスタのどちらの単価列へ戻すかの判定に使う）
  const isSupplier2 = (r: Row) =>
    supplierId !== "" && !!r.p_supplier_id2 && Number(supplierId) === r.p_supplier_id2;

  const itemsJson = JSON.stringify(
    rows.map((r) => ({
      product_id: r.product_id,
      seller_item_no: r.seller_item_no,
      jp_item_no: r.jp_item_no,
      name: r.name,
      quantity: effQty(r),
      unit_price_usd: r.unit_price_usd,
      price_is_supplier2: isSupplier2(r),
    }))
  );

  // 包装データで「変更あり」を選んだら、変更した項目を1つ以上チェックする必要がある。
  const pkgNeedsCheck = pkgChanged && !dcColor && !dcCarton && !dcManual && !dcOther;

  const canSubmit =
    supplierId !== "" && orderDate !== "" && rows.some((r) => effQty(r) > 0) && !pkgNeedsCheck;

  return (
    <form
      action={createOrder}
      onSubmit={() => {
        // 登録したら下書きは消す（DBに保存されるため）
        try { localStorage.removeItem(DRAFT_KEY); } catch {}
      }}
      className="space-y-6"
    >
      <input type="hidden" name="items" value={itemsJson} />
      <input type="hidden" name="supplier_id" value={supplierId} />
      <input type="hidden" name="order_destination" value={orderDestination} />
      <input type="hidden" name="order_date" value={orderDate} />
      <input type="hidden" name="shipment" value={shipment} />
      <input type="hidden" name="remarks" value={remarks} />
      <input type="hidden" name="dc_color" value={dcColor ? "1" : ""} />
      <input type="hidden" name="dc_carton" value={dcCarton ? "1" : ""} />
      <input type="hidden" name="dc_manual" value={dcManual ? "1" : ""} />
      <input type="hidden" name="dc_other" value={dcOther ? "1" : ""} />
      <input type="hidden" name="data_change" value={dataChange} />

      {/* ① 発注する商品（上に配置） */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-5">
        <div className="mb-3">
          <h2 className="text-base font-bold text-slate-700 mb-1">① 発注する商品</h2>
          <p className="text-xs text-slate-400 mb-3">
            「品番」または「品名」のどちらからでも選べます（Excelの商品一覧から）。選ぶと下の表に追加されます。
            <br />
            数量は、カートン入数が登録されている商品では<strong>整箱（1カートン単位）に自動で切り上げ</strong>ます（例：1カートン60入で2000を入力→2040）。
            <br />
            表の<strong>品番・品名・単価は直接編集できます</strong>。編集して登録すると、<strong>商品マスタにも反映</strong>されます（単価は選んだ仕入先の単価に反映）。
          </p>
          <div className="flex flex-wrap gap-3">
            <label className="flex items-center gap-2">
              <span className="text-sm text-slate-500 whitespace-nowrap">品番で選ぶ：</span>
              <select
                value=""
                onChange={(e) => addProduct(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm min-w-[240px]"
              >
                <option value="">日本の品番から選ぶ…</option>
                {byNo.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.jp_item_no}｜{cleanName(p.name)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2">
              <span className="text-sm text-slate-500 whitespace-nowrap">品名で選ぶ：</span>
              <select
                value=""
                onChange={(e) => addProduct(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm min-w-[260px]"
              >
                <option value="">品名から選ぶ…</option>
                {byName.map((p) => (
                  <option key={p.id} value={p.id}>
                    {cleanName(p.name)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="text-sm text-slate-400 py-8 text-center">
            上の「商品を追加」から、日本の品番・品名で商品を選んでください。
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-slate-500 text-left border-b border-slate-200">
              <tr>
                <th className="py-2 font-medium">日本の品番</th>
                <th className="py-2 font-medium">品名</th>
                <th className="py-2 font-medium text-right">単価(USD)</th>
                <th className="py-2 font-medium text-right w-28">数量</th>
                <th className="py-2 font-medium text-right">金額</th>
                <th className="py-2"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} className="border-b border-slate-100">
                  <td className="py-2 pr-2 align-top">
                    <input
                      type="text"
                      value={r.jp_item_no}
                      onChange={(e) => updateRow(r.key, { jp_item_no: e.target.value })}
                      className="w-24 rounded-lg border border-slate-300 px-2 py-1 text-sm"
                    />
                  </td>
                  <td className="py-2 pr-2 align-top">
                    <input
                      type="text"
                      value={r.name}
                      onChange={(e) => updateRow(r.key, { name: e.target.value })}
                      className="w-full min-w-[200px] rounded-lg border border-slate-300 px-2 py-1 text-sm"
                    />
                  </td>
                  <td className="py-2 pr-2 text-right align-top">
                    <input
                      type="number"
                      min={0}
                      step={0.01}
                      value={r.unit_price_usd || ""}
                      onChange={(e) => updateRow(r.key, { unit_price_usd: Number(e.target.value) || 0 })}
                      className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-right text-sm"
                    />
                  </td>
                  <td className="py-2 text-right align-top">
                    <input
                      type="number"
                      min={0}
                      value={r.quantity || ""}
                      onChange={(e) => updateRow(r.key, { quantity: Number(e.target.value) || 0 })}
                      onBlur={() =>
                        r.carton_qty > 0 &&
                        updateRow(r.key, { quantity: roundUpToCarton(r.quantity, r.carton_qty) })
                      }
                      className="w-24 rounded-lg border border-slate-300 px-2 py-1 text-right text-sm"
                    />
                    {r.carton_qty > 0 && r.quantity > 0 && (
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {Math.ceil(r.quantity / r.carton_qty)}カートン（{r.carton_qty}入）
                      </div>
                    )}
                  </td>
                  <td className="py-2 text-right font-medium text-slate-800 align-top">
                    {usd(effQty(r) * r.unit_price_usd)}
                  </td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      onClick={() => removeRow(r.key)}
                      className="text-slate-400 hover:text-red-600 text-sm"
                    >
                      削除
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={4} className="py-3 text-right font-bold text-slate-700">合計</td>
                <td className="py-3 text-right font-bold text-slate-900">{usd(total)}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>

      {/* ② 発注情報（下に配置） */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-5">
        <h2 className="text-base font-bold text-slate-700 mb-3">② 発注情報</h2>
        <div className="grid md:grid-cols-2 gap-4">
          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1">
              仕入先 <span className="text-red-500">*</span>
              <span className="text-xs text-slate-400 ml-2">（商品を追加すると自動で入ります）</span>
            </span>
            <select
              value={supplierId}
              onChange={(e) => changeSupplier(e.target.value ? Number(e.target.value) : "")}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">（選択してください）</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.company_name}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1">
              発注先
              <span className="text-xs text-slate-400 ml-2">（仕入先に合わせて自動。変更できます）</span>
            </span>
            <select
              value={orderDestination}
              onChange={(e) => setOrderDestination(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="直接工場">直接工場</option>
              <option value="李さん経由">李さん経由</option>
            </select>
          </label>

          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1">
              発注日 <span className="text-red-500">*</span>
            </span>
            <input
              type="date"
              value={orderDate}
              onChange={(e) => setOrderDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>

          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1">SHIPMENT（出荷条件）</span>
            <input
              value={shipment}
              onChange={(e) => setShipment(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>

          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1">REMARKS（備考）</span>
            <input
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
        </div>
      </div>

      {/* ③ 包装データ */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-5">
        <h2 className="text-base font-bold text-slate-700 mb-3">③ 包装データ</h2>

        {/* 変更なし / 変更あり の選択 */}
        <div className="flex items-center gap-6 mb-3">
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="pkg_changed"
              checked={!pkgChanged}
              onChange={() => setPkgChange(false)}
              className="h-4 w-4 border-slate-300"
            />
            <span className="text-sm text-slate-700">変更なし</span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="pkg_changed"
              checked={pkgChanged}
              onChange={() => setPkgChange(true)}
              className="h-4 w-4 border-slate-300"
            />
            <span className="text-sm text-slate-700">変更あり</span>
          </label>
        </div>

        {/* 「変更あり」のときだけ、変更したものにチェック＋内容メモ */}
        {pkgChanged && (
          <div className="grid md:grid-cols-2 gap-x-6 gap-y-3 border-t border-slate-100 pt-3">
            <label className="flex items-center gap-2 py-1">
              <input
                type="checkbox"
                checked={dcColor}
                onChange={(e) => setDcColor(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              <span className="text-sm text-slate-700">化粧箱変更</span>
            </label>
            <label className="flex items-center gap-2 py-1">
              <input
                type="checkbox"
                checked={dcCarton}
                onChange={(e) => setDcCarton(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              <span className="text-sm text-slate-700">カートン変更</span>
            </label>
            <label className="flex items-center gap-2 py-1">
              <input
                type="checkbox"
                checked={dcManual}
                onChange={(e) => setDcManual(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              <span className="text-sm text-slate-700">取説変更</span>
            </label>
            <label className="flex items-center gap-2 py-1">
              <input
                type="checkbox"
                checked={dcOther}
                onChange={(e) => setDcOther(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              <span className="text-sm text-slate-700">その他</span>
            </label>
            <label className="block md:col-span-2">
              <span className="block text-sm font-medium text-slate-700 mb-1">内容メモ（任意）</span>
              <input
                value={dataChange}
                onChange={(e) => setDataChange(e.target.value)}
                placeholder="具体的な変更点（特に「その他」の内容）"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
          </div>
        )}

        {/* 「変更あり」なのに何もチェックしていないときの注意書き（登録ボタンも押せない） */}
        {pkgNeedsCheck && (
          <p className="text-sm text-red-600 mt-3">
            「変更あり」のときは、変更した項目（化粧箱変更・カートン変更・取説変更・その他）を1つ以上チェックしてください。
          </p>
        )}
      </div>

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={!canSubmit}
          className="inline-flex items-center px-5 py-2.5 rounded text-sm font-medium text-white bg-gradient-to-b from-slate-700 to-slate-900 shadow-sm hover:from-slate-600 hover:to-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {APPROVAL_ENABLED ? "この内容で申請する" : "この内容で発注を登録する"}
        </button>
        <Link
          href="/orders"
          className="inline-flex items-center px-4 py-2 rounded-lg text-sm font-medium bg-white text-slate-700 border border-slate-300 hover:bg-slate-50"
        >
          キャンセル
        </Link>
        <button
          type="button"
          onClick={() => {
            if (confirm("入力中の内容をすべて消して、最初の状態に戻しますか？")) clearDraft();
          }}
          className="ml-auto inline-flex items-center px-4 py-2 rounded-lg text-sm font-medium text-slate-500 hover:text-red-600"
        >
          入力をクリア
        </button>
      </div>
      <p className="text-xs text-slate-400">
        入力中の内容は、このパソコンに自動で一時保存されます（画面を切り替えても消えません）。
        <strong>「{APPROVAL_ENABLED ? "この内容で申請する" : "この内容で発注を登録する"}」を押すまでは保存（登録）されません。</strong>
      </p>
      {APPROVAL_ENABLED && (
        <p className="text-xs text-slate-400">
          申請すると「申請中」で保存されます。承認者が「承認」すると確定です。
        </p>
      )}
    </form>
  );
}
