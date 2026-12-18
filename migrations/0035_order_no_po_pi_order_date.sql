-- 「PO・PIなし」のときの発注日
ALTER TABLE orders ADD COLUMN no_po_pi_order_date TEXT NOT NULL DEFAULT '';
