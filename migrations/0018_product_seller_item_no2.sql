-- 工場品番を仕入先ごとに。seller_item_no=仕入先1用、seller_item_no2=仕入先2用。
-- 同じ日本品番でも工場が違えば工場品番が異なるため。
ALTER TABLE products ADD COLUMN seller_item_no2 TEXT NOT NULL DEFAULT '';
