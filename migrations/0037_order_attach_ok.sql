-- 添付の可否（可／不可）。可のときだけ「添付個口（箱数）」を入力する。
ALTER TABLE orders ADD COLUMN attach_ok TEXT NOT NULL DEFAULT '';
