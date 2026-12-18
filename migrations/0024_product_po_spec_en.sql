-- 注文書(PO)用の英語補足説明。
-- 工場品名(factory_name)＝英語の品名に対して、追加の英語説明（例：w/overheat protector with L shape cable／spare color box 等）を複数行で入れる。
-- POの商品説明欄に、英語品名の下へ差し込む。空欄でも可。
ALTER TABLE products ADD COLUMN po_spec_en TEXT NOT NULL DEFAULT '';
