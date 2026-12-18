import { Field, SubmitButton, LinkButton } from "@/components/ui";
import { Supplier2Fields } from "./Supplier2Fields";
import { PackingFields } from "./PackingFields";
import { CartonFields } from "./CartonFields";
import { ImageField } from "./ImageField";

export type ProductData = {
  supplier_id?: number | null;
  supplier_id2?: number | null;
  order_route1?: string;
  order_route2?: string;
  seller_item_no?: string;
  seller_item_no2?: string;
  jp_item_no?: string;
  factory_name?: string;
  po_spec_en?: string;
  name?: string;
  unit_price_usd?: number;
  unit_price_usd2?: number;
  packing?: string;
  pack_inner?: number;
  pack_carton?: number;
  carton_length?: number;
  carton_width?: number;
  carton_height?: number;
  carton_weight?: number;
  image_data?: string | null;
  is_active?: number;
};

export type SupplierOption = { id: number; company_name: string };

export type PriceHistoryRow = {
  order_date: string;
  order_no: string;
  supplier_id: number | null;
  supplier: string;
  quantity: number;
  unit_price_usd: number;
};

function usd(n: number) {
  return "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
}

export function ProductForm({
  action,
  data,
  suppliers,
  priceHistory = [],
  submitLabel,
}: {
  action: (formData: FormData) => void;
  data?: ProductData;
  suppliers: SupplierOption[];
  priceHistory?: PriceHistoryRow[];
  submitLabel: string;
}) {
  // 単価の初期値は「その仕入先での前回（最新）の発注単価」。無ければ商品マスタの単価。
  const lastPriceOf = (sid?: number | null) =>
    sid == null ? undefined : priceHistory.find((h) => h.supplier_id === sid)?.unit_price_usd;
  const price1Default = lastPriceOf(data?.supplier_id) ?? data?.unit_price_usd;
  const price2Default = lastPriceOf(data?.supplier_id2) ?? data?.unit_price_usd2;

  return (
    <form action={action} className="space-y-4 max-w-4xl">
      {/* 一番上：左に商品画像、右に品番・品名（この商品の基本情報）を大きく表示 */}
      <div className="rounded-lg border-2 border-slate-300 bg-slate-50 p-4">
        <div className="flex gap-4 items-start">
          {/* 左：商品画像（選んだらその場でプレビュー表示） */}
          <ImageField defaultImage={data?.image_data} />

          {/* 右：品番・品名 */}
          <div className="flex-1 grid gap-4" style={{ gridTemplateColumns: "140px 1fr" }}>
            <label className="block">
              <span className="block text-sm font-semibold text-slate-700 mb-1">品番</span>
              <input
                name="jp_item_no"
                defaultValue={data?.jp_item_no}
                placeholder="6198"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-lg font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="block text-sm font-semibold text-slate-700 mb-1">品名 <span className="text-red-500">*</span></span>
              <input
                name="name"
                defaultValue={data?.name}
                required
                placeholder="ワイヤレス充電クロック ブラン"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-lg font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none"
              />
            </label>
          </div>
        </div>
      </div>

      {/* 発注先1・仕入先1・工場品番1・単価1 */}
      <div className="grid gap-4" style={{ gridTemplateColumns: "140px 1fr 150px 120px" }}>
        <label className="block">
          <span className="block text-sm font-medium text-slate-700 mb-1">発注先1</span>
          <select
            name="order_route1"
            defaultValue={data?.order_route1 ?? "直接工場"}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="直接工場">直接工場</option>
            <option value="李さん経由">李さん経由</option>
          </select>
        </label>
        <label className="block">
          <span className="block text-sm font-medium text-slate-700 mb-1">仕入先1</span>
          <select
            name="supplier_id"
            defaultValue={data?.supplier_id ?? ""}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="">（未選択）</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.company_name}</option>
            ))}
          </select>
        </label>
        <Field label="仕入先1 品番" name="seller_item_no" defaultValue={data?.seller_item_no} placeholder="AN0787N" />
        <Field label="単価1（USD）" name="unit_price_usd" type="number" step="0.001" defaultValue={price1Default} placeholder="3.30" />
      </div>

      {/* 発注先2・仕入先2・単価2（仕入先2が「なし」のとき単価2は「－」） */}
      <Supplier2Fields
        suppliers={suppliers}
        defaultSupplierId={data?.supplier_id2}
        defaultRoute={data?.order_route2}
        defaultSellerItemNo2={data?.seller_item_no2}
        defaultPrice={price2Default}
      />

      {/* 注文書(PO)用の英語表記：英語品名（工場品名）＋英語の補足説明 */}
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
        <div className="text-xs font-semibold text-slate-500">注文書（PO）用の英語表記</div>
        <Field
          label="工場品名（英語・注文書の品名に使用）"
          name="factory_name"
          defaultValue={data?.factory_name}
          placeholder="Wireless Charger Clock"
        />
        <label className="block">
          <span className="block text-sm font-medium text-slate-700 mb-1">
            英語の補足説明（PO用・任意）
          </span>
          <textarea
            name="po_spec_en"
            defaultValue={data?.po_spec_en}
            rows={3}
            placeholder={"w/overheat protector with L shape cable\nspare color box"}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
          <span className="block text-xs text-slate-400 mt-1">
            注文書では「工場品番＋工場品名」の下に、この補足（複数行可）→ 梱包（◯pcs/inner×◯＝◯pcs/carton）→ 「*Japanese item number is 品番」の順で表示されます。
          </span>
        </label>
      </div>

      {/* 梱包形態（左）とカートンサイズ・重量（右） */}
      <div className="flex items-start flex-wrap" style={{ gap: 40 }}>
        <PackingFields defaultInner={data?.pack_inner} defaultCarton={data?.pack_carton} />
        <CartonFields
          defaultLength={data?.carton_length}
          defaultWidth={data?.carton_width}
          defaultHeight={data?.carton_height}
          defaultWeight={data?.carton_weight}
        />
      </div>
      {priceHistory.length > 0 && (
        <div className="rounded border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-baseline justify-between mb-1">
            <span className="text-xs font-medium text-slate-600">単価の履歴（過去の発注単価・参考）</span>
            <span className="text-[11px] text-slate-400">工場ごとに単価が分かれて記録されます</span>
          </div>
          <table className="w-full text-xs">
            <thead className="text-slate-400 text-left">
              <tr>
                <th className="py-1 font-medium">発注日</th>
                <th className="py-1 font-medium">発注NO</th>
                <th className="py-1 font-medium">工場</th>
                <th className="py-1 font-medium text-right">数量</th>
                <th className="py-1 font-medium text-right">単価</th>
              </tr>
            </thead>
            <tbody>
              {priceHistory.map((h, i) => (
                <tr key={i} className="border-t border-slate-200">
                  <td className="py-1 text-slate-600">{h.order_date}</td>
                  <td className="py-1 text-slate-600">{h.order_no}</td>
                  <td className="py-1 text-slate-600">{h.supplier}</td>
                  <td className="py-1 text-right text-slate-600">{h.quantity.toLocaleString("en-US")}</td>
                  <td className="py-1 text-right text-slate-800 font-medium">{usd(h.unit_price_usd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" name="is_active" defaultChecked={data ? data.is_active === 1 : true} />
        取扱中（チェックを外すと発注時の選択肢から隠れます）
      </label>

      <div className="flex gap-3 pt-2">
        <SubmitButton>{submitLabel}</SubmitButton>
        <LinkButton href="/products" variant="secondary">キャンセル</LinkButton>
      </div>
    </form>
  );
}
