-- 出荷前 量産画像確認が「再確認要」のときの再確認日
ALTER TABLE orders ADD COLUMN sample_recheck_date TEXT NOT NULL DEFAULT '';
