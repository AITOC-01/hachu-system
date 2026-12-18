-- 発注メニュー（新規発注の品番・品名プルダウン）にその商品を表示しないフラグ。
-- 1=隠す / 0=表示。取扱中(is_active)や集計には影響しない、メニュー表示専用の設定。
ALTER TABLE products ADD COLUMN hide_in_order INTEGER NOT NULL DEFAULT 0;
