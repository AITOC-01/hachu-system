"use client";

import { useState } from "react";
import type { StageField } from "@/lib/stages";
import { resolveProductionStatus } from "@/lib/stages";

// 金額欄（前金$・残金$）。保存済み・自動計算のどちらも「4,899.00」の形で表示する。
const MONEY_KEYS = ["pay1_usd", "pay2_usd"];
function fmtMoney(v: string): string {
  const s = String(v).trim();
  if (s === "") return "";
  const n = Number(s.replace(/,/g, ""));
  return Number.isFinite(n)
    ? n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : v;
}

// 進捗入力の1段階ぶんのカード。
// options があればプルダウン、check はチェックボックス、date は日付。
// showWhen が指定された項目は、指定の項目が指定の値のときだけ表示する
//（例：前金の各項目は「前金 区分＝前金30%」のときだけ出す）。
export default function StageCard({
  no,
  title,
  fields,
  order,
  supplierTerms,
  today,
  defectPeriodDefault = "",
  departurePortDefault = "",
  pay2FullDefault = "",
  pay1AmountDefault = "",
  pay2AmountDefault = "",
  packagesDefault = "",
  perCarton = 0,
  dynamicOptions = {},
  titleSuffixWhen,
}: {
  no: number;
  title: string;
  fields: StageField[];
  order: Record<string, unknown>;
  supplierTerms: string;
  today: string;
  defectPeriodDefault?: string; // 「不良品内容確認」のチェック時に自動で入れる期間（前回発注日〜今回発注日の前日）
  departurePortDefault?: string; // 出港地の既定値（仕入先の貿易条件の港名）
  pay2FullDefault?: string; // 残金区分の既定値（前金30%のとき「残金70%」）
  pay1AmountDefault?: string; // 前金$の既定値（前金30%のとき 注文合計×30%を切り上げた整数）
  pay2AmountDefault?: string; // 残金$の既定値（残金70%のとき 合計−前金）
  packagesDefault?: string; // 個口（総個口数）の既定値（注文数÷1カートン入数の合計）
  perCarton?: number; // 1カートンの入数（pcs）。個口・添付個口の「= N pcs」表示に使う
  dynamicOptions?: Record<string, string[]>; // 選択肢マスタ（optionsFrom の category → 選択肢の配列）
  titleSuffixWhen?: { field: string; equals: string; suffix: string }; // 条件を満たすときだけ見出しに付け足す文言
}) {
  // 各項目の現在値を保持（前金区分を変えると前金項目の表示が切り替わるため）
  const initial: Record<string, string> = {};
  for (const f of fields) {
    let v = String(order[f.key] ?? "");
    // 前金区分が空なら、仕入先マスタの前金条件を初期値にする
    if (f.key === "pay1_pct" && !v) v = supplierTerms;
    // 出港地が空なら、仕入先の貿易条件の港名を初期値にする（手で直せる）
    if (f.key === "departure_port" && !v) v = departurePortDefault;
    // 残金区分が空なら、前金30%のとき「残金70%」を初期値にする
    if (f.key === "pay2_full" && !v) v = pay2FullDefault;
    // 前金$が空なら、前金区分が「前金30%」のときだけ「注文合計×30%を切り上げた整数」を初期値にする
    // （前金区分は前金$より前に処理されるので initial["pay1_pct"] を参照できる）
    if (f.key === "pay1_usd" && !v && initial["pay1_pct"] === "前金30%") v = pay1AmountDefault;
    // 残金$が空なら、残金区分が「残金70%」のときだけ「合計−前金」を初期値にする
    if (f.key === "pay2_usd" && !v && initial["pay2_full"] === "残金70%") v = pay2AmountDefault;
    // 個口（総個口数）が空なら、注文数÷1カートン入数の合計を初期値にする（手で直せる）
    if (f.key === "packages" && !v) v = packagesDefault;
    // 「今日を既定」の日付項目は、未入力なら今日の日付を初期値にする
    if (f.defaultToday && !v) v = today;
    // 既定値が指定された項目（例：生産状況＝生産中）は、未入力ならその値を初期値にする
    if (f.defaultValue && !v) v = f.defaultValue;
    // 金額欄（前金$・残金$）は、保存済みの数字も「4,899.00」の形にそろえる
    if (MONEY_KEYS.includes(f.key) && v) v = fmtMoney(v);
    // 「PO・PIなし」のときの発注日は、未入力ならこの発注の発注日を初期値にする
    if (f.key === "no_po_pi_order_date" && !v) v = String(order["order_date"] ?? "");
    // 出荷前 量産画像確認：完成日が入っていれば「済」とみなす（再確認→やり直し完了）
    if (f.key === "sample_check" && v === "再確認要" && String(order["sample_done_date"] ?? "").trim() !== "")
      v = "済";
    // 生産状況：ステージ4（再確認要・やり直し完成日）とも連動して決める
    if (f.key === "production_status") v = resolveProductionStatus(order);
    initial[f.key] = v;
  }
  const [vals, setVals] = useState<Record<string, string>>(initial);
  const set = (k: string, v: string) => setVals((p) => ({ ...p, [k]: v }));
  const matchShowWhen = (f: StageField) => {
    if (!f.showWhen) return true;
    const cur = vals[f.showWhen.field];
    if (f.showWhen.in) return f.showWhen.in.includes(cur);
    return cur === f.showWhen.equals;
  };
  const visible = (f: StageField) => {
    // ステージ2で「PO・PIなし」がONのときは、PO・PIなし と 発注日 以外は隠す
    if (no === 2 && vals["no_po_pi"] === "1") {
      return f.key === "no_po_pi" || f.key === "no_po_pi_order_date";
    }
    if (matchShowWhen(f)) return true;
    // 条件に合わなくても、値が入っていれば履歴として表示し続ける
    if (f.keepIfValue && (vals[f.key] ?? "").trim() !== "") return true;
    return false;
  };
  // 必須判定は、その項目が「本来の表示条件」を満たすときだけ適用（履歴表示のときは必須にしない）
  const requiredNow = (f: StageField) => !!f.required && matchShowWhen(f);
  // 必須なのに未入力（＝赤で目立たせる）
  const needsInput = (f: StageField) => requiredNow(f) && (vals[f.key] ?? "").trim() === "";

  // 見出し：条件（例：前金区分＝前金30%）を満たすときだけ後ろに文言を付ける
  // 「PO・PIなし」のときは前金の手配が不要なので、見出しの「（前金30％手配）」は付けない
  const displayTitle =
    titleSuffixWhen &&
    vals[titleSuffixWhen.field] === titleSuffixWhen.equals &&
    vals["no_po_pi"] !== "1"
      ? title + titleSuffixWhen.suffix
      : title;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-5">
      <h2 className="text-sm font-bold text-slate-700 mb-3">
        <span className="inline-block w-6 h-6 leading-6 text-center rounded-full bg-slate-800 text-white text-xs mr-2">
          {no}
        </span>
        {displayTitle}
      </h2>
      {no === 2 && supplierTerms && vals["no_po_pi"] !== "1" && (
        <p className="text-xs text-slate-500 mb-3 bg-slate-50 rounded px-3 py-2">
          この仕入先の前金条件（仕入先マスタの設定）：<strong>{supplierTerms}</strong>
        </p>
      )}
      <div className="grid sm:grid-cols-2 gap-3">
        {groupRows(fields.filter(visible)).map((unit, ui) => {
          if (unit.length > 1) {
            // 横並びグループ（例：PI受領｜PI番号｜PI署名返送）を1行に
            return (
              <div
                key={`g${ui}`}
                className="sm:col-span-2 grid gap-3"
                style={{ gridTemplateColumns: unit.map((f) => `minmax(0, ${f.col ?? 1}fr)`).join(" ") }}
              >
                {unit.map(renderField)}
              </div>
            );
          }
          return renderField(unit[0]);
        })}
      </div>
    </div>
  );

  function renderField(f: StageField) {
          const value = vals[f.key] ?? "";

          if (f.type === "checkdate") {
            // チェック＋日付。チェックすると日付に「今日」を入れる（空に戻すとチェックも外れる）。
            const checked = value !== "";
            return (
              <div key={f.key} className="block">
                <span className="block text-sm font-medium text-slate-700 mb-1">{f.label}</span>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => set(f.key, e.target.checked ? today : "")}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  <input
                    name={f.key}
                    type="date"
                    value={value}
                    onChange={(e) => set(f.key, e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            );
          }

          if (f.type === "checktext") {
            // チェック＋期間テキスト。チェックすると期間に既定値（前回発注日〜今回発注日の前日）が入る。
            // チェックを外すと期間は空になる。期間は手で自由に直せる。
            const checked = value !== "";
            return (
              <div key={f.key} className="block">
                <span className="block text-sm font-medium text-slate-700 mb-1">{f.label}</span>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => set(f.key, e.target.checked ? defectPeriodDefault : "")}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  <input
                    name={f.key}
                    type="text"
                    value={value}
                    onChange={(e) => set(f.key, e.target.value)}
                    placeholder={f.hint}
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            );
          }

          if (f.type === "check") {
            return (
              <label key={f.key} className="flex items-center gap-2 py-1">
                <input
                  type="checkbox"
                  name={f.key}
                  value="1"
                  checked={value === "1"}
                  onChange={(e) => {
                    const on = e.target.checked;
                    setVals((p) => {
                      const next = { ...p, [f.key]: on ? "1" : "" };
                      // ONにしたときだけ連動（他項目を空に／今日を入れる）
                      if (on && f.onCheck) {
                        for (const k of f.onCheck.clear ?? []) next[k] = "";
                        for (const k of f.onCheck.setToday ?? []) next[k] = today;
                      }
                      return next;
                    });
                  }}
                  className="h-4 w-4 rounded border-slate-300"
                />
                <span className="text-sm text-slate-700">{f.label}</span>
              </label>
            );
          }

          // 選択肢：固定(f.options) か、マスタ(f.optionsFrom の category) のどちらか
          const opts = f.optionsFrom ? (dynamicOptions[f.optionsFrom] ?? []) : (f.options ?? []);
          if (f.optionsFrom || (f.options && f.options.length > 0)) {
            const redSel = needsInput(f);
            return (
              <label key={f.key} className="block">
                <span className={`block text-sm font-medium mb-1 ${redSel ? "text-red-600" : "text-slate-700"}`}>
                  {f.label}
                  {redSel && <span className="ml-2 text-xs font-bold text-red-600">● 未提出</span>}
                </span>
                <select
                  name={f.key}
                  value={value}
                  onChange={(e) => {
                    const v = e.target.value;
                    setVals((p) => {
                      const next = { ...p, [f.key]: v };
                      // 選んだ値に対応する連動（例：完了→完成日に今日／生産中→完成日を空に）
                      for (const rule of f.onBecome ?? []) {
                        if (rule.equals !== v) continue;
                        for (const k of rule.setTodayIfEmpty ?? []) {
                          if (!next[k]) next[k] = today;
                        }
                        for (const k of rule.clear ?? []) next[k] = "";
                      }
                      // 前金区分を「前金30%」にしたら、前金$（空なら自動計算額）と残金区分（残金70%）を入れる
                      if (f.key === "pay1_pct" && v === "前金30%") {
                        if (!next["pay1_usd"] && pay1AmountDefault) next["pay1_usd"] = pay1AmountDefault;
                        if (!next["pay2_full"] && pay2FullDefault) next["pay2_full"] = pay2FullDefault;
                      }
                      // 残金区分を「残金70%」にしたら、残金$（空なら 合計−前金）を入れる
                      if (f.key === "pay2_full" && v === "残金70%") {
                        if (!next["pay2_usd"] && pay2AmountDefault) next["pay2_usd"] = pay2AmountDefault;
                      }
                      return next;
                    });
                  }}
                  style={f.maxWidth ? { maxWidth: f.maxWidth } : undefined}
                  className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${
                    redSel ? "border-red-300 bg-red-50/50 focus:border-red-500" : "border-slate-300 bg-white focus:border-indigo-500"
                  }`}
                >
                  {!f.noBlank && <option value="">（未選択）</option>}
                  {opts.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                  {value && !opts.includes(value) && <option value={value}>{value}</option>}
                </select>
              </label>
            );
          }

          // 個口・添付個口：入力した箱数 × 1カートン入数 の pcs を表示
          const pcsText =
            f.pcsSuffix && perCarton > 0 && /^\d+$/.test(value.trim())
              ? `= ${(Number(value.trim()) * perCarton).toLocaleString("en-US")} pcs`
              : "";
          const redInput = needsInput(f);
          const inputCls = `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${
            redInput ? "border-red-300 bg-red-50/50 focus:border-red-500" : "border-slate-300 focus:border-indigo-500"
          }`;
          return (
            <label key={f.key} className={f.type === "textarea" ? "block sm:col-span-2" : "block"}>
              <span className={`block text-sm font-medium mb-1 ${redInput ? "text-red-600" : "text-slate-700"}`}>
                {f.label}
                {pcsText && <span className="ml-2 text-xs font-normal text-indigo-600">{pcsText}</span>}
                {redInput && <span className="ml-2 text-xs font-bold text-red-600">● 未提出</span>}
              </span>
              {f.type === "textarea" ? (
                <textarea
                  name={f.key}
                  value={value}
                  onChange={(e) => set(f.key, e.target.value)}
                  rows={3}
                  placeholder={f.hint}
                  className={inputCls}
                />
              ) : (
                <input
                  name={f.key}
                  type={f.type === "date" ? "date" : "text"}
                  value={value}
                  onChange={(e) => {
                    const v = e.target.value;
                    // 完成日を入れたら「出荷前 量産画像確認」を「済」にする（履歴は残す）
                    if (f.key === "sample_done_date" && v.trim() !== "") {
                      setVals((p) => ({ ...p, sample_done_date: v, sample_check: "済" }));
                    } else if (f.key === "actual_ready_date") {
                      // 生産の完成日：入れたら生産状況＝済、空にしたら生産中
                      setVals((p) => ({ ...p, actual_ready_date: v, production_status: v.trim() !== "" ? "済" : "生産中" }));
                    } else {
                      set(f.key, v);
                    }
                  }}
                  onBlur={
                    MONEY_KEYS.includes(f.key)
                      ? (e) => set(f.key, fmtMoney(e.target.value))
                      : undefined
                  }
                  placeholder={f.hint}
                  className={inputCls}
                />
              )}
            </label>
          );
  }

  // 連続した同じ rowGroup の項目を1グループ（横並び）にまとめる
  function groupRows(list: StageField[]): StageField[][] {
    const units: StageField[][] = [];
    for (const f of list) {
      const last = units[units.length - 1];
      if (f.rowGroup && last && last[0].rowGroup === f.rowGroup) last.push(f);
      else units.push([f]);
    }
    return units;
  }
}
