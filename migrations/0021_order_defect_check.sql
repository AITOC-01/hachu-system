-- 進捗「①発注」に「不良品内容確認（期間）」の入力欄を追加するための列。
-- 例：260101-261208 のような期間を自由に入力する文字列。空欄でも可。
ALTER TABLE orders ADD COLUMN defect_check_period TEXT;
