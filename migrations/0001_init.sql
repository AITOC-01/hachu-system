-- 発注システム 第1段階 データベース設計
-- D1 (SQLite) 用

-- 自社情報（発注会社）: 1件だけ持つ（注文書に自動印字する情報）
CREATE TABLE IF NOT EXISTS company (
  id         INTEGER PRIMARY KEY CHECK (id = 1),
  name       TEXT NOT NULL DEFAULT '',   -- 社名
  homepage   TEXT NOT NULL DEFAULT '',   -- ホームページ
  phone      TEXT NOT NULL DEFAULT '',   -- 電話
  fax        TEXT NOT NULL DEFAULT '',   -- ファクス
  address    TEXT NOT NULL DEFAULT '',   -- 住所
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 仕入先（売主）マスタ
CREATE TABLE IF NOT EXISTS suppliers (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  company_name   TEXT NOT NULL,              -- 社名
  contact_person TEXT NOT NULL DEFAULT '',   -- 担当者
  address        TEXT NOT NULL DEFAULT '',   -- 住所
  phone          TEXT NOT NULL DEFAULT '',   -- 電話
  fax            TEXT NOT NULL DEFAULT '',   -- ファクス
  email          TEXT NOT NULL DEFAULT '',   -- メール
  region         TEXT NOT NULL DEFAULT '',   -- 地域（福州・寧波 等）
  note           TEXT NOT NULL DEFAULT '',   -- 備考（李さん経由 等）
  is_active      INTEGER NOT NULL DEFAULT 1, -- 取引中=1 / 停止=0
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 商品マスタ
CREATE TABLE IF NOT EXISTS products (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  supplier_id    INTEGER REFERENCES suppliers(id),
  seller_item_no TEXT NOT NULL DEFAULT '',   -- 売り側品番
  jp_item_no     TEXT NOT NULL DEFAULT '',   -- 日本の品番
  name           TEXT NOT NULL,              -- 品名
  unit_price_usd REAL NOT NULL DEFAULT 0,    -- 単価（USD）
  packing        TEXT NOT NULL DEFAULT '',   -- 梱包（例: 18pcs/inner, 36pcs/carton）
  image_data     TEXT,                       -- 商品画像（data URL / base64。小さめ画像を D1 に格納）
  is_active      INTEGER NOT NULL DEFAULT 1,
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_products_supplier ON products(supplier_id);

-- 発注（ヘッダー）
CREATE TABLE IF NOT EXISTS orders (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  order_no     TEXT NOT NULL UNIQUE,        -- 発注NO（DDMMYY、同日複数は DDMMYY-01 …）
  order_date   TEXT NOT NULL,              -- 発注日（YYYY-MM-DD）
  supplier_id  INTEGER NOT NULL REFERENCES suppliers(id),
  status       TEXT NOT NULL DEFAULT 'pending', -- draft / pending / approved / rejected
  shipment     TEXT NOT NULL DEFAULT '',   -- SHIPMENT
  remarks      TEXT NOT NULL DEFAULT '',   -- REMARKS
  total_usd    REAL NOT NULL DEFAULT 0,    -- 合計（USD）
  created_by   TEXT NOT NULL DEFAULT '',   -- 申請者メール
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  approved_by  TEXT,                       -- 承認者メール（第2段階で使用）
  approved_at  TEXT
);
CREATE INDEX IF NOT EXISTS idx_orders_supplier ON orders(supplier_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

-- 発注明細
CREATE TABLE IF NOT EXISTS order_items (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id       INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id     INTEGER REFERENCES products(id),
  seller_item_no TEXT NOT NULL DEFAULT '',   -- 発注時点の品番（控え）
  name           TEXT NOT NULL DEFAULT '',   -- 発注時点の品名（控え）
  quantity       INTEGER NOT NULL DEFAULT 0, -- 発注数
  unit_price_usd REAL NOT NULL DEFAULT 0,    -- 発注時点の単価（控え）
  amount_usd     REAL NOT NULL DEFAULT 0,    -- 金額 = 数量 × 単価
  line_no        INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
