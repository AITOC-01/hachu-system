-- 仕入先ごとの「発注先」区分（直接工場 / 李さん経由）。
-- 元Excel「工場一覧」で工場名が青色＝李さん経由、黒色＝工場直接 で色分けされていたものを取り込む。
-- 新規下単の第2段階「発注先」の初期値として使う（手動で変更可）。
ALTER TABLE suppliers ADD COLUMN order_route TEXT NOT NULL DEFAULT '直接工場';

-- 青色（李さん経由）の7社を設定。
UPDATE suppliers SET order_route = '李さん経由' WHERE
     company_name LIKE 'SIC INTERNATIONAL%'
  OR company_name LIKE 'SUZHOU HONGSHEN%'
  OR company_name LIKE 'HONGLIANG PROMOTION%'
  OR company_name LIKE 'LEADER PREMIUMS%'
  OR company_name LIKE 'NINGBO INTERWELL%'
  OR company_name LIKE 'NINGBO BLUEARROW%'
  OR company_name LIKE 'NINGBO GAOLI%';
