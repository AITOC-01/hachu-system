import { notFound } from "next/navigation";
import { getDB } from "@/lib/db";
import { PageHeader, Card, SubmitButton } from "@/components/ui";
import { AgentForm, type AgentData } from "../../AgentForm";
import { updateAgent, deleteAgent } from "../../actions";

export const dynamic = "force-dynamic";

export default async function EditAgentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const agentId = Number(id);
  const db = await getDB();
  const agent = (await db.prepare(`SELECT * FROM agents WHERE id = ?`).bind(agentId).first()) as AgentData | null;
  if (!agent) notFound();

  const action = updateAgent.bind(null, agentId);
  const del = deleteAgent.bind(null, agentId);

  return (
    <div>
      <PageHeader title="業者を編集" />
      <div className="space-y-6">
        <Card>
          <AgentForm action={action} data={agent} submitLabel="更新する" />
        </Card>
        <Card>
          <h2 className="text-base font-bold text-red-700 mb-2">この業者を削除</h2>
          <p className="text-sm text-slate-500 mb-3">削除すると元に戻せません。使わなくなっただけなら、編集で「使用中」のチェックを外して停止にしてください。</p>
          <form action={del}>
            <SubmitButton variant="danger">削除する</SubmitButton>
          </form>
        </Card>
      </div>
    </div>
  );
}
