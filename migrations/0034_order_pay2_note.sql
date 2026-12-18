-- 残金の備考（残金$を手動で変更したときの理由など）
ALTER TABLE orders ADD COLUMN pay2_note TEXT NOT NULL DEFAULT '';
