-- 商品マスタに「初回発注年月」（初次下单年月）を追加。形式は YYYY-MM（例: 2024-06）。
ALTER TABLE products ADD COLUMN first_order_ym TEXT NOT NULL DEFAULT '';
