-- 仕入先2用の単価。工場ごとに単価が違うため、仕入先1=unit_price_usd / 仕入先2=unit_price_usd2 と分ける。
ALTER TABLE products ADD COLUMN unit_price_usd2 REAL NOT NULL DEFAULT 0;
