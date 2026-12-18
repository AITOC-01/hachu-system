import { getDB } from "@/lib/db";
import { PageHeader, SubmitButton } from "@/components/ui";
import { MasterTabs } from "@/components/MasterTabs";
import { addOption, renameOption, deleteOption } from "./actions";

export const dynamic = "force-dynamic";

type Opt = { id: number; category: string; label: string; sort_order: number };

const GROUPS: { category: string; title: string; note: string }[] = [
  { category: "forwarder", title: "フォワーダー", note: "船便の手配先（進捗⑤「船予約」の選択肢）" },
  { category: "customs_broker", title: "通関業者", note: "通関の依頼先（進捗⑦「通関業者」の選択肢）" },
  { category: "port", title: "出港地（港）", note: "出港する港（進捗⑤「出港地」の選択肢）" },
];

export default async function MastersPage() {
  const db = await getDB();
  const res = await db
    .prepare(`SELECT id, category, label, sort_order FROM select_options ORDER BY category, sort_order, id`)
    .all();
  const all = (res.results ?? []) as unknown as Opt[];
  const byCat: Record<string, Opt[]> = {};
  for (const o of all) (byCat[o.category] ??= []).push(o);

  return (
    <div>
      <PageHeader title="選択肢マスタ" />
      <MasterTabs current="masters" />
      <p className="text-sm text-slate-500 mb-6">
        進捗の入力で使うプルダウンの選択肢を、ここで追加・修正・削除できます。変更するとすぐに各発注の入力画面に反映されます。
        <br />
        ※ すでに発注で使われている名前を削除・変更しても、過去の発注に入っている文字はそのまま残ります（表示が消えることはありません）。
      </p>

      <div className="space-y-6">
        {GROUPS.map((g) => {
          const list = byCat[g.category] ?? [];
          return (
            <div key={g.category} className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-6">
              <h2 className="text-base font-semibold text-slate-800 border-l-4 border-indigo-500 pl-2">{g.title}</h2>
              <p className="text-xs text-slate-400 mt-1 mb-4">{g.note}</p>

              <ul className="space-y-2 mb-4">
                {list.length === 0 && <li className="text-sm text-slate-400">まだ選択肢がありません。</li>}
                {list.map((o) => (
                  <li key={o.id} className="flex items-center gap-2">
                    <form action={renameOption} className="flex items-center gap-2 flex-1">
                      <input type="hidden" name="id" value={o.id} />
                      <input
                        type="text"
                        name="label"
                        defaultValue={o.label}
                        className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:border-indigo-500"
                      />
                      <button
                        type="submit"
                        className="text-xs px-3 py-1.5 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50"
                      >
                        保存
                      </button>
                    </form>
                    <form action={deleteOption}>
                      <input type="hidden" name="id" value={o.id} />
                      <button
                        type="submit"
                        className="text-xs px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                      >
                        削除
                      </button>
                    </form>
                  </li>
                ))}
              </ul>

              <form action={addOption} className="flex items-center gap-2 border-t border-slate-100 pt-4">
                <input type="hidden" name="category" value={g.category} />
                <input
                  type="text"
                  name="label"
                  placeholder="新しい選択肢を入力"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
                <SubmitButton>＋ 追加</SubmitButton>
              </form>
            </div>
          );
        })}
      </div>
    </div>
  );
}
