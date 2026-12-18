-- 商品ごと・仕入先ごとの「発注先」（直接工場 / 李さん経由）。
-- 仕入先1用=order_route1 / 仕入先2用=order_route2。
-- 既存商品は、ひもづく仕入先の order_route から初期値を取り込む。
ALTER TABLE products ADD COLUMN order_route1 TEXT NOT NULL DEFAULT '直接工場';
ALTER TABLE products ADD COLUMN order_route2 TEXT NOT NULL DEFAULT '直接工場';

UPDATE products
   SET order_route1 = COALESCE((SELECT order_route FROM suppliers WHERE suppliers.id = products.supplier_id), '直接工場');
UPDATE products
   SET order_route2 = COALESCE((SELECT order_route FROM suppliers WHERE suppliers.id = products.supplier_id2), '直接工場');
