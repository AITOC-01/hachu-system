-- 輸入原価の自動計算用の入力（すべて任意・空なら計算に含めない）。
-- 為替レート(USD→JPY)、海上運賃・通関費用・国内配送費・関税額（いずれも円）。
ALTER TABLE orders ADD COLUMN fx_usdjpy     TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN freight_cost  TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN customs_fee   TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN delivery_cost TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN duty_jpy      TEXT NOT NULL DEFAULT '';
