-- 進捗「③生産」に「実際完成日」の入力欄を追加するための列。
-- 完成予定日(goods_ready_date)に対して、実際に完成した日を記録する。空欄でも可。
ALTER TABLE orders ADD COLUMN actual_ready_date TEXT;
