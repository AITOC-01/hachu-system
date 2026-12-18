-- ① 仕入先マスタに「ホームページURL」欄を追加
ALTER TABLE suppliers ADD COLUMN homepage TEXT NOT NULL DEFAULT '';

-- ② 通関業者・輸出業者（フォワーダー）の連絡先マスタ
CREATE TABLE IF NOT EXISTS agents (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  kind           TEXT NOT NULL DEFAULT '通関業者',  -- '通関業者' / 'フォワーダー'（輸出業者）
  name           TEXT NOT NULL,                     -- 業者名
  contact_person TEXT NOT NULL DEFAULT '',          -- 担当者
  address        TEXT NOT NULL DEFAULT '',          -- 住所
  phone          TEXT NOT NULL DEFAULT '',          -- 電話
  fax            TEXT NOT NULL DEFAULT '',          -- FAX
  email          TEXT NOT NULL DEFAULT '',          -- メール
  note           TEXT NOT NULL DEFAULT '',          -- 備考
  is_active      INTEGER NOT NULL DEFAULT 1,
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);
