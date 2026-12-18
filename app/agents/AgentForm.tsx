import { Field, SubmitButton, LinkButton } from "@/components/ui";

export type AgentData = {
  kind?: string;
  name?: string;
  contact_person?: string;
  address?: string;
  phone?: string;
  fax?: string;
  email?: string;
  note?: string;
  is_active?: number;
};

export function AgentForm({
  action,
  data,
  submitLabel,
}: {
  action: (formData: FormData) => void;
  data?: AgentData;
  submitLabel: string;
}) {
  return (
    <form action={action} className="space-y-4 max-w-xl">
      {/* 区分・業者名 */}
      <div style={{ display: "grid", gridTemplateColumns: "180px 1fr", gap: "1rem" }}>
        <label className="block">
          <span className="block text-sm font-medium text-slate-700 mb-1">区分</span>
          <select
            name="kind"
            defaultValue={data?.kind ?? "通関業者"}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="通関業者">通関業者</option>
            <option value="フォワーダー">フォワーダー（輸出業者）</option>
          </select>
        </label>
        <Field label="業者名" name="name" defaultValue={data?.name} required placeholder="株式会社コスモ物流 / Shark International Logistics" />
      </div>
      {/* 担当者 */}
      <Field label="担当者" name="contact_person" defaultValue={data?.contact_person} placeholder="梅崎 江利子 / 熊雅清（MIKA）" />
      {/* 住所 */}
      <Field label="住所" name="address" defaultValue={data?.address} />
      {/* 電話・FAX */}
      <div className="grid grid-cols-2 gap-4">
        <Field label="電話" name="phone" defaultValue={data?.phone} />
        <Field label="FAX" name="fax" defaultValue={data?.fax} />
      </div>
      {/* メール */}
      <Field label="メール" name="email" defaultValue={data?.email} />
      {/* 備考 */}
      <Field label="備考" name="note" defaultValue={data?.note} />
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" name="is_active" defaultChecked={data ? data.is_active === 1 : true} />
        使用中（チェックを外すと一覧で薄く表示されます）
      </label>
      <div className="flex gap-3 pt-2">
        <SubmitButton>{submitLabel}</SubmitButton>
        <LinkButton href="/agents" variant="secondary">キャンセル</LinkButton>
      </div>
    </form>
  );
}
