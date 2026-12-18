"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type ProductRow = {
  id: number;
  jp_item_no: string;
  seller_item_no: string;
  name: string;
  is_active: number;
  first_order_ym: string;
  order_item_count: number;
};

type Row =
  | { kind: "existing"; p: ProductRow }
  | { kind: "new"; key: number; jp: string; seller: string; name: string; foym: string };

const inputCls =
  "w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none";

export function FactoryProductsTable({
  action,
  products,
}: {
  action: (formData: FormData) => void;
  products: ProductRow[];
}) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(products.map((p) => ({ kind: "existing", p })));
  const [deletedIds, setDeletedIds] = useState<number[]>([]);
  const [nextKey, setNextKey] = useState(1);

  function newRow(): Row {
    const r: Row = { kind: "new", key: nextKey, jp: "", seller: "", name: "", foym: "" };
    setNextKey((k) => k + 1);
    return r;
  }

  function insertAt(index: number) {
    const r = newRow();
    setRows((rs) => {
      const copy = [...rs];
      copy.splice(index, 0, r);
      return copy;
    });
  }

  function addAtEnd() {
    const r = newRow();
    setRows((rs) => [...rs, r]);
  }

  function removeAt(index: number) {
    setRows((rs) => {
      const row = rs[index];
      if (!row) return rs;
      if (row.kind === "new") {
        return rs.filter((_, i) => i !== index);
      }
      // 既存商品
      const p = row.p;
      if (p.order_item_count > 0) {
        window.alert(
          `「${p.name || p.jp_item_no}」は発注で使われているため、ここでは削除できません。\n商品ページで「取扱終了」にしてください。`
        );
        return rs;
      }
      if (!window.confirm(`「${p.name || p.jp_item_no || "この商品"}」を削除します。よろしいですか？\n（保存すると元に戻せません）`)) {
        return rs;
      }
      setDeletedIds((ids) => [...ids, p.id]);
      return rs.filter((_, i) => i !== index);
    });
  }

  function updateNew(key: number, field: "jp" | "seller" | "name" | "foym", value: string) {
    setRows((rs) =>
      rs.map((r) => (r.kind === "new" && r.key === key ? { ...r, [field]: value } : r))
    );
  }

  const keptIds = rows.filter((r): r is Extract<Row, { kind: "existing" }> => r.kind === "existing").map((r) => r.p.id);
  const newKeys = rows.filter((r): r is Extract<Row, { kind: "new" }> => r.kind === "new").map((r) => r.key);

  return (
    <form action={action}>
      <input type="hidden" name="ids" value={keptIds.join(",")} />
      <input type="hidden" name="delete_ids" value={deletedIds.join(",")} />
      <input type="hidden" name="new_keys" value={newKeys.join(",")} />

      <p className="text-xs text-slate-400 mb-2">
        ここで直すと商品マスタも更新され、注文書（PO）などにも反映されます。各欄を
        <span className="font-medium">ダブルクリック</span>すると、その商品ページを開きます。
      </p>

      <table className="w-full text-sm">
        <thead className="text-slate-500 text-left border-b border-slate-200">
          <tr>
            <th className="py-2 font-medium" style={{ width: 140 }}>日本品番</th>
            <th className="py-2 font-medium" style={{ width: 150 }}>工場品番</th>
            <th className="py-2 font-medium">品名</th>
            <th className="py-2 font-medium" style={{ width: 130 }}>初回発注年月</th>
            <th className="py-2 font-medium" style={{ width: 70 }}></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) =>
            row.kind === "existing" ? (
              <tr key={`e-${row.p.id}`} className="border-b border-slate-100">
                <td className="py-1.5 pr-2 align-top">
                  <input
                    type="text"
                    name={`jp_${row.p.id}`}
                    defaultValue={row.p.jp_item_no}
                    onDoubleClick={() => router.push(`/products/${row.p.id}/edit`)}
                    title="ダブルクリックで商品ページを開きます"
                    className={inputCls}
                  />
                  {row.p.is_active !== 1 && (
                    <span className="block text-[10px] text-slate-400 mt-0.5">（取扱終了）</span>
                  )}
                </td>
                <td className="py-1.5 pr-2 align-top">
                  <input
                    type="text"
                    name={`seller_${row.p.id}`}
                    defaultValue={row.p.seller_item_no}
                    onDoubleClick={() => router.push(`/products/${row.p.id}/edit`)}
                    title="ダブルクリックで商品ページを開きます"
                    className={inputCls}
                  />
                </td>
                <td className="py-1.5 pr-2 align-top">
                  <input
                    type="text"
                    name={`name_${row.p.id}`}
                    defaultValue={row.p.name}
                    onDoubleClick={() => router.push(`/products/${row.p.id}/edit`)}
                    title="ダブルクリックで商品ページを開きます"
                    className={inputCls}
                  />
                </td>
                <td className="py-1.5 pr-2 align-top">
                  <input
                    type="month"
                    name={`foym_${row.p.id}`}
                    defaultValue={row.p.first_order_ym}
                    className={inputCls}
                  />
                </td>
                <td className="py-1.5 align-top">
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => insertAt(index + 1)}
                      title="この下に行を追加"
                      className="text-slate-400 hover:text-slate-700 text-lg leading-none"
                    >
                      ＋
                    </button>
                    <button
                      type="button"
                      onClick={() => removeAt(index)}
                      title="この行を削除"
                      className="text-slate-400 hover:text-red-600 text-lg leading-none"
                    >
                      ×
                    </button>
                  </div>
                </td>
              </tr>
            ) : (
              <tr key={`n-${row.key}`} className="border-b border-slate-100 bg-amber-50/40">
                <td className="py-1.5 pr-2 align-top">
                  <input
                    type="text"
                    name={`new_jp_${row.key}`}
                    value={row.jp}
                    onChange={(e) => updateNew(row.key, "jp", e.target.value)}
                    className={inputCls}
                    placeholder="（新規）日本品番"
                  />
                </td>
                <td className="py-1.5 pr-2 align-top">
                  <input
                    type="text"
                    name={`new_seller_${row.key}`}
                    value={row.seller}
                    onChange={(e) => updateNew(row.key, "seller", e.target.value)}
                    className={inputCls}
                    placeholder="工場品番"
                  />
                </td>
                <td className="py-1.5 pr-2 align-top">
                  <input
                    type="text"
                    name={`new_name_${row.key}`}
                    value={row.name}
                    onChange={(e) => updateNew(row.key, "name", e.target.value)}
                    className={inputCls}
                    placeholder="品名"
                  />
                </td>
                <td className="py-1.5 pr-2 align-top">
                  <input
                    type="month"
                    name={`new_foym_${row.key}`}
                    value={row.foym}
                    onChange={(e) => updateNew(row.key, "foym", e.target.value)}
                    className={inputCls}
                  />
                </td>
                <td className="py-1.5 align-top">
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => insertAt(index + 1)}
                      title="この下に行を追加"
                      className="text-slate-400 hover:text-slate-700 text-lg leading-none"
                    >
                      ＋
                    </button>
                    <button
                      type="button"
                      onClick={() => removeAt(index)}
                      title="この行を削除"
                      className="text-slate-400 hover:text-red-600 text-lg leading-none"
                    >
                      ×
                    </button>
                  </div>
                </td>
              </tr>
            )
          )}
        </tbody>
      </table>

      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          onClick={addAtEnd}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
        >
          ＋ 行を追加
        </button>
        <button
          type="submit"
          className="rounded bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
        >
          商品の変更を保存
        </button>
      </div>
      <p className="text-[11px] text-slate-400 mt-2">
        各行の「＋」でその下に行を挿入できます。保存すると日本品番の順に自動で並び替わります。品名が空の行は保存されません。発注で使われている商品は、この表からは削除できません。
      </p>
    </form>
  );
}
