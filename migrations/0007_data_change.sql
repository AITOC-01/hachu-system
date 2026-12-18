-- 発注一覧（Excel管理表）に合わせて「データ変更」列を追加
-- 仕様・数量などの変更メモ（PIと品番の間の列）
ALTER TABLE orders ADD COLUMN data_change TEXT NOT NULL DEFAULT ''; -- データ変更
