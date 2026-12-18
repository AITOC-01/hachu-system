"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDB } from "@/lib/db";

const MAX_IMAGE_BYTES = 1024 * 1024; // 1MB まで（D1に格納するため小さめ推奨）

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function readImage(formData: FormData): Promise<string | null | undefined> {
  // 戻り値: string=新しい画像 / null=削除 / undefined=変更なし
  if (formData.get("remove_image")) return null;
  const file = formData.get("image");
  if (!(file instanceof File) || file.size === 0) return undefined;
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("画像が大きすぎます（1MBまで）。小さい画像を選んでください。");
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = file.type || "image/png";
  return `data:${mime};base64,${toBase64(bytes)}`;
}

function readFields(formData: FormData) {
  const get = (k: string) => String(formData.get(k) ?? "").trim();
  const supplierRaw = get("supplier_id");
  const supplier2Raw = get("supplier_id2");
  // 梱包形態：数字2つ（1箱の入数・箱数）から pcs/carton を計算し、文字列も自動で組み立てる。
  const packInner = Math.max(0, Math.trunc(Number(get("pack_inner")) || 0));
  const packCarton = Math.max(0, Math.trunc(Number(get("pack_carton")) || 0));
  const packTotal = packInner > 0 && packCarton > 0 ? packInner * packCarton : 0;
  const packing =
    packTotal > 0 ? `${packInner} pcs/inner × ${packCarton} ， ${packTotal} pcs/carton` : "";
  return {
    supplier_id: supplierRaw ? Number(supplierRaw) : null,
    supplier_id2: supplier2Raw ? Number(supplier2Raw) : null,
    order_route1: get("order_route1") || "直接工場",
    order_route2: get("order_route2") || "直接工場",
    seller_item_no: get("seller_item_no"),
    seller_item_no2: get("seller_item_no2"),
    jp_item_no: get("jp_item_no"),
    factory_name: get("factory_name"),
    po_spec_en: get("po_spec_en"),
    name: get("name"),
    unit_price_usd: Number(get("unit_price_usd") || 0),
    unit_price_usd2: Number(get("unit_price_usd2") || 0),
    packing,
    pack_inner: packInner,
    pack_carton: packCarton,
    carton_length: Math.max(0, Number(get("carton_length")) || 0),
    carton_width: Math.max(0, Number(get("carton_width")) || 0),
    carton_height: Math.max(0, Number(get("carton_height")) || 0),
    carton_weight: Math.max(0, Number(get("carton_weight")) || 0),
    is_active: formData.get("is_active") ? 1 : 0,
  };
}

export async function createProduct(formData: FormData) {
  const db = await getDB();
  const p = readFields(formData);
  const image = await readImage(formData);
  await db
    .prepare(
      `INSERT INTO products
        (supplier_id, supplier_id2, order_route1, order_route2, seller_item_no, seller_item_no2, jp_item_no, factory_name, po_spec_en, name, unit_price_usd, unit_price_usd2, packing, pack_inner, pack_carton, carton_length, carton_width, carton_height, carton_weight, image_data, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      p.supplier_id, p.supplier_id2, p.order_route1, p.order_route2, p.seller_item_no, p.seller_item_no2, p.jp_item_no, p.factory_name, p.po_spec_en, p.name,
      p.unit_price_usd, p.unit_price_usd2, p.packing, p.pack_inner, p.pack_carton,
      p.carton_length, p.carton_width, p.carton_height, p.carton_weight, image ?? null, p.is_active
    )
    .run();
  revalidatePath("/products");
  redirect("/products");
}

export async function updateProduct(id: number, formData: FormData) {
  const db = await getDB();
  const p = readFields(formData);
  const image = await readImage(formData);

  if (image === undefined) {
    // 画像は変更しない
    await db
      .prepare(
        `UPDATE products SET
           supplier_id = ?, supplier_id2 = ?, order_route1 = ?, order_route2 = ?, seller_item_no = ?, seller_item_no2 = ?, jp_item_no = ?, factory_name = ?, po_spec_en = ?, name = ?,
           unit_price_usd = ?, unit_price_usd2 = ?, packing = ?, pack_inner = ?, pack_carton = ?,
           carton_length = ?, carton_width = ?, carton_height = ?, carton_weight = ?, is_active = ?
         WHERE id = ?`
      )
      .bind(p.supplier_id, p.supplier_id2, p.order_route1, p.order_route2, p.seller_item_no, p.seller_item_no2, p.jp_item_no, p.factory_name, p.po_spec_en, p.name, p.unit_price_usd, p.unit_price_usd2, p.packing, p.pack_inner, p.pack_carton, p.carton_length, p.carton_width, p.carton_height, p.carton_weight, p.is_active, id)
      .run();
  } else {
    await db
      .prepare(
        `UPDATE products SET
           supplier_id = ?, supplier_id2 = ?, order_route1 = ?, order_route2 = ?, seller_item_no = ?, seller_item_no2 = ?, jp_item_no = ?, factory_name = ?, po_spec_en = ?, name = ?,
           unit_price_usd = ?, unit_price_usd2 = ?, packing = ?, pack_inner = ?, pack_carton = ?,
           carton_length = ?, carton_width = ?, carton_height = ?, carton_weight = ?, is_active = ?, image_data = ?
         WHERE id = ?`
      )
      .bind(p.supplier_id, p.supplier_id2, p.order_route1, p.order_route2, p.seller_item_no, p.seller_item_no2, p.jp_item_no, p.factory_name, p.po_spec_en, p.name, p.unit_price_usd, p.unit_price_usd2, p.packing, p.pack_inner, p.pack_carton, p.carton_length, p.carton_width, p.carton_height, p.carton_weight, p.is_active, image, id)
      .run();
  }
  revalidatePath("/products");
  redirect("/products");
}

// 発注メニュー（新規発注の品番・品名プルダウン）に表示するかどうかを切り替える。
// hidden=true でメニューから隠す。取扱中(is_active)や集計には影響しない。
export async function setProductHidden(id: number, hidden: boolean) {
  const db = await getDB();
  await db
    .prepare(`UPDATE products SET hide_in_order = ? WHERE id = ?`)
    .bind(hidden ? 1 : 0, id)
    .run();
  revalidatePath("/products");
  revalidatePath("/orders/new");
}

// 商品の削除（発注で使われている商品は安全のため削除しない）
export async function deleteProduct(id: number) {
  const db = await getDB();
  const used = (await db
    .prepare(`SELECT COUNT(*) AS c FROM order_items WHERE product_id = ?`)
    .bind(id)
    .first()) as { c: number } | null;

  if (used && used.c > 0) {
    return {
      ok: false as const,
      message: `この商品は発注${used.c}件で使われているため削除できません。使わなくなった場合は、商品一覧の「非表示」にチェックを入れて隠してください。`,
    };
  }

  await db.prepare(`DELETE FROM products WHERE id = ?`).bind(id).run();
  revalidatePath("/products");
  revalidatePath("/orders/new");
  redirect("/products");
}
