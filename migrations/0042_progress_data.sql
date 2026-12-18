-- 進捗の各項目を1つのまとめ列(JSON)に保存する土台。
-- 以降、新しい進捗項目はこの列の中に入れるので、テーブルの列数（D1の100列上限）が増えない。
-- 既存データは変換不要：読み出し時に、この列に無い項目は従来の各列から読む（重ね合わせ）。
ALTER TABLE orders ADD COLUMN progress_data TEXT NOT NULL DEFAULT '{}';
