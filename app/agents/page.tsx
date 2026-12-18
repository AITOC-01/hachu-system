import Link from "next/link";
import { getDB } from "@/lib/db";
import { PageHeader, LinkButton, EmptyState } from "@/components/ui";
import { MasterTabs } from "@/components/MasterTabs";

export const dynamic = "force-dynamic";

type Agent = {
  id: number;
  kind: string;
  name: string;
  contact_person: string;
  address: string;
  phone: string;
  fax: string;
  email: string;
  note: string;
  is_active: number;
};

function AgentCard({ a }: { a: Agent }) {
  return (
    <Link
      href={`/agents/${a.id}/edit`}
      className={
        "block rounded-2xl border border-slate-200/70 bg-white p-4 shadow-card transition-colors hover:border-indigo-300 hover:bg-indigo-50/30 " +
        (a.is_active ? "" : "opacity-60")
      }
    >
      <div className="flex items-center justify-between gap-2">
        <div className="font-bold text-slate-800">{a.name}</div>
        {!a.is_active && <span className="text-xs text-slate-400">停止</span>}
      </div>
      <dl className="mt-2 space-y-0.5 text-sm text-slate-600">
        {a.contact_person && <div>担当：{a.contact_person}</div>}
        {a.address && <div className="text-slate-500">{a.address}</div>}
        <div className="flex flex-wrap gap-x-4 text-slate-500">
          {a.phone && <span>TEL：{a.phone}</span>}
          {a.fax && <span>FAX：{a.fax}</span>}
        </div>
        {a.email && <div className="text-slate-500">{a.email}</div>}
        {a.note && <div className="text-xs text-slate-400">{a.note}</div>}
      </dl>
    </Link>
  );
}

export default async function AgentsPage() {
  const db = await getDB();
  const res = await db.prepare(`SELECT * FROM agents ORDER BY is_active DESC, kind, name`).all();
  const agents = (res.results ?? []) as unknown as Agent[];
  const customs = agents.filter((a) => a.kind !== "フォワーダー");
  const forwarders = agents.filter((a) => a.kind === "フォワーダー");

  return (
    <div>
      <PageHeader
        title="業者マスタ"
        action={<LinkButton href="/agents/new">＋ 業者を追加</LinkButton>}
      />
      <MasterTabs current="agents" />

      <p className="text-sm text-slate-500 mb-5">
        通関業者（日本側）と、フォワーダー＝輸出業者（中国側）の連絡先を記録します。カードをクリックすると編集できます。
      </p>

      {agents.length === 0 ? (
        <EmptyState>まだ業者が登録されていません。右上の「＋ 業者を追加」から登録してください。</EmptyState>
      ) : (
        <div className="space-y-8">
          <section>
            <h2 className="text-base font-bold text-slate-800 mb-3">通関業者（日本）</h2>
            {customs.length === 0 ? (
              <p className="text-sm text-slate-400">未登録</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {customs.map((a) => (
                  <AgentCard key={a.id} a={a} />
                ))}
              </div>
            )}
          </section>
          <section>
            <h2 className="text-base font-bold text-slate-800 mb-3">フォワーダー・輸出業者（中国）</h2>
            {forwarders.length === 0 ? (
              <p className="text-sm text-slate-400">未登録</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {forwarders.map((a) => (
                  <AgentCard key={a.id} a={a} />
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
