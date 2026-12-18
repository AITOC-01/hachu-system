-- 実際の業務フロー（7ステップ）対応：PI回签の段階で分かる「货好予定日（完成予定日）」を追加
ALTER TABLE orders ADD COLUMN goods_ready_date TEXT NOT NULL DEFAULT ''; -- 完成予定日（货好予定日）
