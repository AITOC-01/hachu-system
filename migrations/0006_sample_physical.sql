-- 実物サンプルの確認（新商品や仕様・化粧箱変更のとき。確認したら '1'）
ALTER TABLE orders ADD COLUMN sample_physical TEXT NOT NULL DEFAULT '';
