import Link from "next/link";
import { getDB } from "@/lib/db";
import { PageHeader, LinkButton, EmptyState } from "@/components/ui";

export const dynamic = "force-dynamic";

type Row = {
  id: number;
  shipment_no: string;
  container_type: string;
  departure_port: string;
  etd_planned: string;
  etd_actual: string;
  eta_planned: string;
  eta_actual: string;
  customs_cleared: string;
  order_count: number;
};

function typeBadge(t: string) {
  return t === "LCL"
    ? "bg-amber-50 text-amber-700 border-amber-200"
    : "bg-sky-50 text-sky-700 border-sky-200";
}

export default async function ShipmentsPage() {
  const db = await getDB();
  const res = await db
    .prepare(
      `SELECT sh.id, sh.shipment_no, sh.container_type, sh.departure_port,
              sh.etd_planned, sh.etd_actual, sh.eta_planned, sh.eta_actual, sh.customs_cleared,
              (SELECT COUNT(*) FROM shipment_orders so WHERE so.shipment_id = sh.id) AS order_count
         FROM shipments sh
        ORDER BY COALESCE(NULLIF(sh.etd_actual,''), sh.etd_planned, '') DESC, sh.id DESC`
    )
    .all();
  const rows = (res.results ?? []) as unknown as Row[];

  const th = "px-4 py-2 text-left text-xs font-semibold text-slate-500";
  const td = "px-4 py-2 text-sm text-slate-700 border-t border-slate-100";

  return (
    <div>
      <PageHeader
        title="出荷管理（コンテナ）"
        action={<LinkButton href="/shipments/new">＋ 出荷を作成</LinkButton>}
      />
      <p className="text-sm text-slate-500 mb-5">
        同じ時期・同じ地域の発注をまとめた1本の出荷（20GP または LCL）を管理します。船積み・通関の情報は出荷に1回入力すれば、紐づいた発注すべてに反映されます。
      </p>

      {rows.length === 0 ? (
        <EmptyState>まだ出荷がありません。「＋ 出荷を作成」から、まとめて出す発注を選んで作成してください。</EmptyState>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card overflow-hidden">
          <table className="w-full">
            <thead className="bg-slate-50">
              <tr>
                <th className={th}>出荷No</th>
                <th className={th}>種別</th>
                <th className={th}>出港地</th>
                <th className={th}>出港日</th>
                <th className={th}>入港日</th>
                <th className={th}>発注数</th>
                <th className={th}>通関</th>
                <th className={th}></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className={td + " font-semibold text-slate-800"}>{r.shipment_no || `#${r.id}`}</td>
                  <td className={td}>
                    <span className={"inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border " + typeBadge(r.container_type)}>
                      {r.container_type}
                    </span>
                  </td>
                  <td className={td}>{r.departure_port || "―"}</td>
                  <td className={td}>{r.etd_actual || (r.etd_planned ? `${r.etd_planned}（予定）` : "―")}</td>
                  <td className={td}>{r.eta_actual || (r.eta_planned ? `${r.eta_planned}（予定）` : "―")}</td>
                  <td className={td}>{r.order_count} 件</td>
                  <td className={td}>
                    {r.customs_cleared ? (
                      <span className="text-xs text-green-700">済 {r.customs_cleared}</span>
                    ) : (
                      <span className="text-xs text-slate-400">未</span>
                    )}
                  </td>
                  <td className={td + " text-right"}>
                    <Link href={`/shipments/${r.id}`} className="text-sm text-indigo-600 hover:underline">
                      開く
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
