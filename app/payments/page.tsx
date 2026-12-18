import Link from "next/link";
import { getDB } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { ReportTabs } from "@/components/ReportTabs";
import { applyProgress } from "@/lib/stages";

export const dynamic = "force-dynamic";

const num = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : 0;
};
const usd = (n: number) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type PayLine = {
  id: number;
  order_no: string;
  supplier: string;
  // 前金
  pay1Applies: boolean;
  pay1Amt: number;
  pay1Paid: boolean;
  pay1Date: string;
  // 残金/全額
  pay2Label: string;
  pay2Amt: number;
  pay2Paid: boolean;
  pay2Date: string;
  pay2Timing: string;
  pay2DueHint: string;
};

export default async function PaymentsPage() {
  const db = await getDB();

  // 発注本体（列数が多いので単体で取得）＋仕入先名は別クエリでマップ
  const ordRes = await db.prepare(`SELECT * FROM orders`).all();
  const orders = (ordRes.results ?? []) as unknown as Record<string, unknown>[];
  const supRes = await db.prepare(`SELECT id, company_name FROM suppliers`).all();
  const supName: Record<string, string> = {};
  for (const s of (supRes.results ?? []) as unknown as { id: number; company_name: string }[])
    supName[String(s.id)] = s.company_name;

  const lines: PayLine[] = [];
  for (const o of orders) {
    applyProgress(o);
    const pay1Applies = String(o.pay1_pct ?? "") === "前金30%";
    const pay1Amt = num(o.pay1_usd);
    const pay1Date = String(o.pay1_date ?? "").trim();
    const pay2Amt = num(o.pay2_usd);
    const pay2Date = String(o.pay2_date ?? "").trim();
    const pay2Label = String(o.pay2_full ?? "") || "残金/全額";
    const pay2Timing = String(o.pay2_timing ?? "").trim();
    // 残金の支払い予定時点のヒント（出港時→出港予定/出港日、入荷時→入荷予定/入荷日）
    let pay2DueHint = "";
    if (pay2Timing === "出港時") pay2DueHint = String(o.etd_changed ?? o.etd_planned ?? "").trim();
    else if (pay2Timing === "入荷時") pay2DueHint = String(o.arrival_date ?? o.eta_arrival ?? "").trim();

    // 金額情報が全く無い発注は一覧に出さない
    if (!(pay1Applies && pay1Amt > 0) && pay2Amt <= 0) continue;

    lines.push({
      id: Number(o.id),
      order_no: String(o.order_no ?? ""),
      supplier: supName[String(o.supplier_id)] ?? "",
      pay1Applies,
      pay1Amt,
      pay1Paid: pay1Date !== "",
      pay1Date,
      pay2Label,
      pay2Amt,
      pay2Paid: pay2Date !== "",
      pay2Date,
      pay2Timing,
      pay2DueHint,
    });
  }

  // 集計（USD）
  let unpaid = 0;
  let paid = 0;
  for (const l of lines) {
    if (l.pay1Applies) {
      if (l.pay1Paid) paid += l.pay1Amt;
      else unpaid += l.pay1Amt;
    }
    if (l.pay2Amt > 0) {
      if (l.pay2Paid) paid += l.pay2Amt;
      else unpaid += l.pay2Amt;
    }
  }

  const Badge = ({ paid: p }: { paid: boolean }) =>
    p ? (
      <span className="inline-block px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-700">済</span>
    ) : (
      <span className="inline-block px-2 py-0.5 rounded text-[11px] font-bold bg-red-100 text-red-700">未払い</span>
    );

  return (
    <div>
      <PageHeader title="支払い管理" />
      <ReportTabs current="payments" />

      {/* 集計 */}
      <div className="mb-6 grid grid-cols-3 gap-4">
        <div className="rounded-2xl border border-red-200 bg-red-50/60 px-4 py-5 text-center shadow-card">
          <div className="text-sm font-medium text-red-700">未払い 合計</div>
          <div className="mt-1 text-2xl md:text-3xl font-bold text-red-700 tabular-nums">{usd(unpaid)}</div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 px-4 py-5 text-center shadow-card">
          <div className="text-sm font-medium text-emerald-700">支払済み 合計</div>
          <div className="mt-1 text-2xl md:text-3xl font-bold text-emerald-700 tabular-nums">{usd(paid)}</div>
        </div>
        <div className="rounded-2xl border border-slate-200/70 bg-white px-4 py-5 text-center shadow-card">
          <div className="text-sm font-medium text-slate-500">対象の発注</div>
          <div className="mt-1 text-2xl md:text-3xl font-bold text-slate-800 tabular-nums">
            {lines.length}
            <span className="text-sm font-normal text-slate-400 ml-1">件</span>
          </div>
        </div>
      </div>

      <p className="text-xs text-slate-500 mb-3">
        ※ 金額は各発注の前金$・残金$（米ドル）です。送金日が入っていれば「済」、空なら「未払い」として集計します。
      </p>

      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card overflow-x-auto">
        {lines.length === 0 ? (
          <div className="text-center py-10 text-slate-400 text-sm">
            金額の入った発注がまだありません（進捗で前金$・残金$を入れると表示されます）。
          </div>
        ) : (
          <table className="w-full text-sm whitespace-nowrap">
            <thead className="bg-slate-50 text-slate-500 text-left">
              <tr>
                <th className="px-4 py-2 font-medium">発注NO</th>
                <th className="px-4 py-2 font-medium">仕入先</th>
                <th className="px-4 py-2 font-medium text-right">前金 $</th>
                <th className="px-4 py-2 font-medium">前金</th>
                <th className="px-4 py-2 font-medium text-right">残金/全額 $</th>
                <th className="px-4 py-2 font-medium">残金</th>
                <th className="px-4 py-2 font-medium">支払時点</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-2">
                    <Link href={`/orders/${l.id}`} className="text-slate-800 font-medium hover:underline">
                      {l.order_no}
                    </Link>
                  </td>
                  <td className="px-4 py-2 text-slate-600 max-w-[220px] truncate">{l.supplier}</td>
                  <td className="px-4 py-2 text-right tabular-nums text-slate-700">
                    {l.pay1Applies && l.pay1Amt > 0 ? usd(l.pay1Amt) : "—"}
                  </td>
                  <td className="px-4 py-2">
                    {l.pay1Applies && l.pay1Amt > 0 ? (
                      <span className="flex items-center gap-2">
                        <Badge paid={l.pay1Paid} />
                        {l.pay1Paid && <span className="text-xs text-slate-400">{l.pay1Date}</span>}
                      </span>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums text-slate-700">
                    {l.pay2Amt > 0 ? usd(l.pay2Amt) : "—"}
                  </td>
                  <td className="px-4 py-2">
                    {l.pay2Amt > 0 ? (
                      <span className="flex items-center gap-2">
                        <Badge paid={l.pay2Paid} />
                        {l.pay2Paid && <span className="text-xs text-slate-400">{l.pay2Date}</span>}
                      </span>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-slate-600">
                    {l.pay2Timing ? (
                      <span>
                        {l.pay2Timing}
                        {l.pay2DueHint && <span className="text-xs text-slate-400">（{l.pay2DueHint}）</span>}
                      </span>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
