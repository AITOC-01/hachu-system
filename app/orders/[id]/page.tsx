import Link from "next/link";
import { notFound } from "next/navigation";
import { getDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { PageHeader, LinkButton } from "@/components/ui";
import { usd, qty, STATUS_LABEL } from "@/lib/format";
import { ORDER_EXTRA_FIELDS, STAGES, stageFilled, stageStatus, resolveProductionStatus, applyProgress } from "@/lib/stages";
import type { StageField } from "@/lib/stages";
import { formatPoDate } from "@/lib/po";
import { itemCbm, type CbmItem } from "@/lib/cbm";
import { APPROVAL_ENABLED } from "@/lib/config";
import { approveOrder, rejectOrder, reopenOrder, duplicateOrder } from "../actions";
import { DeleteOrderButton } from "../DeleteOrderButton";

export const dynamic = "force-dynamic";

type OrderDetail = {
  id: number;
  order_no: string;
  order_date: string;
  status: string;
  shipment: string;
  remarks: string;
  total_usd: number;
  created_by: string;
  created_at: string;
  approved_by: string | null;
  approved_at: string | null;
  reject_reason: string;
  supplier_name: string;
  contact_person: string;
  supplier_address: string;
  supplier_phone: string;
  supplier_fax: string;
  supplier_terms: string;
};

type Item = {
  id: number;
  jp_item_no: string;
  seller_item_no: string;
  name: string;
  quantity: number;
  unit_price_usd: number;
  amount_usd: number;
};

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const orderId = Number(id);
  const db = await getDB();
  const user = await getCurrentUser();

  // 発注と仕入先は別々に取得する（1クエリの列数が D1 の上限100列を超えないように）。
  const orderBase = (await db
    .prepare(`SELECT * FROM orders WHERE id = ?`)
    .bind(orderId)
    .first()) as Record<string, unknown> | null;
  if (!orderBase) notFound();
  applyProgress(orderBase);
  const supplier = (await db
    .prepare(
      `SELECT company_name AS supplier_name, contact_person,
              address AS supplier_address, phone AS supplier_phone, fax AS supplier_fax,
              payment_terms AS supplier_terms
         FROM suppliers WHERE id = ?`
    )
    .bind(orderBase.supplier_id)
    .first()) as Record<string, unknown> | null;
  const order = { ...orderBase, ...(supplier ?? {}) } as unknown as OrderDetail;
  const orderRow = order as unknown as Record<string, unknown>;

  const itemsRes = await db
    .prepare(
      `SELECT oi.*, COALESCE(p.jp_item_no, '') AS jp_item_no,
              COALESCE(p.pack_inner,0) AS pack_inner, COALESCE(p.pack_carton,0) AS pack_carton,
              COALESCE(p.carton_length,0) AS carton_length, COALESCE(p.carton_width,0) AS carton_width,
              COALESCE(p.carton_height,0) AS carton_height
         FROM order_items oi
         LEFT JOIN products p ON p.id = oi.product_id
        WHERE oi.order_id = ?
        ORDER BY oi.line_no`
    )
    .bind(orderId)
    .all();
  const items = (itemsRes.results ?? []) as unknown as Item[];

  // この発注が属する出荷（コンテナ）
  const shipmentInfo = (await db
    .prepare(
      `SELECT sh.id, sh.shipment_no, sh.container_type, sh.departure_port,
              sh.etd_actual, sh.etd_planned, sh.eta_actual, sh.eta_planned, sh.customs_cleared,
              sh.freight_cost, sh.customs_cost, sh.delivery_cost
         FROM shipment_orders so JOIN shipments sh ON sh.id = so.shipment_id
        WHERE so.order_id = ?`
    )
    .bind(orderId)
    .first()) as Record<string, string | number> | null;

  // ── 輸入原価の計算（レート・運賃等の入力があるときだけ表示） ──
  const num = (v: unknown) => {
    const n = Number(String(v ?? "").replace(/,/g, "").trim());
    return Number.isFinite(n) ? n : 0;
  };
  // 実際に払った前金・残金のレートから、実質の為替レートを出す
  // （前金分×前金レート＋残金分×残金レート）÷（前金$＋残金$）
  const pay1Usd = num(orderRow.pay1_usd);
  const pay1Rate = num(orderRow.pay1_rate);
  const pay2Usd = num(orderRow.pay2_usd);
  const pay2Rate = num(orderRow.pay2_rate);
  const paidJpy = pay1Usd * pay1Rate + pay2Usd * pay2Rate;
  const paidUsd = (pay1Rate > 0 ? pay1Usd : 0) + (pay2Rate > 0 ? pay2Usd : 0);
  const fx = paidUsd > 0 ? paidJpy / paidUsd : (pay2Rate > 0 ? pay2Rate : pay1Rate);
  const freight = num(orderRow.freight_cost);
  const customsFee = num(orderRow.customs_fee);
  const deliveryCost = num(orderRow.delivery_cost);
  const dutyJpy = num(orderRow.duty_jpy);
  const orderLevelCostJpy = freight + customsFee + deliveryCost; // 発注に直接入力された費用

  const costBase = items.map((it) => {
    const i = it as unknown as Record<string, unknown>;
    const q = Number(it.quantity || 0);
    const perCarton = num(i.pack_inner) * num(i.pack_carton);
    const cartons = perCarton > 0 ? Math.ceil(q / perCarton) : 0;
    const cbmOne = (num(i.carton_length) * num(i.carton_width) * num(i.carton_height)) / 1_000_000;
    const cbm = cbmOne * cartons;
    const valueUsd = Number(it.unit_price_usd || 0) * q;
    return { it, q, cbm, valueUsd };
  });
  const totalCbm = costBase.reduce((s, r) => s + r.cbm, 0);
  const totalValueUsd = costBase.reduce((s, r) => s + r.valueUsd, 0);
  const byCbm = totalCbm > 0; // CBMが分かるならCBMで配賦、無ければ商品代で配賦

  // 出荷（コンテナ）に属する場合、出荷費用(円)を体積比でこの発注へ按分して足す
  let allocatedShipmentJpy = 0;
  if (shipmentInfo) {
    const shCost = num(shipmentInfo.freight_cost) + num(shipmentInfo.customs_cost) + num(shipmentInfo.delivery_cost);
    if (shCost > 0) {
      const sib = await db
        .prepare(
          `SELECT oi.order_id, oi.quantity, o.total_usd,
                  COALESCE(p.pack_inner,0) AS pack_inner, COALESCE(p.pack_carton,0) AS pack_carton,
                  COALESCE(p.carton_length,0) AS carton_length, COALESCE(p.carton_width,0) AS carton_width,
                  COALESCE(p.carton_height,0) AS carton_height
             FROM shipment_orders so
             JOIN order_items oi ON oi.order_id = so.order_id
             JOIN orders o ON o.id = so.order_id
             LEFT JOIN products p ON p.id = oi.product_id
            WHERE so.shipment_id = ?`
        )
        .bind(shipmentInfo.id)
        .all();
      const rows = (sib.results ?? []) as unknown as (CbmItem & { order_id: number; total_usd: number })[];
      const cbmByO = new Map<number, number>();
      const valByO = new Map<number, number>();
      for (const r of rows) {
        cbmByO.set(r.order_id, (cbmByO.get(r.order_id) ?? 0) + itemCbm(r));
        valByO.set(r.order_id, Number(r.total_usd || 0));
      }
      const shipTotalCbm = [...cbmByO.values()].reduce((s, v) => s + v, 0);
      if (shipTotalCbm > 0) {
        allocatedShipmentJpy = shCost * ((cbmByO.get(orderId) ?? 0) / shipTotalCbm);
      } else {
        const totalVal = [...valByO.values()].reduce((s, v) => s + v, 0);
        allocatedShipmentJpy = totalVal > 0 ? shCost * ((valByO.get(orderId) ?? 0) / totalVal) : 0;
      }
    }
  }

  const costJpyTotal = orderLevelCostJpy + allocatedShipmentJpy; // CBM配賦する費用（発注直接＋出荷按分）
  const hasCostInput = fx > 0 || costJpyTotal > 0 || dutyJpy > 0;
  const costRows = costBase.map((r) => {
    const share = byCbm
      ? (totalCbm > 0 ? r.cbm / totalCbm : 0)
      : (totalValueUsd > 0 ? r.valueUsd / totalValueUsd : 1 / Math.max(costBase.length, 1));
    const valueShare = totalValueUsd > 0 ? r.valueUsd / totalValueUsd : share;
    const goodsJpy = r.valueUsd * fx;
    const allocJpy = costJpyTotal * share; // 運賃・通関・配送
    const dutyShareJpy = dutyJpy * valueShare; // 関税は商品代の割合で配賦
    const landedJpy = goodsJpy + allocJpy + dutyShareJpy;
    const perUnit = r.q > 0 ? landedJpy / r.q : 0;
    return { it: r.it, q: r.q, goodsJpy, allocJpy, dutyShareJpy, landedJpy, perUnit };
  });
  const landedTotal = costRows.reduce((s, r) => s + r.landedJpy, 0);
  const jpy = (n: number) => "¥" + Math.round(n).toLocaleString("en-US");

  const st = STATUS_LABEL[order.status] ?? STATUS_LABEL.pending;
  const approve = approveOrder.bind(null, orderId);
  const reject = rejectOrder.bind(null, orderId);
  const reopen = reopenOrder.bind(null, orderId);

  // 進捗ステップ（①発注＋②〜⑧）。入力済み=done、最初の未入力=current、以降=upcoming
  const stage1Filled = stageFilled(
    { no: 1, id: "order", short: "発注", title: "", summary: "", fields: ORDER_EXTRA_FIELDS },
    orderRow
  );
  const rawSteps = [
    { no: 1, short: "発注", title: "発注", filled: stage1Filled },
    ...STAGES.map((s) => ({ no: s.no, short: s.short, title: s.title, filled: stageFilled(s, orderRow) })),
  ];
  const currentNo = rawSteps.find((s) => !s.filled)?.no ?? 0; // 0 = すべて入力済み
  const steps = rawSteps.map((s) => ({
    ...s,
    state: s.filled ? "done" : s.no === currentNo ? "current" : "upcoming",
  })) as { no: number; short: string; title: string; state: "done" | "current" | "upcoming" }[];
  const doneCount = rawSteps.filter((s) => s.filled).length;

  // 「各段階の記録」に①発注も表示する（発注先・不良品内容確認・包装データ）
  const stage1Record = {
    no: 1,
    id: "order",
    short: "発注",
    title: "発注",
    summary: "",
    fields: [
      ...ORDER_EXTRA_FIELDS,
      { key: "dc_color", label: "化粧箱変更", type: "check" as const, checkedLabel: "あり", pkgOnly: true },
      { key: "dc_carton", label: "カートン変更", type: "check" as const, checkedLabel: "あり", pkgOnly: true },
      { key: "dc_manual", label: "取説変更", type: "check" as const, checkedLabel: "あり", pkgOnly: true },
      { key: "dc_other", label: "その他変更", type: "check" as const, checkedLabel: "あり", pkgOnly: true },
      { key: "data_submit_date", label: "データ提出日（工場への指示日）", alertEmpty: true, pkgOnly: true },
      { key: "data_change", label: "変更メモ", pkgOnly: true },
    ] as StageField[],
  };
  // 包装データに変更があるか（詳細の①発注で、変更なしのときは包装の詳細を出さない）
  const pkgChanged =
    ["dc_color", "dc_carton", "dc_manual", "dc_other"].some(
      (k) => String(orderRow[k] ?? "") === "1"
    ) ||
    String(orderRow["data_change"] ?? "").trim() !== "" ||
    String(orderRow["data_submit_date"] ?? "").trim() !== "";
  const recordStages = [stage1Record, ...STAGES];

  return (
    <div>
      <PageHeader
        title={`発注 ${order.order_no}`}
        action={
          <div className="flex gap-2">
            <LinkButton href={`/orders/${orderId}/edit`} variant="secondary">発注を編集</LinkButton>
            <form action={duplicateOrder.bind(null, orderId)}>
              <button
                type="submit"
                className="inline-flex items-center px-4 py-2 rounded-lg text-sm font-medium text-slate-700 bg-white border border-slate-300 shadow-sm transition-colors hover:bg-slate-50"
              >
                複製して新規作成
              </button>
            </form>
            <LinkButton href="/orders" variant="secondary">一覧へ戻る</LinkButton>
          </div>
        }
      />

      {/* 出荷（コンテナ）に紐づいている場合の案内 */}
      {shipmentInfo && (
        <div className="mb-4 bg-sky-50 border border-sky-200 rounded-lg p-4 text-sm">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="text-slate-700">
              この発注は出荷{" "}
              <Link href={`/shipments/${shipmentInfo.id}`} className="font-semibold text-sky-700 hover:underline">
                {shipmentInfo.shipment_no || `#${shipmentInfo.id}`}
              </Link>{" "}
              （{shipmentInfo.container_type}）に含まれています。
            </span>
            {shipmentInfo.departure_port && <span className="text-slate-500">出港地：{shipmentInfo.departure_port}</span>}
            {(shipmentInfo.etd_actual || shipmentInfo.etd_planned) && (
              <span className="text-slate-500">出港：{shipmentInfo.etd_actual || `${shipmentInfo.etd_planned}（予定）`}</span>
            )}
            {(shipmentInfo.eta_actual || shipmentInfo.eta_planned) && (
              <span className="text-slate-500">入港：{shipmentInfo.eta_actual || `${shipmentInfo.eta_planned}（予定）`}</span>
            )}
            <span className="text-xs text-slate-400">船積み・通関の情報は出荷でまとめて管理します。</span>
          </div>
        </div>
      )}

      {/* 承認パネル（申請・承認がオンのときだけ） */}
      {APPROVAL_ENABLED && order.status === "pending" && user.isApprover && (
        <div className="mb-4 bg-amber-50 border border-amber-200 rounded-lg p-5">
          <h2 className="text-sm font-bold text-amber-900 mb-3">承認の操作（あなたは承認者です）</h2>
          <div className="flex flex-wrap items-start gap-4">
            <form action={approve}>
              <button type="submit" className="px-5 py-2 rounded text-sm font-medium bg-green-600 text-white hover:bg-green-500">
                承認する
              </button>
            </form>
            <form action={reject} className="flex items-end gap-2">
              <label className="block">
                <span className="block text-xs text-slate-600 mb-1">差し戻しの理由（任意）</span>
                <input name="reason" className="w-64 rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="例: 数量を再確認してください" />
              </label>
              <button type="submit" className="px-4 py-2 rounded-lg text-sm font-medium bg-red-600 text-white hover:bg-red-500">
                差し戻す
              </button>
            </form>
          </div>
        </div>
      )}

      {APPROVAL_ENABLED && order.status === "pending" && !user.isApprover && (
        <div className="mb-4 bg-slate-50 border border-slate-200 rounded-lg p-4 text-sm text-slate-600">
          この発注は承認待ちです。承認者による確認をお待ちください。
        </div>
      )}

      {APPROVAL_ENABLED && order.status === "approved" && (
        <div className="mb-4 bg-green-50 border border-green-200 rounded-lg p-4 text-sm text-green-800">
          この発注は <strong>承認済み</strong> です。（承認者: {order.approved_by} ／ {order.approved_at}）
        </div>
      )}

      {APPROVAL_ENABLED && order.status === "rejected" && (
        <div className="mb-4 bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-800">
          <div>この発注は <strong>差し戻し</strong> されました。（{order.approved_by} ／ {order.approved_at}）</div>
          {order.reject_reason && <div className="mt-1">理由: {order.reject_reason}</div>}
          <form action={reopen} className="mt-2">
            <button type="submit" className="text-xs underline text-red-700">もう一度「申請中」に戻す</button>
          </form>
        </div>
      )}

      {/* 輸入の進捗（全体の流れ） */}
      <div className="mb-5 bg-white rounded-2xl border border-slate-200/70 shadow-card p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <SectionTitle>輸入の進捗</SectionTitle>
            <span className="text-xs text-slate-400">
              <span className="font-bold text-slate-600">{doneCount}</span> / {rawSteps.length} 段階
            </span>
          </div>
          <LinkButton href={`/orders/${orderId}/progress`} variant="secondary">
            進捗を入力・更新する
          </LinkButton>
        </div>
        <ol className="flex flex-wrap items-center gap-x-1 gap-y-2">
          {steps.map((s, i) => (
            <li key={s.no} className="flex items-center">
              <StageStep no={s.no} short={s.short} title={s.title} state={s.state} />
              {i < steps.length - 1 && (
                <span className={`mx-1 h-px w-4 ${s.state === "done" ? "bg-emerald-300" : "bg-slate-200"}`} />
              )}
            </li>
          ))}
        </ol>
      </div>

      <div className="grid md:grid-cols-2 gap-5 mb-5">
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-6">
          <SectionTitle>発注情報</SectionTitle>
          <dl className="mt-4 text-sm divide-y divide-slate-100">
            <Row label="NO." value={order.order_no} />
            <Row label="DATE" value={formatPoDate(order.order_date)} />
            {APPROVAL_ENABLED && (
              <Row label="状態" value={<span className={`inline-block px-2 py-0.5 rounded text-xs ${st.className}`}>{st.label}</span>} />
            )}
            <Row label="SHIPMENT" value={order.shipment || "—"} />
            <Row label="REMARKS" value={order.remarks || "—"} />
            <Row label="申請者" value={order.created_by} />
          </dl>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-6">
          <SectionTitle>仕入先（売主）</SectionTitle>
          <dl className="mt-4 text-sm divide-y divide-slate-100">
            <Row label="社名" value={order.supplier_name} />
            <Row label="担当者" value={order.contact_person || "—"} />
            <Row label="住所" value={order.supplier_address || "—"} />
            <Row label="電話" value={order.supplier_phone || "—"} />
            <Row label="ファクス" value={order.supplier_fax || "—"} />
            <Row label="前金条件" value={order.supplier_terms || "未設定"} />
          </dl>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-left">
            <tr>
              <th className="px-4 py-2 font-medium">日本品番</th>
              <th className="px-4 py-2 font-medium">品名</th>
              <th className="px-4 py-2 font-medium text-right">数量</th>
              <th className="px-4 py-2 font-medium text-right">単価(USD)</th>
              <th className="px-4 py-2 font-medium text-right">金額</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.id} className="border-t border-slate-100">
                <td className="px-4 py-2 font-semibold text-slate-800">{it.jp_item_no || "—"}</td>
                <td className="px-4 py-2 text-slate-800">{it.name}</td>
                <td className="px-4 py-2 text-right text-slate-700">{qty(it.quantity)}</td>
                <td className="px-4 py-2 text-right text-slate-600">{usd(it.unit_price_usd)}</td>
                <td className="px-4 py-2 text-right font-medium text-slate-800">{usd(it.amount_usd)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-200 bg-slate-50">
              <td colSpan={4} className="px-4 py-3 text-right font-bold text-slate-700">合計</td>
              <td className="px-4 py-3 text-right font-bold text-slate-900">{usd(order.total_usd)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* 各段階の入力内容 */}
      <div className="mt-5 bg-white rounded-2xl border border-slate-200/70 shadow-card p-6">
        <div className="flex items-center justify-between mb-4">
          <SectionTitle>各段階の記録</SectionTitle>
          <LinkButton href={`/orders/${orderId}/progress`} variant="secondary">入力・更新</LinkButton>
        </div>
        <div className="space-y-3">
          {recordStages.map((s) => {
            const status = stageStatus(s, orderRow); // done / progress / empty
            const box =
              status === "done"
                ? "border-slate-200/70 bg-slate-50/60"
                : status === "progress"
                ? "border-amber-200/70 bg-amber-50/40"
                : "border-slate-200/50 bg-white";
            const numBg =
              status === "done"
                ? "bg-gradient-to-br from-indigo-500 to-indigo-700"
                : status === "progress"
                ? "bg-gradient-to-br from-amber-400 to-amber-600"
                : "bg-slate-300";
            const badge =
              status === "done"
                ? { cls: "bg-emerald-50 text-emerald-700", text: "入力済み" }
                : status === "progress"
                ? { cls: "bg-amber-100 text-amber-700", text: "対応中" }
                : { cls: "bg-slate-100 text-slate-400", text: "未入力" };
            return (
              <div
                key={s.id}
                className={`rounded-xl border p-4 transition-colors ${box}`}
              >
                <div className="flex items-center gap-2.5 mb-3">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold text-white ${numBg}`}
                  >
                    {s.no}
                  </span>
                  <h3 className="text-sm font-bold text-slate-700">{s.title}</h3>
                  <span className={`ml-auto text-[11px] px-2 py-0.5 rounded-full font-medium ${badge.cls}`}>
                    {badge.text}
                  </span>
                </div>
                <dl className="grid sm:grid-cols-2 gap-x-8 gap-y-2 text-sm">
                  {s.fields.map((f) => {
                    let raw = String(orderRow[f.key] ?? "");
                    // 出荷前 量産画像確認：完成日が入っていれば「済」と表示（再確認→やり直し完了）
                    if (
                      f.key === "sample_check" &&
                      raw === "再確認要" &&
                      String(orderRow["sample_done_date"] ?? "").trim() !== ""
                    )
                      raw = "済";
                    // 生産状況：ステージ4（再確認要・やり直し完成日）とも連動して表示
                    if (f.key === "production_status") raw = resolveProductionStatus(orderRow);
                    const has = f.type === "check" ? raw === "1" : raw.trim() !== "";
                    // 包装データ関連（pkgOnly）は、変更なしのときは出さない
                    if ((f as { pkgOnly?: boolean }).pkgOnly && !pkgChanged) return null;
                    // showWhen の条件を満たすか
                    const condMet =
                      !f.showWhen ||
                      (f.showWhen.in
                        ? f.showWhen.in.includes(String(orderRow[f.showWhen.field] ?? ""))
                        : String(orderRow[f.showWhen.field] ?? "") === f.showWhen.equals);
                    // 空の showWhen 項目は、必須かつ条件を満たすときだけ赤で表示。それ以外は省略
                    if (f.showWhen && !has && !(condMet && f.required)) return null;
                    // 提出・入力が必要なのに未入力なら赤で警告
                    //（alertEmpty＝データ提出日／required＝添付個口・再確認時の各項目 など）
                    const requiredEmpty = !has && !!f.required && condMet;
                    const alertEmpty = !has && ((f as { alertEmpty?: boolean }).alertEmpty || requiredEmpty);
                    const emptyMsg = "● 未提出";
                    // 金額欄（前金$・残金$）は「4,899.00」の形にそろえる
                    const isMoney = f.key === "pay1_usd" || f.key === "pay2_usd";
                    const moneyShown =
                      isMoney && has
                        ? (() => {
                            const n = Number(raw.replace(/,/g, ""));
                            return Number.isFinite(n)
                              ? n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                              : raw;
                          })()
                        : null;
                    const checkedLabel = (f as { checkedLabel?: string }).checkedLabel ?? "済";
                    const shown =
                      f.type === "check" ? (has ? checkedLabel : "—") : moneyShown ?? (raw || "—");
                    return (
                      <div key={f.key} className="flex gap-3 items-baseline">
                        <dt className={`w-36 shrink-0 ${alertEmpty ? "text-red-600 font-medium" : "text-slate-400"}`}>{f.label}</dt>
                        <dd
                          className={
                            alertEmpty
                              ? "text-red-600 font-bold"
                              : has
                              ? "text-slate-800 font-medium"
                              : "text-slate-300"
                          }
                        >
                          {f.type === "check" && has && <span className="text-emerald-600">✓ </span>}
                          {alertEmpty ? emptyMsg : shown}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </div>
            );
          })}
        </div>
      </div>

      {/* 輸入原価（レート・運賃等が入力されているとき） */}
      {hasCostInput && (
        <div className="mt-5 bg-white rounded-2xl border border-slate-200/70 shadow-card p-6">
          <SectionTitle>輸入原価（1個あたり）</SectionTitle>
          <div className="mt-2 mb-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
            <span>実質レート：{fx > 0 ? `1$=¥${(Math.round(fx * 100) / 100).toLocaleString("en-US")}` : "未入力"}</span>
            <span>海上運賃：{jpy(freight)}</span>
            <span>通関費用：{jpy(customsFee)}</span>
            <span>国内配送費：{jpy(deliveryCost)}</span>
            <span>関税：{jpy(dutyJpy)}</span>
            {allocatedShipmentJpy > 0 && (
              <span className="text-sky-700">出荷費用の按分：{jpy(allocatedShipmentJpy)}（出荷{shipmentInfo?.shipment_no || ""}の費用を体積で配分）</span>
            )}
            <span>配賦基準：{byCbm ? "体積(CBM)" : "商品代"}</span>
          </div>
          {fx <= 0 && (
            <p className="text-xs text-amber-700 mb-2">
              ※ 前金レート・残金レートが未入力のため、商品代が円に換算されていません。⑥で前金/残金のレートを入れると正しく合算します。
            </p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-slate-500 text-left border-b border-slate-200">
                <tr>
                  <th className="py-2 pr-2 font-medium">商品</th>
                  <th className="py-2 px-2 font-medium text-right">数量</th>
                  <th className="py-2 px-2 font-medium text-right">商品代</th>
                  <th className="py-2 px-2 font-medium text-right">運賃・通関・配送</th>
                  <th className="py-2 px-2 font-medium text-right">関税</th>
                  <th className="py-2 px-2 font-medium text-right">原価合計</th>
                  <th className="py-2 pl-2 font-medium text-right">1個あたり</th>
                </tr>
              </thead>
              <tbody>
                {costRows.map((r, i) => (
                  <tr key={i} className="border-b border-slate-100">
                    <td className="py-2 pr-2 text-slate-700">{r.it.name}</td>
                    <td className="py-2 px-2 text-right text-slate-600 tabular-nums">{qty(r.q)}</td>
                    <td className="py-2 px-2 text-right text-slate-600 tabular-nums">{jpy(r.goodsJpy)}</td>
                    <td className="py-2 px-2 text-right text-slate-600 tabular-nums">{jpy(r.allocJpy)}</td>
                    <td className="py-2 px-2 text-right text-slate-600 tabular-nums">{jpy(r.dutyShareJpy)}</td>
                    <td className="py-2 px-2 text-right text-slate-800 font-medium tabular-nums">{jpy(r.landedJpy)}</td>
                    <td className="py-2 pl-2 text-right text-indigo-700 font-bold tabular-nums">{jpy(r.perUnit)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200">
                  <td colSpan={5} className="py-2 pr-2 text-right font-medium text-slate-600">輸入原価 合計</td>
                  <td className="py-2 px-2 text-right font-bold text-slate-900 tabular-nums">{jpy(landedTotal)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            運賃・通関・配送費は{byCbm ? "各商品の体積（CBM）" : "商品代"}の割合で、関税は商品代の割合で各商品に振り分けています。
          </p>
        </div>
      )}

      {/* 注文書の出力 */}
      <div className="mt-5 bg-white rounded-2xl border border-slate-200/70 shadow-card p-6">
        <SectionTitle>英語の注文書（PURCHASE ORDER）</SectionTitle>
        <div className="mb-3" />
        {APPROVAL_ENABLED && order.status !== "approved" && (
          <p className="text-xs text-amber-700 mb-3">
            ※ この発注はまだ承認されていません。承認後に送付することをおすすめします（今でも確認用に開けます）。
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <LinkButton href={`/orders/${orderId}/po`}>注文書を開く（PDF/印刷）</LinkButton>
          <a
            href={`/orders/${orderId}/excel`}
            className="inline-flex items-center px-4 py-2 rounded-lg text-sm font-medium bg-white text-slate-700 border border-slate-300 hover:bg-slate-50"
          >
            Excelでダウンロード
          </a>
        </div>
      </div>

      {/* この発注を削除 */}
      <div className="mt-5 bg-white rounded-2xl border border-red-200/70 shadow-card p-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-red-700 mb-2">
          <span className="h-4 w-1 rounded-full bg-red-500" />
          この発注を削除
        </h2>
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm text-slate-500">
            削除すると、この発注の記録と各段階の入力内容がすべて消え、
            <span className="font-medium">元に戻せません</span>。
          </p>
          <DeleteOrderButton id={orderId} orderNo={order.order_no} />
        </div>
      </div>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="flex items-center gap-2 text-sm font-bold text-slate-700">
      <span className="h-4 w-1 rounded-full bg-gradient-to-b from-indigo-400 to-indigo-600" />
      {children}
    </h2>
  );
}

function StageStep({
  no,
  short,
  title,
  state,
}: {
  no: number;
  short: string;
  title: string;
  state: "done" | "current" | "upcoming";
}) {
  const box =
    state === "done"
      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
      : state === "current"
      ? "bg-indigo-600 text-white border-indigo-600 shadow-sm ring-2 ring-indigo-200"
      : "bg-white text-slate-400 border-slate-200";
  const circle =
    state === "done"
      ? "bg-emerald-500 text-white"
      : state === "current"
      ? "bg-white/25 text-white"
      : "bg-slate-100 text-slate-400";
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border ${box}`}
    >
      <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${circle}`}>
        {state === "done" ? "✓" : no}
      </span>
      {short}
    </span>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex gap-3 py-1.5">
      <dt className="w-24 shrink-0 text-slate-400">{label}</dt>
      <dd className="text-slate-800">{value}</dd>
    </div>
  );
}
