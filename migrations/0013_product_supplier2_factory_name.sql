-- 商品マスタの拡張。
-- ① 同じ商品を2つの工場で発注することがあるため「仕入先2」を追加（任意）。品番・単価は共用。
-- ② 品名を「工場产品名(factory_name)」と「日本产品名(= 既存 name)」に分ける。
--    既存の name はそのまま「日本产品名」として使い、factory_name は空で新設（運用しながら入力）。
ALTER TABLE products ADD COLUMN supplier_id2 INTEGER REFERENCES suppliers(id);
ALTER TABLE products ADD COLUMN factory_name TEXT NOT NULL DEFAULT '';
