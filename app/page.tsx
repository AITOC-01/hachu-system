import Link from "next/link";
import { getDB } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { usd, STATUS_LABEL } from "@/lib/format";
import { currentStageNo, STAGE_SHORTS, STAGES, ORDER_EXTRA_FIELDS, hasRequiredGap, resolveProductionStatus, applyProgress } from "@/lib/stages";
import { APPROVAL_ENABLED } from "@/lib/config";

export const dynamic = "force-dynamic";

type Counts = { suppliers: number; products: number; orders: number; pending: number };
type RecentOrder = {
  id: number;
  order_no: string;
  order_date: string;
  status: string;
  total_usd: number;
  supplier_name: string;
};

export default async function Home() {
  const db = await getDB();

  // 全体の数（仕入先・商品・発注の累計、承認待ち）
  // 商品は「日本の品番が同じものは1種類」で数える（品番が空のものは各1種類）
  const counts = (await db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM suppliers) AS suppliers,
        (  (SELECT COUNT(DISTINCT jp_item_no) FROM products WHERE jp_item_no <> '')
         + (SELECT COUNT(*) FROM products WHERE jp_item_no = '') ) AS products,
        (SELECT COUNT(*) FROM orders)    AS orders,
        (SELECT COUNT(*) FROM orders WHERE status = 'pending') AS pending`
    )
    .first()) as Counts;

  // 段階ごとの件数を数える（各発注が「今どの段階か」を計算して集計）
  const allOrders = await db.prepare(`SELECT * FROM orders`).all();
  const orderRows = (allOrders.results ?? []) as unknown as Record<string, unknown>[];
  // 仕入先名は別クエリで取得してID→名で引く（1クエリの列数を抑えるため）
  const supRes = await db.prepare(`SELECT id, company_name FROM suppliers`).all();
  const supName: Record<string, string> = {};
  for (const s of (supRes.results ?? []) as unknown as { id: number; company_name: string }[])
    supName[String(s.id)] = s.company_name;
  for (const row of orderRows) {
    applyProgress(row); // 進捗JSONを各列に重ね合わせ
    row.supplier_name = supName[String(row.supplier_id)] ?? "";
  }
  const stageCounts: Record<number, number> = {};
  for (const s of STAGE_SHORTS) stageCounts[s.no] = 0;
  for (const row of orderRows) stageCounts[currentStageNo(row)]++;

  // ── KPI（支払い・分析・進行状況をひと目で） ──
  const num = (v: unknown) => {
    const n = Number(String(v ?? "").replace(/,/g, "").trim());
    return Number.isFinite(n) ? n : 0;
  };
  let unpaidUsd = 0; // 未払い合計（前金＋残金、送金日が空のもの）
  let lateCount = 0; // 完成が予定より遅れた件数
  let doneCount = 0; // 完了（全8段階）
  let inProgress = 0; // 進行中
  for (const row of orderRows) {
    const pay1Applies = String(row.pay1_pct ?? "") === "前金30%";
    if (pay1Applies && num(row.pay1_usd) > 0 && String(row.pay1_date ?? "").trim() === "")
      unpaidUsd += num(row.pay1_usd);
    if (num(row.pay2_usd) > 0 && String(row.pay2_date ?? "").trim() === "")
      unpaidUsd += num(row.pay2_usd);
    const plan = String(row.goods_ready_date ?? "").trim();
    const made = String(row.actual_ready_date ?? "").trim();
    if (plan && made && made > plan) lateCount++;
    if (currentStageNo(row) === 0) doneCount++;
    else inProgress++;
  }
  const kpis = [
    { label: "進行中の発注", value: `${inProgress}`, unit: "件", href: "/orders", tone: "text-indigo-700" },
    { label: "完了", value: `${doneCount}`, unit: "件", href: "/orders", tone: "text-emerald-700" },
    { label: "未払い合計", value: "$" + Math.round(unpaidUsd).toLocaleString("en-US"), unit: "", href: "/payments", tone: "text-red-600" },
    { label: "完成の遅延", value: `${lateCount}`, unit: "件", href: "/analytics", tone: lateCount > 0 ? "text-red-600" : "text-slate-700" },
  ];

  // ── アラート（要対応・今週の予定）を計算する ──
  const now = new Date();
  const iso = (dt: Date) =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  const todayStr = iso(now);
  const plus7 = new Date(now);
  plus7.setDate(plus7.getDate() + 7);
  const plus7Str = iso(plus7);
  const val = (row: Record<string, unknown>, k: string) => String(row[k] ?? "").trim();

  type Alert = { id: number; no: string; supplier: string; text: string; date: string };
  const overdue: Alert[] = []; // 予定日を過ぎたのに実績が未入力
  const soon: Alert[] = []; // 今週（7日以内）の予定
  const gaps: Alert[] = []; // 必須なのに未提出（赤）がある発注

  // 予定日と実績のペア（予定を過ぎて実績が空＝超過、7日以内＝今週の予定）
  const checks = [
    { plan: "goods_ready_date", done: "actual_ready_date", label: "完成" },
    { plan: "etd_planned", done: "etd_changed", label: "出港" },
    { plan: "eta_planned", done: "eta_port", label: "入港" },
    { plan: "eta_arrival", done: "arrival_date", label: "入荷" },
  ];
  const anyStage = [{ no: 1, id: "o", title: "", short: "", summary: "", fields: ORDER_EXTRA_FIELDS }, ...STAGES];
  for (const row of orderRows) {
    const id = Number(row.id);
    const no = val(row, "order_no");
    const supplier = String(row.supplier_name ?? "");
    const arrived = val(row, "arrival_date") !== ""; // 入荷済みなら日付系アラートは出さない
    if (!arrived) {
      for (const c of checks) {
        const plan = val(row, c.plan);
        const done = val(row, c.done);
        // 完成は「済」なら未入力でも超過扱いにしない
        if (c.label === "完成" && resolveProductionStatus(row) === "済") continue;
        if (!plan || done) continue;
        if (plan < todayStr) overdue.push({ id, no, supplier, text: `${c.label}予定を過ぎています`, date: plan });
        else if (plan <= plus7Str) soon.push({ id, no, supplier, text: `${c.label}予定`, date: plan });
      }
    }
    // 必須の未提出（赤）がある発注
    if (anyStage.some((s) => hasRequiredGap(s, row))) {
      gaps.push({ id, no, supplier, text: "未提出の必須項目があります", date: "" });
    }
  }
  overdue.sort((a, b) => a.date.localeCompare(b.date));
  soon.sort((a, b) => a.date.localeCompare(b.date));
  const alertCount = overdue.length + gaps.length;

  // 最近の発注
  const recent = await db
    .prepare(
      `SELECT o.id, o.order_no, o.order_date, o.status, o.total_usd,
              s.company_name AS supplier_name
         FROM orders o
         JOIN suppliers s ON s.id = o.supplier_id
        ORDER BY o.created_at DESC
        LIMIT 5`
    )
    .all();
  const recentOrders = (recent.results ?? []) as unknown as RecentOrder[];

  const tiles = [
    { label: "仕入先", value: counts.suppliers, href: "/suppliers", unit: "社", hint: "", accent: "from-sky-400 to-sky-600", hover: "hover:bg-sky-50/60" },
    { label: "商品", value: counts.products, href: "/products", unit: "種類", hint: "品番ごと・重複なし", accent: "from-emerald-400 to-emerald-600", hover: "hover:bg-emerald-50/60" },
    { label: "発注（累計）", value: counts.orders, href: "/orders", unit: "件", hint: "", accent: "from-amber-400 to-amber-600", hover: "hover:bg-amber-50/60" },
  ];

  return (
    <div>
      <PageHeader title="ホーム" />

      {/* 全体の数（1行にコンパクト表示） */}
      <div className="mb-7 grid grid-cols-3 gap-4">
        {tiles.map((t) => (
          <Link
            key={t.label}
            href={t.href}
            className={`group relative flex flex-col items-center justify-center text-center overflow-hidden rounded-2xl border border-slate-200/70 bg-white px-3 py-6 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-lg ${t.hover}`}
          >
            <span className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${t.accent}`} />
            <div className="text-slate-500 text-sm md:text-base font-medium">{t.label}</div>
            <div className="mt-1">
              <span className="font-bold text-slate-900 text-4xl md:text-5xl tracking-tight tabular-nums">{t.value}</span>
              <span className="text-base text-slate-400 ml-1">{t.unit}</span>
            </div>
            {t.hint && <div className="text-xs text-slate-400 mt-1">（{t.hint}）</div>}
          </Link>
        ))}
      </div>

      {/* KPI（支払い・分析・進行状況へのショートカット） */}
      <div className="mb-7 grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <Link
            key={k.label}
            href={k.href}
            className="rounded-2xl border border-slate-200/70 bg-white px-4 py-4 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-lg"
          >
            <div className="text-xs font-medium text-slate-500">{k.label}</div>
            <div className={`mt-1 text-2xl font-bold tabular-nums ${k.tone}`}>
              {k.value}
              {k.unit && <span className="text-sm font-normal text-slate-400 ml-1">{k.unit}</span>}
            </div>
          </Link>
        ))}
      </div>

      {/* 承認待ち（申請・承認がオンのときだけ） */}
      {APPROVAL_ENABLED && counts.pending > 0 && (
        <Link
          href="/orders"
          className="flex items-center justify-between mb-6 bg-amber-50 border border-amber-200 rounded-lg px-5 py-3 hover:bg-amber-100 transition-colors"
        >
          <span className="text-sm font-medium text-amber-900">承認待ちの発注があります</span>
          <span className="text-lg font-bold text-amber-900">{counts.pending} 件</span>
        </Link>
      )}

      {/* 要対応アラート（期限超過・未提出） */}
      {(overdue.length > 0 || gaps.length > 0) && (
        <div className="mb-6 rounded-2xl border border-red-200 bg-red-50/60 shadow-card overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-3 border-b border-red-200">
            <span className="h-4 w-1 rounded-full bg-red-500" />
            <h2 className="text-sm font-bold text-red-700">要対応</h2>
            <span className="ml-1 text-xs font-bold text-red-600">{alertCount} 件</span>
          </div>
          <ul className="divide-y divide-red-100">
            {overdue.map((a, i) => (
              <li key={`o${i}`}>
                <Link href={`/orders/${a.id}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-red-100/50">
                  <span className="inline-block px-2 py-0.5 rounded text-[11px] font-bold bg-red-600 text-white">超過</span>
                  <span className="font-medium text-slate-800">{a.no}</span>
                  <span className="text-slate-500 text-sm truncate">{a.supplier}</span>
                  <span className="ml-auto text-sm text-red-700 whitespace-nowrap">{a.text}（{a.date}）</span>
                </Link>
              </li>
            ))}
            {gaps.map((a, i) => (
              <li key={`g${i}`}>
                <Link href={`/orders/${a.id}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-red-100/50">
                  <span className="inline-block px-2 py-0.5 rounded text-[11px] font-bold bg-rose-500 text-white">未提出</span>
                  <span className="font-medium text-slate-800">{a.no}</span>
                  <span className="text-slate-500 text-sm truncate">{a.supplier}</span>
                  <span className="ml-auto text-sm text-rose-700 whitespace-nowrap">{a.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 今週の予定（7日以内の出港・入港・入荷予定） */}
      {soon.length > 0 && (
        <div className="mb-6 rounded-2xl border border-sky-200 bg-sky-50/50 shadow-card overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-3 border-b border-sky-200">
            <span className="h-4 w-1 rounded-full bg-sky-500" />
            <h2 className="text-sm font-bold text-sky-800">今週の予定（7日以内）</h2>
            <span className="ml-1 text-xs font-bold text-sky-700">{soon.length} 件</span>
          </div>
          <ul className="divide-y divide-sky-100">
            {soon.map((a, i) => (
              <li key={`s${i}`}>
                <Link href={`/orders/${a.id}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-sky-100/50">
                  <span className="inline-block px-2 py-0.5 rounded text-[11px] font-bold bg-sky-600 text-white">予定</span>
                  <span className="font-medium text-slate-800">{a.no}</span>
                  <span className="text-slate-500 text-sm truncate">{a.supplier}</span>
                  <span className="ml-auto text-sm text-sky-800 whitespace-nowrap">{a.text}（{a.date}）</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* いまの進捗（段階ごとの件数） */}
      <h2 className="text-base font-bold text-slate-700 mb-3">いまの進捗（段階ごとの件数）</h2>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
        {STAGE_SHORTS.map((s) => {
          const n = stageCounts[s.no] ?? 0;
          const active = n > 0;
          return (
            <Link
              key={s.no}
              href={`/orders?stage=${s.no}`}
              className={`block rounded-xl border p-3.5 transition-all ${
                active
                  ? "bg-white border-slate-200/70 shadow-card hover:-translate-y-0.5 hover:shadow-card-lg"
                  : "bg-white/50 border-slate-200/60 hover:bg-white"
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <span
                  className={`inline-block w-5 h-5 leading-5 text-center rounded-full text-white text-[10px] ${
                    active ? "bg-gradient-to-br from-indigo-500 to-indigo-700" : "bg-slate-300"
                  }`}
                >
                  {s.no}
                </span>
                {s.short}
              </div>
              <div className={`mt-1 text-2xl font-bold tabular-nums ${active ? "text-slate-900" : "text-slate-300"}`}>
                {n}
                <span className="text-xs font-normal text-slate-400 ml-1">件</span>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="flex gap-3 mb-8">
        <Link
          href="/orders/new"
          className="inline-flex items-center px-5 py-2.5 rounded-lg text-sm font-medium text-white bg-gradient-to-b from-slate-700 to-slate-900 shadow-sm transition-all hover:from-slate-600 hover:to-slate-800 hover:shadow-md active:scale-[0.98]"
        >
          ＋ 新規発注をつくる
        </Link>
      </div>

      <h2 className="text-base font-bold text-slate-700 mb-3">最近の発注</h2>
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card overflow-hidden">
        {recentOrders.length === 0 ? (
          <div className="text-center py-10 text-slate-400 text-sm">
            まだ発注はありません。「新規発注をつくる」から始めてください。
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-left">
              <tr>
                <th className="px-4 py-2 font-medium">発注NO</th>
                <th className="px-4 py-2 font-medium">発注日</th>
                <th className="px-4 py-2 font-medium">仕入先</th>
                <th className="px-4 py-2 font-medium text-right">合計</th>
                {APPROVAL_ENABLED && <th className="px-4 py-2 font-medium">状態</th>}
              </tr>
            </thead>
            <tbody>
              {recentOrders.map((o) => {
                const st = STATUS_LABEL[o.status] ?? STATUS_LABEL.pending;
                return (
                  <tr key={o.id} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-2">
                      <Link href={`/orders/${o.id}`} className="text-slate-800 font-medium hover:underline">
                        {o.order_no}
                      </Link>
                    </td>
                    <td className="px-4 py-2 text-slate-600">{o.order_date}</td>
                    <td className="px-4 py-2 text-slate-600">{o.supplier_name}</td>
                    <td className="px-4 py-2 text-right text-slate-700">{usd(o.total_usd)}</td>
                    {APPROVAL_ENABLED && (
                      <td className="px-4 py-2">
                        <span className={`inline-block px-2 py-0.5 rounded text-xs ${st.className}`}>
                          {st.label}
                        </span>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
