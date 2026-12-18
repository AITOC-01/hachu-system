-- カートン(外箱)のサイズと重量。
-- carton_length/width/height = cm。体積(CBM, m³) = L×W×H ÷ 1,000,000 はアプリ側で都度計算（列は持たない）。
-- carton_weight = kg。
ALTER TABLE products ADD COLUMN carton_length REAL NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN carton_width  REAL NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN carton_height REAL NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN carton_weight REAL NOT NULL DEFAULT 0;
