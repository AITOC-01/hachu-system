-- ステージ7（通関）に「輸入許可書」を追加
ALTER TABLE orders ADD COLUMN import_permit TEXT NOT NULL DEFAULT '';
