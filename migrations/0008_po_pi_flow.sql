-- 第2段階「PO・PI確認・前金手配」を実際の流れに合わせて項目を追加
--  1. こちらが発注しPOを工場へ送付（第1段階）
--  2. 工場がPOに署名して返送＋PIを送付 → po_signed
--  3. こちらがPIを確認・署名して工場へ返送 → pi_returned_date（PI番号は既存の pi）
--  4. 30%定金の工場は、送金水単と署名済PIを一緒に返送 → remit_slip
--  5. 小さい工場はPO・PIのやり取り自体が無い → no_po_pi
ALTER TABLE orders ADD COLUMN po_signed        TEXT NOT NULL DEFAULT ''; -- PO署名 返送受領（工場から）
ALTER TABLE orders ADD COLUMN pi_returned_date TEXT NOT NULL DEFAULT ''; -- PI 署名して返送（日付）
ALTER TABLE orders ADD COLUMN remit_slip       TEXT NOT NULL DEFAULT ''; -- 送金水単をPIと一緒に返送（30%定金の工場）
ALTER TABLE orders ADD COLUMN no_po_pi         TEXT NOT NULL DEFAULT ''; -- PO・PIなし（小さい工場で対象外）
