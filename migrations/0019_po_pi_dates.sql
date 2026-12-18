-- 第2段階(PO・PI)を実際の流れに合わせて日付で管理。
-- po_sent_date   = POを工場担当へ送付した日
-- po_signed_date = 工場から署名済POを受領した日
-- pi_received_date = 工場からPIを受領した日（工場→当方）
-- （既存: pi=PI番号, pi_returned_date=当方が署名して返送した日, pay1_*=前金, no_po_pi=対象外）
ALTER TABLE orders ADD COLUMN po_sent_date TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN po_signed_date TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN pi_received_date TEXT NOT NULL DEFAULT '';
