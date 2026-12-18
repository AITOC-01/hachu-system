-- 梱包形態を「数字だけ入力」できるよう構造化。
-- pack_inner = 1箱（inner）の入数、pack_carton = 1カートンに入る箱(inner)の数。
-- カートン入数(pcs/carton) = pack_inner × pack_carton は都度計算（列は持たない）。
-- 既存の packing(文字列) は人が読める形で残す（アプリが自動で組み立てて保存）。
ALTER TABLE products ADD COLUMN pack_inner INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN pack_carton INTEGER NOT NULL DEFAULT 0;

-- 既存データ移行（現状は1件のみ: "6pcs/inner×3＝18pcs/carton"）。
UPDATE products SET pack_inner = 6, pack_carton = 3
 WHERE packing = '6pcs/inner×3＝18pcs/carton';
