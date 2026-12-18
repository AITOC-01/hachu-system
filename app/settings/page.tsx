import { getDB } from "@/lib/db";
import { PageHeader, Card, Field, SubmitButton } from "@/components/ui";
import { MasterTabs } from "@/components/MasterTabs";
import { saveCompany, addApprover, removeApprover } from "./actions";

export const dynamic = "force-dynamic";

type Company = {
  name: string;
  homepage: string;
  phone: string;
  fax: string;
  address: string;
};

type Approver = { email: string; name: string };

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const { saved } = await searchParams;
  const db = await getDB();
  const company = (await db
    .prepare(`SELECT name, homepage, phone, fax, address FROM company WHERE id = 1`)
    .first()) as Company | null;
  const approversRes = await db
    .prepare(`SELECT email, name FROM approvers ORDER BY email`)
    .all();
  const approvers = (approversRes.results ?? []) as unknown as Approver[];

  return (
    <div>
      <PageHeader title="自社情報（発注会社）" />
      <MasterTabs current="settings" />
      <p className="text-sm text-slate-500 mb-4">
        ここで登録した内容は、注文書（発注書）の上部に自動で印字されます。一度だけ登録すれば大丈夫です。
      </p>

      {saved && (
        <div className="mb-4 rounded bg-green-50 border border-green-200 text-green-800 text-sm px-4 py-2">
          保存しました。
        </div>
      )}

      <Card>
        <form action={saveCompany} className="space-y-4 max-w-xl">
          <Field label="社名" name="name" defaultValue={company?.name} required placeholder="AITOC CORPORATION" />
          <Field label="ホームページ" name="homepage" defaultValue={company?.homepage} placeholder="http://www.aitoc.co.jp/" />
          <Field label="電話" name="phone" defaultValue={company?.phone} placeholder="81-72-330-8975" />
          <Field label="ファクス" name="fax" defaultValue={company?.fax} placeholder="81-72-330-8985" />
          <Field label="住所" name="address" defaultValue={company?.address} placeholder="15-35, 2-CHOME, OOBORI, MATSUBARA-CITY, OSAKA 580-0006 JAPAN" />
          <div className="pt-2">
            <SubmitButton>保存する</SubmitButton>
          </div>
        </form>
      </Card>

      <div id="approvers" className="mt-8">
        <h2 className="text-lg font-bold text-slate-800 mb-1">承認者（上司）の設定</h2>
        <p className="text-sm text-slate-500 mb-4">
          ここに登録したメールアドレスの人が、発注を「承認／差し戻し」できます。
          本番では Cloudflare Access のログインメールと一致した人が承認者になります。
          <br />
          （ローカルの動作確認中は、承認者に関係なく承認操作を試せます）
        </p>
        <Card>
          <form action={addApprover} className="flex flex-wrap items-end gap-3 mb-4">
            <div className="flex-1 min-w-[220px]">
              <Field label="承認者のメール" name="email" type="email" required placeholder="joushi@example.com" />
            </div>
            <div className="flex-1 min-w-[160px]">
              <Field label="名前（任意）" name="name" placeholder="山田 太郎" />
            </div>
            <SubmitButton>追加する</SubmitButton>
          </form>

          {approvers.length === 0 ? (
            <p className="text-sm text-slate-400">まだ承認者が登録されていません。</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-slate-500 text-left border-b border-slate-200">
                <tr>
                  <th className="py-2 font-medium">メール</th>
                  <th className="py-2 font-medium">名前</th>
                  <th className="py-2"></th>
                </tr>
              </thead>
              <tbody>
                {approvers.map((a) => (
                  <tr key={a.email} className="border-b border-slate-100">
                    <td className="py-2 text-slate-800">{a.email}</td>
                    <td className="py-2 text-slate-600">{a.name || "—"}</td>
                    <td className="py-2 text-right">
                      <form action={removeApprover}>
                        <input type="hidden" name="email" value={a.email} />
                        <button type="submit" className="text-xs text-slate-400 hover:text-red-600">削除</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </div>
  );
}
