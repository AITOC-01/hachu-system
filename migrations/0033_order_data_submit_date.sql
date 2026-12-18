-- 包装データの「データ提出日」
ALTER TABLE orders ADD COLUMN data_submit_date TEXT NOT NULL DEFAULT '';
