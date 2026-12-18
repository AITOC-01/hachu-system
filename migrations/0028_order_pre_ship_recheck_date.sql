-- サンプル確認が「再確認要」のときの再確認日
ALTER TABLE orders ADD COLUMN pre_ship_recheck_date TEXT NOT NULL DEFAULT '';
