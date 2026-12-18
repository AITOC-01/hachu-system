-- 画面から編集できる選択肢マスタ（通関業者・フォワーダー・出港地など）。
CREATE TABLE IF NOT EXISTS select_options (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  category   TEXT NOT NULL,            -- forwarder / customs_broker / port
  label      TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_select_options_cat ON select_options (category, sort_order);

INSERT INTO select_options (category, label, sort_order) VALUES
  ('forwarder',      'Shenzhen Shark',                    1),
  ('forwarder',      'Guangzhou Kingline',                2),
  ('customs_broker', '㈱コスモ物流',                        1),
  ('customs_broker', '㈱スター・コンコルド・ロジスティクス', 2),
  ('port',           'SHENZHEN',                          1),
  ('port',           'NINGBO',                            2),
  ('port',           'SHANGHAI',                          3),
  ('port',           'GUANGZHOU',                         4);
