-- 仕入先マスタに「担当者2」（担当者・メール・携帯）を追加
ALTER TABLE suppliers ADD COLUMN contact_person2 TEXT NOT NULL DEFAULT '';
ALTER TABLE suppliers ADD COLUMN email2 TEXT NOT NULL DEFAULT '';
ALTER TABLE suppliers ADD COLUMN mobile2 TEXT NOT NULL DEFAULT '';
