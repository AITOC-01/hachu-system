-- 船予約段階の入港予定日
ALTER TABLE orders ADD COLUMN eta_planned TEXT NOT NULL DEFAULT '';
