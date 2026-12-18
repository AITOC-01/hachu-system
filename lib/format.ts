/** USD 金額を "$1,234.56" 形式にする */
export function usd(amount: number): string {
  return "$" + (amount ?? 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** 数量を "1,234" 形式にする */
export function qty(n: number): string {
  return (n ?? 0).toLocaleString("ja-JP");
}

/** 発注ステータスの日本語ラベルと色 */
export const STATUS_LABEL: Record<string, { label: string; className: string }> = {
  draft: { label: "下書き", className: "bg-slate-100 text-slate-600" },
  pending: { label: "申請中", className: "bg-amber-100 text-amber-800" },
  approved: { label: "承認済み", className: "bg-green-100 text-green-800" },
  rejected: { label: "差し戻し", className: "bg-red-100 text-red-800" },
};

/**
 * 発注日(YYYY-MM-DD)から発注NOの基本形(DDMMYY)を作る。
 * 例: 2026-07-31 → "310726"
 */
export function orderNoBase(dateYmd: string): string {
  const [y, m, d] = dateYmd.split("-");
  return `${d}${m}${y.slice(2)}`;
}

/**
 * 商品名を「品番（工場産品号）・品名・入数」に分ける。
 * 例: "ＡＮ0787N ワイヤレス充電クロック ブラン 36入"
 *   → { code: "ＡＮ0787N", name: "ワイヤレス充電クロック ブラン", perBox: "36入" }
 * 先頭の英数字トークン（数字を含むもの）を品番、末尾の「◯入」を入数とみなす。
 */
export function splitItemName(raw: string): { code: string; name: string; perBox: string } {
  let s = String(raw ?? "").trim();
  let code = "";
  let perBox = "";

  // 末尾の「◯入」（例: 36入 / ３６入）
  const box = s.match(/[\s　]*([0-9０-９]+)[\s　]*入[\s　]*$/);
  if (box) {
    perBox = box[1].replace(/[０-９]/g, (c) => String("０１２３４５６７８９".indexOf(c))) + "入";
    s = s.slice(0, box.index).trim();
  }

  // 先頭の品番トークン（英数字で、数字を含むもの）
  const head = s.match(/^([0-9０-９A-Za-zＡ-Ｚａ-ｚ][0-9０-９A-Za-zＡ-Ｚａ-ｚ.\-－]*)[\s　]+/);
  if (head && /[0-9０-９]/.test(head[1])) {
    code = head[1];
    s = s.slice(head[0].length).trim();
  }

  return { code, name: s || String(raw ?? "").trim(), perBox };
}

/** YYYY-MM-DD を Excel管理表と同じ "M/D/YY" 形式にする（年は下2桁。例: 2026-07-31 → 7/31/26） */
export function excelDate(x: unknown): string {
  const s = String(x ?? "").trim();
  if (!s) return "";
  const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return `${Number(m[2])}/${Number(m[3])}/${m[1].slice(2)}`;
  return s;
}

/** 今日の日付を YYYY-MM-DD（日本時間）で返す */
export function todayYmd(): string {
  const now = new Date();
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return jst.toISOString().slice(0, 10);
}
