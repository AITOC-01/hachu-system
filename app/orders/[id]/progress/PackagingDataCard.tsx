"use client";

import { useState } from "react";

// 進捗入力ページの「包装データ」カード。新規発注ページの「③ 包装データ」と同じ見た目・動き。
// 「変更なし/変更あり」を選び、変更ありのときだけ 化粧箱変更・カートン変更・取説変更・その他・内容メモ を表示。
// 保存は親フォーム（saveStages）が formData から拾うため、hidden input（name=dc_color など）を常に出す。
export default function PackagingDataCard({
  defaultColor,
  defaultCarton,
  defaultManual,
  defaultOther,
  defaultMemo,
  defaultSubmitDate,
}: {
  defaultColor: boolean;
  defaultCarton: boolean;
  defaultManual: boolean;
  defaultOther: boolean;
  defaultMemo: string;
  defaultSubmitDate: string;
}) {
  const anyChange =
    defaultColor || defaultCarton || defaultManual || defaultOther || defaultMemo.trim() !== "";
  const [pkgChanged, setPkgChanged] = useState(anyChange); // false=変更なし / true=変更あり
  const [dcColor, setDcColor] = useState(defaultColor);
  const [dcCarton, setDcCarton] = useState(defaultCarton);
  const [dcManual, setDcManual] = useState(defaultManual);
  const [dcOther, setDcOther] = useState(defaultOther);
  const [memo, setMemo] = useState(defaultMemo);
  const [submitDate, setSubmitDate] = useState(defaultSubmitDate);

  // 「変更なし」を選んだら、入力済みのチェック・メモ・データ提出日をすべてクリアする。
  function setPkgChange(v: boolean) {
    setPkgChanged(v);
    if (!v) {
      setDcColor(false);
      setDcCarton(false);
      setDcManual(false);
      setDcOther(false);
      setMemo("");
      setSubmitDate("");
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-5">
      {/* 保存用（親フォームが拾う）。常に現在値を出す＝変更なしのときは空で保存される。 */}
      <input type="hidden" name="dc_color" value={dcColor ? "1" : ""} />
      <input type="hidden" name="dc_carton" value={dcCarton ? "1" : ""} />
      <input type="hidden" name="dc_manual" value={dcManual ? "1" : ""} />
      <input type="hidden" name="dc_other" value={dcOther ? "1" : ""} />
      <input type="hidden" name="data_change" value={memo} />

      <h2 className="text-sm font-bold text-slate-700 mb-3">包装データ</h2>

      {/* 変更なし / 変更あり の選択 */}
      <div className="flex items-center gap-6 mb-3">
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name="pkg_changed_ui"
            checked={!pkgChanged}
            onChange={() => setPkgChange(false)}
            className="h-4 w-4 border-slate-300"
          />
          <span className="text-sm text-slate-700">変更なし</span>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name="pkg_changed_ui"
            checked={pkgChanged}
            onChange={() => setPkgChange(true)}
            className="h-4 w-4 border-slate-300"
          />
          <span className="text-sm text-slate-700">変更あり</span>
        </label>
      </div>

      {/* 「変更あり」のときだけ、データ提出日＋変更したものにチェック＋内容メモ */}
      {pkgChanged && (
        <div className="grid sm:grid-cols-2 gap-x-6 gap-y-3 border-t border-slate-100 pt-3">
          {/* データ提出日（未入力＝まだ提出していない、として赤で目立たせる） */}
          <label className="block sm:col-span-2 max-w-xs">
            <span className="block text-sm font-medium mb-1">
              <span className={submitDate ? "text-slate-700" : "text-red-600"}>データ提出日（工場への指示日）</span>
              {!submitDate && <span className="ml-2 text-xs font-bold text-red-600">● 未提出</span>}
            </span>
            <input
              type="date"
              name="data_submit_date"
              value={submitDate}
              onChange={(e) => setSubmitDate(e.target.value)}
              className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${
                submitDate
                  ? "border-slate-300 focus:border-indigo-500"
                  : "border-red-300 bg-red-50/50 focus:border-red-500"
              }`}
            />
          </label>
          <label className="flex items-center gap-2 py-1">
            <input
              type="checkbox"
              checked={dcColor}
              onChange={(e) => setDcColor(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            <span className="text-sm text-slate-700">化粧箱変更</span>
          </label>
          <label className="flex items-center gap-2 py-1">
            <input
              type="checkbox"
              checked={dcCarton}
              onChange={(e) => setDcCarton(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            <span className="text-sm text-slate-700">カートン変更</span>
          </label>
          <label className="flex items-center gap-2 py-1">
            <input
              type="checkbox"
              checked={dcManual}
              onChange={(e) => setDcManual(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            <span className="text-sm text-slate-700">取説変更</span>
          </label>
          <label className="flex items-center gap-2 py-1">
            <input
              type="checkbox"
              checked={dcOther}
              onChange={(e) => setDcOther(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            <span className="text-sm text-slate-700">その他</span>
          </label>
          <label className="block sm:col-span-2">
            <span className="block text-sm font-medium text-slate-700 mb-1">内容メモ（任意）</span>
            <input
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="具体的な変更点（特に「その他」の内容）"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </label>
        </div>
      )}
    </div>
  );
}
