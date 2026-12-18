-- 李さん費用の管理（出荷ごとの台帳）
-- 李さん経由の出荷ごとに INVOICE合計 を入力 → 費用 = INVOICE合計 × 率(%) を自動計算
CREATE TABLE IF NOT EXISTS li_shipments (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  ship_date     TEXT NOT NULL DEFAULT '',   -- 出荷日 (YYYY-MM-DD)
  invoice_total REAL NOT NULL DEFAULT 0,     -- INVOICE合計 (USD)
  rate_pct      REAL NOT NULL DEFAULT 3,     -- 率(%)
  note          TEXT NOT NULL DEFAULT '',    -- 備考
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
