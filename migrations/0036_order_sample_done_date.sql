-- 生産完了（再確認要）のやり直し後「完成日」
ALTER TABLE orders ADD COLUMN sample_done_date TEXT NOT NULL DEFAULT '';
