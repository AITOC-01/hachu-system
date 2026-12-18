-- ステージ7（通関）に「通関書類提出」と「関税額」を追加
ALTER TABLE orders ADD COLUMN customs_docs TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN customs_duty_amount TEXT NOT NULL DEFAULT '';
