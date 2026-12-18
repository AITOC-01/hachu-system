-- 進捗「④生産完了」の備考欄。
-- 出荷前 量産画像確認／サンプル確認 で「再確認要」「やり直し」を選んだときに入力する内容。空欄でも可。
ALTER TABLE orders ADD COLUMN sample_check_note TEXT;
ALTER TABLE orders ADD COLUMN pre_ship_check_note TEXT;
