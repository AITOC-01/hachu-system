-- 入荷（ステージ8）の充実：配送予定日・実際配送日・検収数量・不良数。
ALTER TABLE orders ADD COLUMN delivery_planned TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN delivery_actual  TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN inspect_qty       TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN defect_qty        TEXT NOT NULL DEFAULT '';
