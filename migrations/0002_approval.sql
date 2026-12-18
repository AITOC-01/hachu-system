-- 第2段階: 承認の仕組み

-- 承認者（上司）のメールアドレス一覧
CREATE TABLE IF NOT EXISTS approvers (
  email      TEXT PRIMARY KEY,
  name       TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 差し戻し理由
ALTER TABLE orders ADD COLUMN reject_reason TEXT NOT NULL DEFAULT '';
