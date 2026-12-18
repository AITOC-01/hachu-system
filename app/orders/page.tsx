import Link from "next/link";
import { getDB } from "@/lib/db";
import { PageHeader, LinkButton, EmptyState } from "@/components/ui";
import { qty } from "@/lib/format";
import { currentStageNo, STAGE_SHORTS, applyProgress } from "@/lib/stages";
import OrdersTable from "./OrdersTable";

export const dynamic = "force-dynamic";

const SHORT_BY_NO: Record<number, string> = Object.fromEntries(
  STAGE_SHORTS.map((s) => [s.no, s.short])
);

type Row = Record<string, unknown>;

function num(x: unknown): number {
  return Number(x ?? 0);
}

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ stage?: string; q?: string; view?: string }>;
}) {
  const { stage, q, view } = await searchParams;
  const stageNo = stage ? Number(stage) : 0;
  const query = String(q ?? "").trim();
  const viewMode = view === "active" || view === "done" ? view : "all";

  const db = await getDB();
  // 発注本体は列数が多い（D1 の上限100列）ため、仕入先名・明細の集計は別クエリにして JS で結合する。
  const res = await db.prepare(`SELECT * FROM orders ORDER BY created_at DESC`).all();
  let rows = (res.results ?? []) as unknown as Row[];

  // 仕入先名（ID→名）
  const supRes = await db.prepare(`SELECT id, company_name FROM suppliers`).all();
  const supName: Record<string, string> = {};
  for (const s of (supRes.results ?? []) as unknown as { id: number; company_name: string }[])
    supName[String(s.id)] = s.company_name;

  // 発注ごとの明細集計（先頭商品・件数・数量合計・検索用テキスト）
  const aggRes = await db
    .prepare(
      `SELECT oi.order_id,
              COUNT(*) AS item_count,
              COALESCE(SUM(oi.quantity), 0) AS total_qty,
              MIN(oi.line_no) AS min_line,
              GROUP_CONCAT(
                COALESCE(oi.seller_item_no, '') || ' ' ||
                COALESCE(oi.name, '') || ' ' ||
                COALESCE(p.jp_item_no, ''), ' | ') AS search_text
         FROM order_items oi LEFT JOIN products p ON p.id = oi.product_id
        GROUP BY oi.order_id`
    )
    .all();
  const agg: Record<string, Record<string, unknown>> = {};
  for (const a of (aggRes.results ?? []) as unknown as Record<string, unknown>[])
    agg[String(a.order_id)] = a;

  // 先頭商品（品名・単価・日本品番）は line_no が最小の明細
  const firstRes = await db
    .prepare(
      `SELECT oi.order_id, oi.name AS first_item, oi.unit_price_usd AS first_unit_price,
              COALESCE(p.jp_item_no, '') AS first_jp_item_no
         FROM order_items oi LEFT JOIN products p ON p.id = oi.product_id
        WHERE oi.line_no = (SELECT MIN(line_no) FROM order_items WHERE order_id = oi.order_id)`
    )
    .all();
  const firstItem: Record<string, Record<string, unknown>> = {};
  for (const f of (firstRes.results ?? []) as unknown as Record<string, unknown>[])
    firstItem[String(f.order_id)] = f;

  for (const r of rows as unknown as Record<string, unknown>[]) {
    applyProgress(r); // 進捗JSONを各列に重ね合わせ（段階の判定・検索に使う）
    const id = String(r.id);
    r.supplier_name = supName[String(r.supplier_id)] ?? "";
    const a = agg[id] ?? {};
    r.item_count = a.item_count ?? 0;
    r.total_qty = a.total_qty ?? 0;
    r.search_text = a.search_text ?? "";
    const f = firstItem[id] ?? {};
    r.first_item = f.first_item ?? "";
    r.first_unit_price = f.first_unit_price ?? 0;
    r.first_jp_item_no = f.first_jp_item_no ?? "";
  }

  const filtering = stageNo >= 1 && stageNo <= 8;
  if (filtering) {
    rows = rows.filter((r) => currentStageNo(r) === stageNo);
  }

  // 進行中／完了のクイック絞り込み（完了＝全8段階が入力済み＝currentStageNo===0）
  if (viewMode === "active") rows = rows.filter((r) => currentStageNo(r) !== 0);
  else if (viewMode === "done") rows = rows.filter((r) => currentStageNo(r) === 0);

  // 品番・品名の検索（日本品番・工場品番・品名・発注NOのいずれかに一致）
  const searching = query !== "";
  if (searching) {
    const needle = query.toLowerCase();
    rows = rows.filter((r) => {
      const hay = String(r.search_text ?? "") + " " + String(r.order_no ?? "");
      return hay.toLowerCase().includes(needle);
    });
  }
  const searchHitQty = rows.reduce((sum, r) => sum + num(r.total_qty), 0);

  return (
    // 発注一覧は横に広い表なので、共通の中央寄せ枠を飛び出して画面の端まで使う
    <div
      className="px-4 lg:px-6"
      style={{ marginLeft: "calc(50% - 50vw)", marginRight: "calc(50% - 50vw)" }}
    >
      <PageHeader
        title="発注一覧"
        action={
          <div className="flex gap-2">
            <a
              href="/orders/print"
              className="inline-flex items-center px-4 py-2 rounded-lg text-sm font-medium text-slate-700 bg-white border border-slate-300 shadow-sm transition-colors hover:bg-slate-50"
            >
              印刷用（管理表）
            </a>
            <a
              href="/orders/export"
              className="inline-flex items-center px-4 py-2 rounded-lg text-sm font-medium text-slate-700 bg-white border border-slate-300 shadow-sm transition-colors hover:bg-slate-50"
            >
              Excelで一括出力
            </a>
            <LinkButton href="/orders/new">＋ 新規発注</LinkButton>
          </div>
        }
      />

      {/* 進行中／完了のクイック絞り込み */}
      <div className="mb-3 flex flex-wrap gap-2">
        {([
          { key: "all", label: "すべて" },
          { key: "active", label: "進行中" },
          { key: "done", label: "完了" },
        ] as const).map((v) => {
          const params = new URLSearchParams();
          if (v.key !== "all") params.set("view", v.key);
          if (query) params.set("q", query);
          if (filtering) params.set("stage", String(stageNo));
          const href = params.toString() ? `/orders?${params.toString()}` : "/orders";
          const on = viewMode === v.key;
          return (
            <Link
              key={v.key}
              href={href}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
                on
                  ? "bg-slate-800 text-white border-slate-800"
                  : "bg-white text-slate-600 border-slate-300 hover:bg-slate-50"
              }`}
            >
              {v.label}
            </Link>
          );
        })}
      </div>

      {/* 品番・品名の検索（ページ全体のかんたん検索） */}
      <form method="get" className="mb-4 flex flex-wrap items-center gap-2">
        {filtering && <input type="hidden" name="stage" value={String(stageNo)} />}
        {viewMode !== "all" && <input type="hidden" name="view" value={viewMode} />}
        <input
          type="text"
          name="q"
          defaultValue={query}
          placeholder="品番・品名で検索（例：6205）"
          className="w-64 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
        <button
          type="submit"
          className="rounded bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
        >
          検索
        </button>
        {searching && (
          <Link
            href={filtering ? `/orders?stage=${stageNo}` : "/orders"}
            className="text-sm text-slate-500 underline hover:text-slate-700"
          >
            検索をクリア
          </Link>
        )}
        <span className="ml-2 text-xs text-slate-400">
          ※ 各列の見出しの「▼」からも、Excelのように並べ替え・絞り込みができます。
        </span>
      </form>

      {searching && (
        <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-sky-200 bg-sky-50 px-4 py-2 text-sm">
          <span className="text-slate-700">
            「<span className="font-medium">{query}</span>」の検索結果：
            <span className="font-bold">{rows.length}件</span>
            {rows.length > 0 && (
              <span className="text-slate-500">（発注数の合計 {qty(searchHitQty)}）</span>
            )}
          </span>
        </div>
      )}

      {filtering && (
        <div className="mb-4 flex items-center justify-between bg-slate-100 border border-slate-200 rounded-lg px-4 py-2 text-sm">
          <span className="text-slate-700">
            <span className="font-medium">
              {stageNo}. {SHORT_BY_NO[stageNo]}
            </span>{" "}
            の段階の発注だけ表示中（{rows.length}件）
          </span>
          <Link href="/orders" className="text-slate-500 underline hover:text-slate-700">
            すべて表示
          </Link>
        </div>
      )}

      {rows.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card">
          <EmptyState>
            {searching
              ? `「${query}」に一致する発注は見つかりませんでした。`
              : filtering
              ? "この段階の発注はありません。"
              : "まだ発注はありません。「＋ 新規発注」から作成してください。"}
          </EmptyState>
        </div>
      ) : (
        <OrdersTable rows={rows} />
      )}

      <p className="mt-3 text-xs text-slate-400">
        ※ 列はExcel管理表と同じ順番です。左の「発注日・PO・PI・データ変更・品番・品名・発注数」は固定、右へスクロールで残りの全項目が見られます。青色のまとまりは出港〜入荷の日付です。品名をクリックすると詳細・各段階の入力に進めます。各列の見出しの「▼」で並べ替え・絞り込みができます。
      </p>
    </div>
  );
}
