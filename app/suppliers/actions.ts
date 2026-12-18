"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDB } from "@/lib/db";

function read(formData: FormData) {
  const get = (k: string) => String(formData.get(k) ?? "").trim();
  return {
    company_name: get("company_name"),
    contact_person: get("contact_person"),
    address: get("address"),
    phone: get("phone"),
    fax: get("fax"),
    mobile: get("mobile"),
    email: get("email"),
    homepage: get("homepage"),
    contact_person2: get("contact_person2"),
    email2: get("email2"),
    mobile2: get("mobile2"),
    region: get("region"),
    note: get("note"),
    payment_terms: get("payment_terms"),
    trade_terms: get("trade_terms"),
    order_route: get("order_route") || "直接工場",
    is_active: formData.get("is_active") ? 1 : 0,
  };
}

export async function createSupplier(formData: FormData) {
  const db = await getDB();
  const s = read(formData);
  await db
    .prepare(
      `INSERT INTO suppliers
        (company_name, contact_person, address, phone, fax, mobile, email, homepage, contact_person2, email2, mobile2, region, note, payment_terms, trade_terms, order_route, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(s.company_name, s.contact_person, s.address, s.phone, s.fax, s.mobile, s.email, s.homepage, s.contact_person2, s.email2, s.mobile2, s.region, s.note, s.payment_terms, s.trade_terms, s.order_route, s.is_active)
    .run();
  revalidatePath("/suppliers");
  redirect("/suppliers");
}

// 仕入先の編集画面にある「この工場で作れる商品」を一括更新（日本の品番・工場品番・品名）
export async function updateFactoryProducts(supplierId: number, formData: FormData) {
  const db = await getDB();
  const ids = String(formData.get("ids") ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

  // 既存商品の更新
  for (const idStr of ids) {
    const pid = Number(idStr);
    if (!pid) continue;
    const jp = String(formData.get(`jp_${pid}`) ?? "").trim();
    const seller = String(formData.get(`seller_${pid}`) ?? "").trim();
    const name = String(formData.get(`name_${pid}`) ?? "").trim();
    const foym = String(formData.get(`foym_${pid}`) ?? "").trim();
    await db
      .prepare(`UPDATE products SET jp_item_no = ?, seller_item_no = ?, name = ?, first_order_ym = ? WHERE id = ?`)
      .bind(jp, seller, name, foym, pid)
      .run();
  }

  // 新規行の追加（品名が空の行は作らない）
  const newKeys = String(formData.get("new_keys") ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  for (const k of newKeys) {
    const jp = String(formData.get(`new_jp_${k}`) ?? "").trim();
    const seller = String(formData.get(`new_seller_${k}`) ?? "").trim();
    const name = String(formData.get(`new_name_${k}`) ?? "").trim();
    const foym = String(formData.get(`new_foym_${k}`) ?? "").trim();
    if (!name && !jp && !seller && !foym) continue; // 完全に空の行は無視
    if (!name) continue; // 品名は必須（空なら作らない）
    await db
      .prepare(
        `INSERT INTO products (supplier_id, seller_item_no, jp_item_no, name, first_order_ym, is_active)
         VALUES (?, ?, ?, ?, ?, 1)`
      )
      .bind(supplierId, seller, jp, name, foym)
      .run();
  }

  // 削除（発注で使われている商品は安全のため削除しない）
  const deleteIds = String(formData.get("delete_ids") ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  for (const idStr of deleteIds) {
    const pid = Number(idStr);
    if (!pid) continue;
    const used = (await db
      .prepare(`SELECT COUNT(*) AS c FROM order_items WHERE product_id = ?`)
      .bind(pid)
      .first()) as { c: number } | null;
    if (used && used.c > 0) continue; // 発注で使用中はスキップ
    await db.prepare(`DELETE FROM products WHERE id = ?`).bind(pid).run();
  }

  revalidatePath(`/suppliers/${supplierId}/edit`);
  revalidatePath("/products");
  redirect(`/suppliers/${supplierId}/edit`);
}

export async function deleteSupplier(id: number) {
  const db = await getDB();
  // 発注や商品で使われている仕入先は、消すとデータが壊れるため削除しない
  const used = (await db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM orders WHERE supplier_id = ?1) AS order_count,
         (SELECT COUNT(*) FROM products WHERE supplier_id = ?1 OR supplier_id2 = ?1) AS product_count`
    )
    .bind(id)
    .first()) as { order_count: number; product_count: number } | null;

  if (used && (used.order_count > 0 || used.product_count > 0)) {
    return {
      ok: false,
      message: `この仕入先は発注${used.order_count}件・商品${used.product_count}件で使われているため削除できません。使わなくなった場合は、編集画面で「取引中」のチェックを外して停止にしてください。`,
    };
  }

  await db.prepare(`DELETE FROM suppliers WHERE id = ?`).bind(id).run();
  revalidatePath("/suppliers");
  redirect("/suppliers");
}

export async function updateSupplier(id: number, formData: FormData) {
  const db = await getDB();
  const s = read(formData);
  await db
    .prepare(
      `UPDATE suppliers SET
         company_name = ?, contact_person = ?, address = ?, phone = ?, fax = ?, mobile = ?,
         email = ?, homepage = ?, contact_person2 = ?, email2 = ?, mobile2 = ?, region = ?, note = ?, payment_terms = ?, trade_terms = ?, order_route = ?, is_active = ?
       WHERE id = ?`
    )
    .bind(s.company_name, s.contact_person, s.address, s.phone, s.fax, s.mobile, s.email, s.homepage, s.contact_person2, s.email2, s.mobile2, s.region, s.note, s.payment_terms, s.trade_terms, s.order_route, s.is_active, id)
    .run();
  revalidatePath("/suppliers");
  redirect("/suppliers");
}
