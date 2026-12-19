-- 出荷（コンテナ／船積み）管理
-- 同じ時期・同じ地域の発注を1本のコンテナ(20GP)またはLCL(散貨)にまとめる。
-- 船積み・通関の情報は出荷に1回入力し、紐づいた全発注で共有する。
CREATE TABLE IF NOT EXISTS shipments (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  shipment_no     TEXT NOT NULL DEFAULT '',      -- 出荷No（自動採番）
  container_type  TEXT NOT NULL DEFAULT '20GP',  -- 20GP / LCL（散貨）
  departure_port  TEXT NOT NULL DEFAULT '',      -- 出港地（例：厦門）
  etd_planned     TEXT NOT NULL DEFAULT '',      -- 出港予定日
  etd_actual      TEXT NOT NULL DEFAULT '',      -- 出港日（実績）
  eta_planned     TEXT NOT NULL DEFAULT '',      -- 入港予定日
  eta_actual      TEXT NOT NULL DEFAULT '',      -- 入港日（実績）
  vessel          TEXT NOT NULL DEFAULT '',      -- 船名・航海番号
  bl_date         TEXT NOT NULL DEFAULT '',      -- B/L（サレンダー）日
  an_date         TEXT NOT NULL DEFAULT '',      -- A/N日
  forwarder       TEXT NOT NULL DEFAULT '',      -- フォワーダー
  customs_broker  TEXT NOT NULL DEFAULT '',      -- 通関業者
  customs_cleared TEXT NOT NULL DEFAULT '',      -- 通関完了・輸入許可日
  delivery_date   TEXT NOT NULL DEFAULT '',      -- 配送・入荷日
  freight_cost    REAL NOT NULL DEFAULT 0,       -- 船賃（あとで按分に使用）
  customs_cost    REAL NOT NULL DEFAULT 0,       -- 通関費
  delivery_cost   REAL NOT NULL DEFAULT 0,       -- 配送費
  note            TEXT NOT NULL DEFAULT '',      -- 備考
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 出荷 と 発注 の紐づけ（1発注は1出荷のみ）。書類の受領は工場＝発注ごとに持つ。
CREATE TABLE IF NOT EXISTS shipment_orders (
  shipment_id      INTEGER NOT NULL,
  order_id         INTEGER NOT NULL UNIQUE,
  invoice_received TEXT NOT NULL DEFAULT '',  -- INVOICE・PL 受領日（空=未着）
  co_received      TEXT NOT NULL DEFAULT '',  -- 原産地証明 受領日（空=なし/未着）
  docs_note        TEXT NOT NULL DEFAULT '',  -- 書類メモ
  PRIMARY KEY (shipment_id, order_id)
);
