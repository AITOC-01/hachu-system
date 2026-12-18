-- 既存データでは携帯番号が備考(note)に「携帯 13311804029」の形で入っていた。
-- これを新しい mobile 欄へ移し、note は空にする（携帯だけの備考の場合）。
-- mobile が既に入っている行は対象外（二重処理の防止）。
UPDATE suppliers
   SET mobile = TRIM(SUBSTR(note, 3)),
       note = ''
 WHERE note LIKE '携帯%'
   AND mobile = '';
