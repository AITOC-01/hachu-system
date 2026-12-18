import { Field, SubmitButton, LinkButton } from "@/components/ui";

export type SupplierData = {
  company_name?: string;
  contact_person?: string;
  address?: string;
  phone?: string;
  fax?: string;
  mobile?: string;
  email?: string;
  homepage?: string;
  contact_person2?: string;
  email2?: string;
  mobile2?: string;
  region?: string;
  note?: string;
  payment_terms?: string;
  trade_terms?: string;
  order_route?: string;
  is_active?: number;
};

export function SupplierForm({
  action,
  data,
  submitLabel,
}: {
  action: (formData: FormData) => void;
  data?: SupplierData;
  submitLabel: string;
}) {
  return (
    <form action={action} className="space-y-4 max-w-xl">
      {/* 社名（右に地域） */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 200px", gap: "1rem" }}>
        <Field label="社名" name="company_name" defaultValue={data?.company_name} required placeholder="ACTION ELECTRONIC CO.,LTD" />
        <Field label="地域" name="region" defaultValue={data?.region} placeholder="福州 / 寧波 など" />
      </div>
      {/* 住所 */}
      <Field label="住所" name="address" defaultValue={data?.address} />
      {/* 電話（固定）・ファクス */}
      <div className="grid grid-cols-2 gap-4">
        <Field label="電話（固定）" name="phone" defaultValue={data?.phone} />
        <Field label="ファクス" name="fax" defaultValue={data?.fax} />
      </div>
      {/* ホームページURL */}
      <Field label="ホームページURL" name="homepage" defaultValue={data?.homepage} placeholder="http://www.example.com" />
      {/* 担当者1：担当者・メール・携帯 */}
      <div className="grid grid-cols-3 gap-4">
        <Field label="担当者1" name="contact_person" defaultValue={data?.contact_person} placeholder="Mr. Tommy Tang" />
        <Field label="メール1" name="email" defaultValue={data?.email} />
        <Field label="携帯1" name="mobile" defaultValue={data?.mobile} placeholder="担当者の携帯番号" />
      </div>
      {/* 担当者2：担当者・メール・携帯 */}
      <div className="grid grid-cols-3 gap-4">
        <Field label="担当者2" name="contact_person2" defaultValue={data?.contact_person2} placeholder="（任意）2人目の担当者" />
        <Field label="メール2" name="email2" defaultValue={data?.email2} />
        <Field label="携帯2" name="mobile2" defaultValue={data?.mobile2} placeholder="担当者2の携帯番号" />
      </div>
      {/* 発注先・貿易条件・前金条件 を1行に */}
      <div className="grid grid-cols-3 gap-4 items-start">
        <label className="block">
          <span className="block text-sm font-medium text-slate-700 mb-1">発注先</span>
          <select
            name="order_route"
            defaultValue={data?.order_route ?? "直接工場"}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="直接工場">直接工場</option>
            <option value="李さん経由">李さん経由</option>
          </select>
          <span className="block text-xs text-slate-400 mt-1">新規発注で、この仕入先を選んだときの初期値になります（発注ごとに変更できます）。</span>
        </label>
        <label className="block">
          <span className="block text-sm font-medium text-slate-700 mb-1">貿易条件</span>
          <select
            name="trade_terms"
            defaultValue={data?.trade_terms ?? ""}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="">未設定</option>
            <option value="FOB XIAMEN">FOB XIAMEN</option>
            <option value="FOB SHENZHEN">FOB SHENZHEN</option>
            <option value="FOB SHANGHAI">FOB SHANGHAI</option>
            <option value="FOB NINGBO">FOB NINGBO</option>
            <option value="FOB NINGBO/SHANGHAI">FOB NINGBO/SHANGHAI</option>
            {data?.trade_terms &&
              !["FOB XIAMEN", "FOB SHENZHEN", "FOB SHANGHAI", "FOB NINGBO", "FOB NINGBO/SHANGHAI"].includes(data.trade_terms) && (
                <option value={data.trade_terms}>{data.trade_terms}</option>
              )}
          </select>
        </label>
        <label className="block">
          <span className="block text-sm font-medium text-slate-700 mb-1">前金条件</span>
          <select
            name="payment_terms"
            defaultValue={data?.payment_terms ?? ""}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="">未設定</option>
            <option value="前金30%">前金30%（残金70%）</option>
            <option value="出港時100%">前金なし（出港時100%）</option>
          </select>
          <span className="block text-xs text-slate-400 mt-1">発注の第2段階「前金手配」で初期値として使われます。</span>
        </label>
      </div>
      <Field label="備考" name="note" defaultValue={data?.note} placeholder="李さん経由 など" />
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" name="is_active" defaultChecked={data ? data.is_active === 1 : true} />
        取引中（チェックを外すと発注時の選択肢から隠れます）
      </label>
      <div className="flex gap-3 pt-2">
        <SubmitButton>{submitLabel}</SubmitButton>
        <LinkButton href="/suppliers" variant="secondary">キャンセル</LinkButton>
      </div>
    </form>
  );
}
