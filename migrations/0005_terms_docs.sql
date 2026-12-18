-- 仕入先ごとの前金条件（前金30% / 出港時100% など）
ALTER TABLE suppliers ADD COLUMN payment_terms TEXT NOT NULL DEFAULT '';

-- 放货の書類チェック（受領したら '1'）
ALTER TABLE orders ADD COLUMN rel_bl      TEXT NOT NULL DEFAULT ''; -- 電放B/L
ALTER TABLE orders ADD COLUMN rel_invoice TEXT NOT NULL DEFAULT ''; -- INVOICE
ALTER TABLE orders ADD COLUMN rel_packing TEXT NOT NULL DEFAULT ''; -- PL（パッキングリスト）
ALTER TABLE orders ADD COLUMN rel_co      TEXT NOT NULL DEFAULT ''; -- 原産地証明
