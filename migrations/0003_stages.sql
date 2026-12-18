-- 輸入管理：発注の「各段階（ステージ）」を保存する項目を orders に追加
-- （まずは全体の骨組み。すべて TEXT・初期値空で柔軟に持つ）

-- 1. 発注
ALTER TABLE orders ADD COLUMN pi               TEXT NOT NULL DEFAULT '';  -- PI
ALTER TABLE orders ADD COLUMN order_destination TEXT NOT NULL DEFAULT ''; -- 発注先（直接工場 / 李さん経由）

-- 2. 生産・検品
ALTER TABLE orders ADD COLUMN production_status TEXT NOT NULL DEFAULT ''; -- 生産状況
ALTER TABLE orders ADD COLUMN sample_check      TEXT NOT NULL DEFAULT ''; -- サンプル確認
ALTER TABLE orders ADD COLUMN pre_ship_check    TEXT NOT NULL DEFAULT ''; -- 出荷前確認
ALTER TABLE orders ADD COLUMN defect_handling   TEXT NOT NULL DEFAULT ''; -- 不良対応
ALTER TABLE orders ADD COLUMN gift_box          TEXT NOT NULL DEFAULT ''; -- 化粧箱

-- 3. 出港（出荷）
ALTER TABLE orders ADD COLUMN forwarder         TEXT NOT NULL DEFAULT ''; -- フォワーダー
ALTER TABLE orders ADD COLUMN customs_broker    TEXT NOT NULL DEFAULT ''; -- 通関業者
ALTER TABLE orders ADD COLUMN packages          TEXT NOT NULL DEFAULT ''; -- 個口
ALTER TABLE orders ADD COLUMN cartons           TEXT NOT NULL DEFAULT ''; -- 添付カートン
ALTER TABLE orders ADD COLUMN etd_planned       TEXT NOT NULL DEFAULT ''; -- 出港予定日
ALTER TABLE orders ADD COLUMN etd_changed       TEXT NOT NULL DEFAULT ''; -- 出港変更日
ALTER TABLE orders ADD COLUMN departure_port    TEXT NOT NULL DEFAULT ''; -- 出港地

-- 4. 船積書類
ALTER TABLE orders ADD COLUMN bl_date           TEXT NOT NULL DEFAULT ''; -- B/L日付
ALTER TABLE orders ADD COLUMN an_date           TEXT NOT NULL DEFAULT ''; -- A/N日付

-- 5. 入港・入荷
ALTER TABLE orders ADD COLUMN eta_port          TEXT NOT NULL DEFAULT ''; -- 入港予定日
ALTER TABLE orders ADD COLUMN eta_arrival       TEXT NOT NULL DEFAULT ''; -- 入荷予定日
ALTER TABLE orders ADD COLUMN arrival_date      TEXT NOT NULL DEFAULT ''; -- 入荷日

-- 6. 金額
ALTER TABLE orders ADD COLUMN invoice_total     TEXT NOT NULL DEFAULT ''; -- INVOICE合計
ALTER TABLE orders ADD COLUMN customs_duty      TEXT NOT NULL DEFAULT ''; -- 関税

-- 7. 支払（前金30% / 残金 全額）
ALTER TABLE orders ADD COLUMN pay1_date         TEXT NOT NULL DEFAULT ''; -- 前金 支払日
ALTER TABLE orders ADD COLUMN pay1_usd          TEXT NOT NULL DEFAULT ''; -- 前金 ＄
ALTER TABLE orders ADD COLUMN pay1_rate         TEXT NOT NULL DEFAULT ''; -- 前金 レート
ALTER TABLE orders ADD COLUMN pay1_pct          TEXT NOT NULL DEFAULT ''; -- 前金 30%
ALTER TABLE orders ADD COLUMN pay2_date         TEXT NOT NULL DEFAULT ''; -- 残金 支払日
ALTER TABLE orders ADD COLUMN pay2_usd          TEXT NOT NULL DEFAULT ''; -- 残金 ＄
ALTER TABLE orders ADD COLUMN pay2_rate         TEXT NOT NULL DEFAULT ''; -- 残金 レート
ALTER TABLE orders ADD COLUMN pay2_full         TEXT NOT NULL DEFAULT ''; -- 残金 全額

-- 8. 物流コスト
ALTER TABLE orders ADD COLUMN freight_dest      TEXT NOT NULL DEFAULT ''; -- 船賃・目的港
ALTER TABLE orders ADD COLUMN customs_delivery  TEXT NOT NULL DEFAULT ''; -- 通関・配送
ALTER TABLE orders ADD COLUMN landed_cost_pc    TEXT NOT NULL DEFAULT ''; -- 入荷コスト/pc

-- 9. 備考
ALTER TABLE orders ADD COLUMN memo              TEXT NOT NULL DEFAULT ''; -- 備考欄
