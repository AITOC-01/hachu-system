import { PageHeader, Card } from "@/components/ui";
import { AgentForm } from "../AgentForm";
import { createAgent } from "../actions";

export const dynamic = "force-dynamic";

export default function NewAgentPage() {
  return (
    <div>
      <PageHeader title="業者を追加" />
      <Card>
        <AgentForm action={createAgent} submitLabel="登録する" />
      </Card>
    </div>
  );
}
