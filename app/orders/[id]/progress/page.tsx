import { notFound } from "next/navigation";
import { getDB } from "@/lib/db";
import { PageHeader, LinkButton, SubmitButton } from "@/components/ui";
import { ORDER_EXTRA_FIELDS, STAGES, applyProgress } from "@/lib/stages";
import { saveStages } from "../../actions";
import StageCard from "./StageCard";
import PackagingDataCard from "./PackagingDataCard";

export const dynamic = "force-dynamic";

export default async function ProgressEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const orderId = Number(id);
  const db = await getDB();

  // 発注と仕入先は別々に取得（1クエリの列数が D1 の上限100列を超えないように）。
  const orderBase = (await db
    .prepare(`SELECT * FROM orders WHERE id = ?`)
    .bind(orderId)
    .first()) as Record<string, unknown> | null;
  if (!orderBase) notFound();
  applyProgress(orderBase);
  const sup = (await db
    .prepare(
      `SELECT payment_terms AS supplier_terms, company_name AS supplier_name, trade_terms AS supplier_trade_terms
         FROM suppliers WHERE id = ?`
    )
    .bind(orderBase.supplier_id)
    .first()) as Record<string, unknown> | null;
  const order = { ...orderBase, ...(sup ?? {}) };

  // 選択肢マスタ（通関業者・フォワーダー・出港地）を category ごとにまとめる
  const optRes = await db
    .prepare(`SELECT category, label FROM select_options ORDER BY category, sort_order, id`)
    .all();
  const dynamicOptions: Record<string, string[]> = {};
  for (const o of (optRes.results ?? []) as unknown as { category: string; label: string }[]) {
    (dynamicOptions[o.category] ??= []).push(o.label);
  }

  // この発注に含まれる商品（どの商品の進捗かが分かるように上部に表示）
  const itemsRes = await db
    .prepare(
      `SELECT p.jp_item_no, p.name, p.image_data, oi.quantity, p.pack_inner, p.pack_carton
         FROM order_items oi
         JOIN products p ON p.id = oi.product_id
        WHERE oi.order_id = ?
        ORDER BY oi.id`
    )
    .bind(orderId)
    .all();
  const items = (itemsRes.results ?? []) as unknown as {
    jp_item_no: string;
    name: string;
    image_data: string | null;
    quantity: number;
    pack_inner: number;
    pack_carton: number;
  }[];

  // 個口（総個口数）の既定値：各商品の「注文数 ÷ 1カートン入数(pack_inner×pack_carton)」を切り上げて合計。
  // 入数が未設定（0）の商品は計算できないので除く。全商品で計算できないときは空（手入力）。
  let cartonTotal = 0;
  let cartonCalcOk = items.length > 0;
  for (const it of items) {
    const perCarton = Number(it.pack_inner || 0) * Number(it.pack_carton || 0);
    if (perCarton > 0) cartonTotal += Math.ceil(Number(it.quantity || 0) / perCarton);
    else cartonCalcOk = false;
  }
  const packagesDefault = cartonCalcOk && cartonTotal > 0 ? String(cartonTotal) : "";
  // 1カートンの入数(pcs)。全商品で同じときだけ使う（個口・添付個口の「= N pcs」表示用）。
  const perCartons = items.map((it) => Number(it.pack_inner || 0) * Number(it.pack_carton || 0));
  const perCarton =
    perCartons.length > 0 && perCartons.every((v) => v > 0 && v === perCartons[0]) ? perCartons[0] : 0;

  const save = saveStages.bind(null, orderId);
  const supplierTerms = String(order.supplier_terms ?? "");
  // 出港地の既定値：仕入先の貿易条件（例「FOB SHENZHEN」）から先頭の「FOB 」を除いた港名（例「SHENZHEN」）。
  // 未入力のときだけ初期表示に使い、違う港のときは手で直せる。
  const departurePortDefault = String(order.supplier_trade_terms ?? "")
    .replace(/^\s*FOB\s+/i, "")
    .trim();
  // 残金区分の既定値：前金区分（未入力なら仕入先の前金条件）が「前金30%」なら「残金70%」を初期値にする。
  const effectivePay1 = String(order.pay1_pct ?? "") || supplierTerms;
  const pay2FullDefault = effectivePay1 === "前金30%" ? "残金70%" : "";
  // 前金$の既定値：「注文合計 × 30%」を切り上げた整数（例 4898.88→4899）。
  // 前金区分が「前金30%」で前金$が未入力のときに使う（初期表示＋その場で30%に切替えたとき）。手で直せる。
  const totalUsd = Number(order.total_usd ?? 0);
  // 金額を「4,899.00」の形（3桁区切り＋小数2桁）にする
  const fmtMoney = (n: number) =>
    n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  // 前金$：注文合計 × 30% を切り上げた整数。残金$：合計 − 前金（前金＋残金＝合計になる）。
  const depositInt = totalUsd > 0 ? Math.ceil(totalUsd * 0.3) : 0;
  const pay1AmountDefault = totalUsd > 0 ? fmtMoney(depositInt) : "";
  const pay2AmountDefault = totalUsd > 0 ? fmtMoney(totalUsd - depositInt) : "";

  // 「今日の日付」(YYYY-MM-DD)。PO送付など未入力の日付の初期値に使う。
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  // 「不良品内容確認」の期間の既定値を計算する。
  // 期間 = 同じ仕入先への「前回の発注日」〜「今回の発注日の前日」。表記は YYMMDD-YYMMDD（例：260101-261208）。
  // 前回発注が無い（その仕入先への初回）ときは空（＝チェックしても自動では入らない）。
  const thisOrderDate = String(order.order_date ?? "");
  const prevOrder = (await db
    .prepare(
      `SELECT order_date FROM orders
        WHERE supplier_id = ? AND order_date < ? AND id <> ?
        ORDER BY order_date DESC, id DESC LIMIT 1`
    )
    .bind(order.supplier_id, thisOrderDate, orderId)
    .first()) as { order_date?: string } | null;

  // "YYYY-MM-DD" → "YYMMDD"
  const toYYMMDD = (d: string) => {
    const m = d.match(/(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[1].slice(2) + m[2] + m[3] : "";
  };
  // "YYYY-MM-DD" の前日を "YYYY-MM-DD" で返す
  const prevDay = (d: string) => {
    const m = d.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return "";
    const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    dt.setUTCDate(dt.getUTCDate() - 1);
    const y = dt.getUTCFullYear();
    const mo = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const da = String(dt.getUTCDate()).padStart(2, "0");
    return `${y}-${mo}-${da}`;
  };
  const prevDate = String(prevOrder?.order_date ?? "");
  const defectPeriodDefault =
    prevDate && thisOrderDate
      ? `${toYYMMDD(prevDate)}-${toYYMMDD(prevDay(thisOrderDate))}`
      : "";

  return (
    <div>
      {/* 上部（タイトル・説明・この発注の商品）は下にスクロールしても常に見えるよう画面上部に固定する。
          上の共通ヘッダー（高さ88px）のすぐ下に貼り付ける（top:88）。 */}
      <div
        className="sticky z-30 pb-3 border-b border-slate-200 shadow-sm"
        style={{ top: 88, backgroundColor: "#f5f6f8" }}
      >
        <PageHeader
          title={`進捗の入力 ${String(order.order_no)}`}
          action={<LinkButton href={`/orders/${orderId}`} variant="secondary">発注へ戻る</LinkButton>}
        />

        <p className="text-sm text-slate-500 mb-4">
          輸入の各段階の状況を入力します。分かるところだけ埋めればOKです（空欄のままでも保存できます）。
        </p>

        {/* この発注の商品（どの商品の進捗かが分かるように） */}
        <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="text-xs font-medium text-slate-500 mb-2">
          この発注の商品（仕入先：{String(order.supplier_name ?? "—")}）
        </div>
        <div className="space-y-2">
          {items.length === 0 ? (
            <div className="text-sm text-slate-400">商品がありません。</div>
          ) : (
            items.map((it, i) => (
              <div key={i} className="flex items-center gap-3">
                {it.image_data ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={it.image_data}
                    alt=""
                    style={{ width: 44, height: 44 }}
                    className="rounded border border-slate-200 object-contain bg-white"
                  />
                ) : (
                  <div
                    style={{ width: 44, height: 44 }}
                    className="rounded border border-dashed border-slate-200 bg-slate-50"
                  />
                )}
                <div className="min-w-0">
                  <span className="font-semibold text-slate-800">{it.jp_item_no || "—"}</span>
                  <span className="ml-2 text-slate-700">{it.name}</span>
                </div>
                <span className="ml-auto whitespace-nowrap text-sm text-slate-600">
                  {it.quantity.toLocaleString("en-US")} 個
                </span>
              </div>
            ))
          )}
        </div>
        </div>
      </div>

      <form action={save} className="space-y-4 mt-4">
        {/* 第1段階：発注の追加情報（発注先） */}
        <StageCard
          no={1}
          title="発注"
          fields={ORDER_EXTRA_FIELDS}
          order={order}
          supplierTerms={supplierTerms}
          today={today}
          defectPeriodDefault={defectPeriodDefault}
          packagesDefault={packagesDefault}
          perCarton={perCarton}
        />

        {/* 包装データ（新規発注ページと同じ） */}
        <PackagingDataCard
          defaultColor={String(order.dc_color ?? "") === "1"}
          defaultCarton={String(order.dc_carton ?? "") === "1"}
          defaultManual={String(order.dc_manual ?? "") === "1"}
          defaultOther={String(order.dc_other ?? "") === "1"}
          defaultMemo={String(order.data_change ?? "")}
          defaultSubmitDate={String(order.data_submit_date ?? "")}
        />

        {/* 第2段階以降 */}
        {STAGES.map((s) => (
          <StageCard
            key={s.id}
            no={s.no}
            title={s.title}
            fields={s.fields}
            order={order}
            supplierTerms={supplierTerms}
            today={today}
            departurePortDefault={departurePortDefault}
            pay2FullDefault={pay2FullDefault}
            pay1AmountDefault={pay1AmountDefault}
            pay2AmountDefault={pay2AmountDefault}
            dynamicOptions={dynamicOptions}
            titleSuffixWhen={s.titleSuffixWhen}
          />
        ))}

        <div className="flex gap-3 sticky bottom-0 bg-slate-50/90 backdrop-blur py-3 border-t border-slate-200">
          <SubmitButton>保存する</SubmitButton>
          <LinkButton href={`/orders/${orderId}`} variant="secondary">キャンセル</LinkButton>
        </div>
      </form>
    </div>
  );
}
