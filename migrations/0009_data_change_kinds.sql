-- データ変更の区分（有のとき：彩盒/カートン/取説/その他）。既存 data_change は内容メモとして継続。
ALTER TABLE orders ADD COLUMN dc_color  TEXT NOT NULL DEFAULT ''; -- データ変更：化粧箱（彩盒）
ALTER TABLE orders ADD COLUMN dc_carton TEXT NOT NULL DEFAULT ''; -- データ変更：カートン
ALTER TABLE orders ADD COLUMN dc_manual TEXT NOT NULL DEFAULT ''; -- データ変更：取説
ALTER TABLE orders ADD COLUMN dc_other  TEXT NOT NULL DEFAULT ''; -- データ変更：その他
