import { getDB } from "@/lib/db";

// select_options マスタから category ごとの選択肢を読み込む。
// 出荷フォームの出港地・フォワーダー・通関業者の候補に使う。
export async function loadShipmentOptions() {
  const db = await getDB();
  const res = await db.prepare(`SELECT category, label FROM select_options ORDER BY category, sort_order, id`).all();
  const grouped: Record<string, string[]> = {};
  for (const o of (res.results ?? []) as unknown as { category: string; label: string }[]) {
    (grouped[o.category] ??= []).push(o.label);
  }
  return {
    port: grouped["port"] ?? [],
    forwarder: grouped["forwarder"] ?? [],
    customs_broker: grouped["customs_broker"] ?? [],
  };
}
