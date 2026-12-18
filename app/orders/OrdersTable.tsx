"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { usd, qty, splitItemName, excelDate } from "@/lib/format";
import { currentStageNo, STAGE_SHORTS } from "@/lib/stages";
import StageTooltip from "./StageTooltip";
import { DeleteOrderButton } from "./DeleteOrderButton";

const SHORT_BY_NO: Record<number, string> = Object.fromEntries(
  STAGE_SHORTS.map((s) => [s.no, s.short])
);

type Row = Record<string, unknown>;
type Parsed = { code: string; name: string; perBox: string };

function v(x: unknown): string {
  const s = String(x ?? "").trim();
  return s || "—";
}
function num(x: unknown): number {
  return Number(x ?? 0);
}
function d(x: unknown): string {
  return excelDate(x) || "—";
}

const SUB_CHIP_CLASS = "inline-block mt-0.5 px-1.5 py-px rounded text-[10px] font-medium";
const SUB_CHIP_STYLE: CSSProperties = { backgroundColor: "#f1f5f9", color: "#475569" };

type Badge = { label: string; bg: string; fg: string };
const PI_BADGE: Record<string, Badge> = {
  taishougai: { label: "対象外", bg: "#f1f5f9", fg: "#64748b" },
  po_machi: { label: "PO待ち", bg: "#f1f5f9", fg: "#64748b" },
  po_soufu: { label: "PO送付", bg: "#f1f5f9", fg: "#475569" },
  po_sign: { label: "PO署名受領", bg: "#fef3c7", fg: "#92400e" },
  pi_juryo: { label: "PI受領", bg: "#fef3c7", fg: "#92400e" },
  henso: { label: "返送済", bg: "#e0f2fe", fg: "#075985" },
  kanryo: { label: "完了", bg: "#dcfce7", fg: "#166534" },
};
function piBadge(r: Row): Badge {
  if (String(r.no_po_pi) === "1") return PI_BADGE.taishougai;
  if (String(r.remit_slip) === "1") return PI_BADGE.kanryo;
  if (String(r.pi_returned_date ?? "").trim()) return PI_BADGE.henso;
  if (String(r.pi_received_date ?? "").trim()) return PI_BADGE.pi_juryo;
  if (String(r.po_signed_date ?? "").trim()) return PI_BADGE.po_sign;
  if (String(r.po_sent_date ?? "").trim()) return PI_BADGE.po_soufu;
  return PI_BADGE.po_machi;
}
function dataChangeInfo(r: Row): { has: boolean; cats: string[]; note: string } {
  const cats: string[] = [];
  if (String(r.dc_color) === "1") cats.push("化粧箱");
  if (String(r.dc_carton) === "1") cats.push("カートン");
  if (String(r.dc_manual) === "1") cats.push("取説");
  if (String(r.dc_other) === "1") cats.push("その他");
  const note = String(r.data_change ?? "").trim();
  return { has: cats.length > 0 || note !== "", cats, note };
}
// 関税：なし/あり＋金額。あり（5%）のように表示
function dutyText(r: Row): string {
  const duty = String(r.customs_duty ?? "").trim();
  const amt = String(r.customs_duty_amount ?? "").trim();
  if (duty === "あり") return amt ? `あり（${amt}）` : "あり";
  return duty || "—";
}
function piTooltip(r: Row): string {
  if (String(r.no_po_pi) === "1") return "PO・PIなし（対象外の工場）";
  const ck = (x: unknown) => (String(x) === "1" ? "済" : "—");
  return [
    `PO送付: ${d(r.po_sent_date)}`,
    `PO署名受領: ${d(r.po_signed_date)}`,
    `PI番号: ${v(r.pi)}`,
    `PI受領: ${d(r.pi_received_date)}`,
    `PI署名返送: ${d(r.pi_returned_date)}`,
    `送金水単: ${ck(r.remit_slip)}`,
    `前金区分: ${v(r.pay1_pct)}`,
  ].join("\n");
}

// 列の定義。text = 並べ替え・絞り込み・チェックリストに使う「素の文字」。
// sort = 並べ替え用の値（日付はISO、数値は数）。無ければ text を使う。
type Col = {
  key: string;
  label: string;
  w?: number;
  align?: "right";
  frozen?: boolean;
  ship?: boolean;
  groupStart?: boolean;
  groupEnd?: boolean;
  highlight?: boolean;
  noFilter?: boolean; // 「削除」列など、絞り込み・並べ替えをしない
  text?: (r: Row, p: Parsed) => string;
  sort?: (r: Row, p: Parsed) => string | number;
  cell: (r: Row, p: Parsed) => ReactNode;
};

const COLS: Col[] = [
  // ===== 左に固定する列 =====
  {
    key: "order_date",
    label: "発注日",
    w: 90,
    frozen: true,
    text: (r) => d(r.order_date),
    sort: (r) => String(r.order_date ?? ""),
    cell: (r) => d(r.order_date),
  },
  {
    key: "po_pi",
    label: "PO・PI",
    w: 84,
    frozen: true,
    text: (r) => piBadge(r).label,
    cell: (r) => {
      const b = piBadge(r);
      const taishougai = String(r.no_po_pi) === "1";
      return (
        <div className="leading-tight" title={piTooltip(r)}>
          {!taishougai && (
            <Link href={`/orders/${r.id}`} className="block text-slate-700 hover:underline">
              {v(r.pi)}
            </Link>
          )}
          <span
            className="inline-block mt-0.5 px-1.5 py-px rounded text-[10px] font-medium"
            style={{ backgroundColor: b.bg, color: b.fg }}
          >
            {b.label}
          </span>
        </div>
      );
    },
  },
  {
    key: "data_change",
    label: "データ変更",
    w: 92,
    frozen: true,
    text: (r) => {
      const { has, cats } = dataChangeInfo(r);
      if (!has) return "なし";
      return cats.length ? `あり（${cats.join("・")}）` : "あり";
    },
    cell: (r) => {
      const { has, cats, note } = dataChangeInfo(r);
      if (!has) return <span className="text-slate-300">なし</span>;
      const tip = [cats.length ? `変更: ${cats.join("・")}` : "", note ? `メモ: ${note}` : ""]
        .filter(Boolean)
        .join("\n");
      return (
        <div className="leading-tight" title={tip}>
          <span
            className="inline-block px-1.5 py-px rounded text-[10px] font-medium"
            style={{ backgroundColor: "#fef3c7", color: "#92400e" }}
          >
            あり
          </span>
          {cats.length > 0 && (
            <div>
              <span className={SUB_CHIP_CLASS} style={SUB_CHIP_STYLE}>
                {cats.join("・")}
              </span>
            </div>
          )}
        </div>
      );
    },
  },
  {
    key: "jp_item_no",
    label: "品番",
    w: 84,
    frozen: true,
    text: (r) => v(r.first_jp_item_no),
    cell: (r) => {
      const sNo = currentStageNo(r);
      return (
        <StageTooltip no={sNo} label={SHORT_BY_NO[sNo]}>
          <Link href={`/orders/${r.id}`} className="text-slate-800 font-semibold hover:underline">
            {v(r.first_jp_item_no)}
          </Link>
        </StageTooltip>
      );
    },
  },
  {
    key: "name",
    label: "品名",
    w: 200,
    frozen: true,
    text: (_r, p) => p.name || "—",
    cell: (r, p) => {
      const itemCount = num(r.item_count);
      const sNo = currentStageNo(r);
      return (
        <StageTooltip no={sNo} label={SHORT_BY_NO[sNo]} block>
          <Link
            href={`/orders/${r.id}`}
            className="text-slate-800 font-semibold hover:underline block truncate"
          >
            {p.name || "—"}
          </Link>
          {itemCount > 1 && <span className="text-xs text-slate-400">ほか{itemCount - 1}件</span>}
        </StageTooltip>
      );
    },
  },
  {
    key: "total_qty",
    label: "発注数",
    w: 82,
    align: "right",
    frozen: true,
    text: (r) => qty(num(r.total_qty)),
    sort: (r) => num(r.total_qty),
    cell: (r, p) => (
      <div className="leading-tight">
        <div>{qty(num(r.total_qty))}</div>
        {p.perBox && (
          <span className={SUB_CHIP_CLASS} style={SUB_CHIP_STYLE}>
            {p.perBox}
          </span>
        )}
      </div>
    ),
  },
  // ===== 右（スクロール）の列 =====
  { key: "defect_handling", label: "不良対応数", text: (r) => v(r.defect_handling), cell: (r) => v(r.defect_handling) },
  { key: "gift_box", label: "予備箱数", text: (r) => v(r.gift_box), cell: (r) => v(r.gift_box) },
  {
    key: "packages",
    label: "個口",
    text: (r) => v(r.packages),
    cell: (r) => {
      const atp = String(r.cartons ?? "").trim();
      return (
        <div className="leading-tight">
          <div>{v(r.packages)}</div>
          {atp && (
            <span className={SUB_CHIP_CLASS} style={SUB_CHIP_STYLE}>
              添付 {atp}
            </span>
          )}
        </div>
      );
    },
  },
  { key: "pre_ship_check", label: "サンプル確認", text: (r) => v(r.pre_ship_check), cell: (r) => v(r.pre_ship_check) },
  { key: "sample_check", label: "量産図確認", text: (r) => v(r.sample_check), cell: (r) => v(r.sample_check) },
  { key: "forwarder", label: "フォワーダー", text: (r) => v(r.forwarder), cell: (r) => v(r.forwarder) },
  { key: "customs_broker", label: "通関業者", text: (r) => v(r.customs_broker), cell: (r) => v(r.customs_broker) },
  { key: "production_status", label: "生産状況", highlight: true, text: (r) => v(r.production_status), cell: (r) => v(r.production_status) },
  { key: "etd_planned", label: "出港予定日", ship: true, groupStart: true, text: (r) => d(r.etd_planned), sort: (r) => String(r.etd_planned ?? ""), cell: (r) => d(r.etd_planned) },
  { key: "etd_changed", label: "出港変更日", ship: true, text: (r) => d(r.etd_changed), sort: (r) => String(r.etd_changed ?? ""), cell: (r) => d(r.etd_changed) },
  { key: "bl_date", label: "B/L日付", ship: true, text: (r) => d(r.bl_date), sort: (r) => String(r.bl_date ?? ""), cell: (r) => d(r.bl_date) },
  { key: "an_date", label: "A/N日付", ship: true, text: (r) => d(r.an_date), sort: (r) => String(r.an_date ?? ""), cell: (r) => d(r.an_date) },
  { key: "eta_port", label: "入港予定日", ship: true, text: (r) => d(r.eta_port), sort: (r) => String(r.eta_port ?? ""), cell: (r) => d(r.eta_port) },
  { key: "eta_arrival", label: "入荷予定日", ship: true, text: (r) => d(r.eta_arrival), sort: (r) => String(r.eta_arrival ?? ""), cell: (r) => d(r.eta_arrival) },
  { key: "arrival_date", label: "入荷日", ship: true, groupEnd: true, text: (r) => d(r.arrival_date), sort: (r) => String(r.arrival_date ?? ""), cell: (r) => d(r.arrival_date) },
  { key: "order_destination", label: "発注先", text: (r) => v(r.order_destination), cell: (r) => v(r.order_destination) },
  { key: "supplier_name", label: "工場名", text: (r) => v(r.supplier_name), cell: (r) => v(r.supplier_name) },
  { key: "factory_code", label: "工場品番", text: (_r, p) => p.code || "—", cell: (_r, p) => p.code || "—" },
  { key: "departure_port", label: "出港地", text: (r) => v(r.departure_port), cell: (r) => v(r.departure_port) },
  {
    key: "first_unit_price",
    label: "FOB単価",
    align: "right",
    text: (r) => (num(r.first_unit_price) > 0 ? usd(num(r.first_unit_price)) : "—"),
    sort: (r) => num(r.first_unit_price),
    cell: (r) => (num(r.first_unit_price) > 0 ? usd(num(r.first_unit_price)) : "—"),
  },
  { key: "total_usd", label: "金額", align: "right", text: (r) => usd(num(r.total_usd)), sort: (r) => num(r.total_usd), cell: (r) => usd(num(r.total_usd)) },
  { key: "invoice_total", label: "INVOICE合計", align: "right", text: (r) => v(r.invoice_total), cell: (r) => v(r.invoice_total) },
  { key: "customs_duty", label: "関税", align: "right", text: (r) => dutyText(r), cell: (r) => dutyText(r) },
  { key: "pay1_date", label: "前金支払日", text: (r) => d(r.pay1_date), sort: (r) => String(r.pay1_date ?? ""), cell: (r) => d(r.pay1_date) },
  { key: "pay1_usd", label: "前金＄", align: "right", text: (r) => v(r.pay1_usd), cell: (r) => v(r.pay1_usd) },
  { key: "pay1_rate", label: "前金ﾚｰﾄ", text: (r) => v(r.pay1_rate), cell: (r) => v(r.pay1_rate) },
  { key: "pay1_pct", label: "前金割合", text: (r) => v(r.pay1_pct), cell: (r) => v(r.pay1_pct) },
  { key: "pay2_date", label: "残金支払日", text: (r) => d(r.pay2_date), sort: (r) => String(r.pay2_date ?? ""), cell: (r) => d(r.pay2_date) },
  { key: "pay2_usd", label: "残金＄", align: "right", text: (r) => v(r.pay2_usd), cell: (r) => v(r.pay2_usd) },
  { key: "pay2_rate", label: "残金ﾚｰﾄ", text: (r) => v(r.pay2_rate), cell: (r) => v(r.pay2_rate) },
  { key: "pay2_full", label: "残金全額", text: (r) => v(r.pay2_full), cell: (r) => v(r.pay2_full) },
  { key: "freight_dest", label: "船賃・目的港", text: (r) => v(r.freight_dest), cell: (r) => v(r.freight_dest) },
  { key: "customs_delivery", label: "通関・配送", text: (r) => v(r.customs_delivery), cell: (r) => v(r.customs_delivery) },
  { key: "landed_cost_pc", label: "入荷コスト/pc", text: (r) => v(r.landed_cost_pc), cell: (r) => v(r.landed_cost_pc) },
  { key: "memo", label: "備考", text: (r) => v(r.memo), cell: (r) => v(r.memo) },
  {
    key: "current_stage",
    label: "現在の段階",
    text: (r) => SHORT_BY_NO[currentStageNo(r)] ?? "",
    sort: (r) => currentStageNo(r),
    cell: (r) => {
      const sNo = currentStageNo(r);
      return (
        <span className="inline-flex items-center gap-1 text-xs text-slate-600">
          <span className="inline-block w-4 h-4 leading-4 text-center rounded-full bg-slate-700 text-white text-[10px]">
            {sNo}
          </span>
          {SHORT_BY_NO[sNo]}
        </span>
      );
    },
  },
  {
    key: "delete",
    label: "削除",
    noFilter: true,
    cell: (r) => (
      <DeleteOrderButton id={num(r.id)} orderNo={String(r.order_no ?? "")} variant="icon" />
    ),
  },
];

const FROZEN = COLS.filter((c) => c.frozen).reduce<(Col & { left: number })[]>((arr, c) => {
  const left = arr.length ? arr[arr.length - 1].left + (arr[arr.length - 1].w ?? 0) : 0;
  arr.push({ ...c, left });
  return arr;
}, []);
const LAST_FROZEN = FROZEN.length - 1;
const SCROLL_COLS = COLS.filter((c) => !c.frozen);

function frozenStyle(i: number, header: boolean): CSSProperties {
  return {
    position: "sticky",
    left: FROZEN[i].left,
    minWidth: FROZEN[i].w,
    maxWidth: FROZEN[i].w,
    zIndex: header ? 30 : 10,
  };
}

const SHIP_HEAD_BG = "#e0f2fe";
const SHIP_BODY_BG = "#f0f9ff";
const SHIP_BORDER = "2px solid #7dd3fc";
const PROD_HEAD_BG = "#fde68a";
const PROD_BODY_BG = "#fefce8";
const PROD_BORDER = "2px solid #f59e0b";

function scrollStyle(c: Col, header: boolean): CSSProperties {
  const s: CSSProperties = {};
  if (c.ship) s.backgroundColor = header ? SHIP_HEAD_BG : SHIP_BODY_BG;
  if (c.highlight) {
    s.backgroundColor = header ? PROD_HEAD_BG : PROD_BODY_BG;
    s.borderLeft = PROD_BORDER;
    s.borderRight = PROD_BORDER;
    s.fontWeight = header ? 700 : 600;
  }
  if (c.groupStart) s.borderLeft = SHIP_BORDER;
  if (c.groupEnd) s.borderRight = SHIP_BORDER;
  return s;
}

const thBase = "px-3 py-2 font-medium bg-slate-50 border-b border-slate-200";
const tdBase = "px-3 py-2 align-top";

type SortState = { key: string; dir: "asc" | "desc" } | null;
// 絞り込み：列key→許可する値の配列。未設定（undefined）＝すべて表示。
type Filters = Record<string, string[] | undefined>;

export default function OrdersTable({ rows }: { rows: Row[] }) {
  const parsed = useMemo(
    () => rows.map((r) => splitItemName(String(r.first_item ?? ""))),
    [rows]
  );

  const [sort, setSort] = useState<SortState>(null);
  const [filters, setFilters] = useState<Filters>({});
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [openPos, setOpenPos] = useState<{ left: number; top: number } | null>(null);
  const [popSearch, setPopSearch] = useState("");

  const colByKey = useMemo(() => Object.fromEntries(COLS.map((c) => [c.key, c])), []);

  // 表示する行（絞り込み→並べ替え）
  const view = useMemo(() => {
    let idx = rows.map((_, i) => i);
    for (const [key, allowed] of Object.entries(filters)) {
      if (!allowed) continue;
      const col = colByKey[key];
      if (!col?.text) continue;
      const set = new Set(allowed);
      idx = idx.filter((i) => set.has(col.text!(rows[i], parsed[i])));
    }
    if (sort) {
      const col = colByKey[sort.key];
      const getVal = col?.sort ?? ((r: Row, p: Parsed) => (col?.text ? col.text(r, p) : ""));
      idx = [...idx].sort((a, b) => {
        const va = getVal(rows[a], parsed[a]);
        const vb = getVal(rows[b], parsed[b]);
        let cmp: number;
        if (typeof va === "number" && typeof vb === "number") {
          cmp = va - vb;
        } else {
          cmp = String(va).localeCompare(String(vb), "ja", { numeric: true });
        }
        return sort.dir === "asc" ? cmp : -cmp;
      });
    }
    return idx;
  }, [rows, parsed, filters, sort, colByKey]);

  // 開いている列の、選べる値の一覧（空白は「（空白）」として扱う）
  const BLANK = "（空白）";
  const distinctValues = useMemo(() => {
    if (!openKey) return [] as string[];
    const col = colByKey[openKey];
    if (!col?.text) return [];
    const set = new Set<string>();
    rows.forEach((r, i) => {
      const t = col.text!(r, parsed[i]);
      set.add(t === "—" || t === "" ? BLANK : t);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "ja", { numeric: true }));
  }, [openKey, rows, parsed, colByKey]);

  const shownDistinct = distinctValues.filter((val) =>
    popSearch.trim() === "" ? true : val.toLowerCase().includes(popSearch.trim().toLowerCase())
  );

  function realValue(display: string): string {
    return display === BLANK ? "—" : display;
  }
  function isChecked(key: string, display: string): boolean {
    const allowed = filters[key];
    if (!allowed) return true; // 未設定＝すべてON
    return allowed.includes(realValue(display));
  }
  function toggleValue(key: string, display: string) {
    setFilters((prev) => {
      const current = prev[key] ?? distinctValues.map(realValue);
      const rv = realValue(display);
      const next = current.includes(rv)
        ? current.filter((x) => x !== rv)
        : [...current, rv];
      // すべて選ばれたら「未設定（すべて）」に戻す
      if (next.length === distinctValues.length) {
        const { [key]: _omit, ...rest } = prev;
        return rest;
      }
      return { ...prev, [key]: next };
    });
  }
  function setAll(key: string, on: boolean) {
    setFilters((prev) => {
      if (on) {
        const { [key]: _omit, ...rest } = prev;
        return rest;
      }
      return { ...prev, [key]: [] };
    });
  }
  function applySort(key: string, dir: "asc" | "desc") {
    setSort({ key, dir });
    setOpenKey(null);
  }
  function clearColumn(key: string) {
    setFilters((prev) => {
      const { [key]: _omit, ...rest } = prev;
      return rest;
    });
    setSort((s) => (s && s.key === key ? null : s));
    setOpenKey(null);
  }

  const activeFilterCount = Object.values(filters).filter(Boolean).length;
  const hasAny = activeFilterCount > 0 || !!sort;

  function openMenu(key: string, e: React.MouseEvent) {
    e.preventDefault();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setOpenKey(key);
    setOpenPos({ left: rect.left, top: rect.bottom + 4 });
    setPopSearch("");
  }

  const allOn = openKey ? !filters[openKey] : false;

  function HeaderCell({ c, scroll }: { c: Col; scroll: boolean }) {
    const active = !!filters[c.key] || sort?.key === c.key;
    return (
      <span className="inline-flex items-center gap-1">
        <span>{c.label}</span>
        {!c.noFilter && c.text && (
          <button
            type="button"
            onClick={(e) => openMenu(c.key, e)}
            title="並べ替え・絞り込み"
            className={`inline-flex h-4 w-4 items-center justify-center rounded border text-[9px] leading-none ${
              active
                ? "border-sky-400 bg-sky-100 text-sky-700"
                : "border-slate-300 bg-white text-slate-500 hover:bg-slate-100"
            }`}
          >
            ▼
          </button>
        )}
      </span>
    );
  }

  return (
    <>
      {hasAny && (
        <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
          <span>
            <span className="font-bold text-slate-900">{view.length}件</span> 表示中
            <span className="text-slate-400">（全 {rows.length} 件）</span>
          </span>
          <button
            type="button"
            onClick={() => {
              setFilters({});
              setSort(null);
            }}
            className="rounded-lg border border-slate-300 bg-white px-2 py-0.5 text-xs hover:bg-slate-50"
          >
            すべての絞り込み・並べ替えを解除
          </button>
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200/70 shadow-card bg-white">
        <table className="text-sm whitespace-nowrap border-collapse">
          <thead className="text-slate-500 text-left">
            <tr>
              {FROZEN.map((c, i) => (
                <th
                  key={c.key}
                  className={`${thBase} ${
                    i === LAST_FROZEN ? "border-r-2 border-slate-300" : "border-r border-slate-200"
                  } ${c.align === "right" ? "text-right" : ""}`}
                  style={frozenStyle(i, true)}
                >
                  <HeaderCell c={c} scroll={false} />
                </th>
              ))}
              {SCROLL_COLS.map((c) => (
                <th
                  key={c.key}
                  className={`${thBase} ${c.align === "right" ? "text-right" : ""} ${
                    c.highlight ? "font-bold text-slate-900" : ""
                  }`}
                  style={scrollStyle(c, true)}
                >
                  <HeaderCell c={c} scroll />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.map((i) => {
              const o = rows[i];
              const p = parsed[i];
              return (
                <tr key={String(o.id)} className="group border-t border-slate-100">
                  {FROZEN.map((c, fi) => (
                    <td
                      key={c.key}
                      className={`${tdBase} text-slate-600 bg-white group-hover:bg-slate-50 ${
                        fi === LAST_FROZEN ? "border-r-2 border-slate-300" : "border-r border-slate-200"
                      } ${c.align === "right" ? "text-right" : ""}`}
                      style={frozenStyle(fi, false)}
                    >
                      {c.cell(o, p)}
                    </td>
                  ))}
                  {SCROLL_COLS.map((c) => (
                    <td
                      key={c.key}
                      className={`${tdBase} ${
                        c.highlight ? "font-semibold text-slate-900" : "text-slate-600"
                      } ${c.ship || c.highlight ? "" : "group-hover:bg-slate-50"} ${
                        c.align === "right" ? "text-right" : ""
                      }`}
                      style={scrollStyle(c, false)}
                    >
                      {c.cell(o, p)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* 列メニュー（Excelのような絞り込み・並べ替え） */}
      {openKey && openPos && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpenKey(null)} />
          <div
            className="fixed z-50 w-64 rounded-lg border border-slate-300 bg-white shadow-xl"
            style={{
              left: Math.min(openPos.left, (typeof window !== "undefined" ? window.innerWidth : 1200) - 272),
              top: openPos.top,
            }}
          >
            <div className="flex flex-col divide-y divide-slate-100 text-sm">
              <div className="p-1">
                <button
                  type="button"
                  onClick={() => applySort(openKey, "asc")}
                  className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-slate-100"
                >
                  <span className="text-slate-400">↑</span> 昇順で並べ替え
                </button>
                <button
                  type="button"
                  onClick={() => applySort(openKey, "desc")}
                  className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-slate-100"
                >
                  <span className="text-slate-400">↓</span> 降順で並べ替え
                </button>
              </div>
              <div className="p-2">
                <input
                  type="text"
                  value={popSearch}
                  onChange={(e) => setPopSearch(e.target.value)}
                  placeholder="検索"
                  className="mb-2 w-full rounded-lg border border-slate-300 px-2 py-1 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <label className="flex items-center gap-2 rounded px-1 py-1 hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={allOn}
                    ref={(el) => {
                      if (el) {
                        const checkedCount = distinctValues.filter((val) =>
                          isChecked(openKey, val)
                        ).length;
                        el.indeterminate =
                          checkedCount > 0 && checkedCount < distinctValues.length;
                      }
                    }}
                    onChange={(e) => setAll(openKey, e.target.checked)}
                  />
                  <span className="font-medium">（すべて選択）</span>
                </label>
                <div className="max-h-56 overflow-y-auto">
                  {shownDistinct.length === 0 ? (
                    <p className="px-2 py-2 text-xs text-slate-400">該当なし</p>
                  ) : (
                    shownDistinct.map((val) => (
                      <label
                        key={val}
                        className="flex items-center gap-2 rounded px-1 py-1 hover:bg-slate-50"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked(openKey, val)}
                          onChange={() => toggleValue(openKey, val)}
                        />
                        <span className="truncate">{val}</span>
                      </label>
                    ))
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between p-2">
                <button
                  type="button"
                  onClick={() => clearColumn(openKey)}
                  className="rounded px-2 py-1 text-xs text-slate-500 hover:bg-slate-100"
                >
                  この列をクリア
                </button>
                <button
                  type="button"
                  onClick={() => setOpenKey(null)}
                  className="rounded bg-slate-800 px-3 py-1 text-xs font-medium text-white hover:bg-slate-700"
                >
                  閉じる
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
