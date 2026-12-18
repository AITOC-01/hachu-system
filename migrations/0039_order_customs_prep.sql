-- 通関の問い合わせ・対応記録（ステージ7）＋装柜日・資料照合・支払時点（ステージ6）。
ALTER TABLE orders ADD COLUMN customs_inquiry      TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN customs_inquiry_date TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN customs_inquiry_note TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN loading_date         TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN docs_verify          TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN pay2_timing          TEXT NOT NULL DEFAULT '';
