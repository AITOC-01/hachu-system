-- 仕入先マスタに「携帯番号」と「貿易条件」を追加。
-- 携帯は 電話・ファクスの後ろに表示。貿易条件は FOB/EXW など（自由入力）。
ALTER TABLE suppliers ADD COLUMN mobile TEXT NOT NULL DEFAULT '';
ALTER TABLE suppliers ADD COLUMN trade_terms TEXT NOT NULL DEFAULT '';
