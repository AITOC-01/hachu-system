"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDB } from "@/lib/db";

function read(formData: FormData) {
  const get = (k: string) => String(formData.get(k) ?? "").trim();
  const num = (k: string) => {
    const v = parseFloat(get(k).replace(/,/g, ""));
    return Number.isFinite(v) ? v : 0;
  };
  let rate = num("rate_pct");
  if (!rate) rate = 3; // 未入力なら既定3%
  return {
    ship_date: get("ship_date"),
    invoice_total: num("invoice_total"),
    rate_pct: rate,
    note: get("note"),
  };
}

export async function createLiShipment(formData: FormData) {
  const db = await getDB();
  const s = read(formData);
  await db
    .prepare(`INSERT INTO li_shipments (ship_date, invoice_total, rate_pct, note) VALUES (?, ?, ?, ?)`)
    .bind(s.ship_date, s.invoice_total, s.rate_pct, s.note)
    .run();
  revalidatePath("/li-fees");
  redirect("/li-fees");
}

export async function updateLiShipment(id: number, formData: FormData) {
  const db = await getDB();
  const s = read(formData);
  await db
    .prepare(`UPDATE li_shipments SET ship_date = ?, invoice_total = ?, rate_pct = ?, note = ? WHERE id = ?`)
    .bind(s.ship_date, s.invoice_total, s.rate_pct, s.note, id)
    .run();
  revalidatePath("/li-fees");
  redirect("/li-fees");
}

export async function deleteLiShipment(id: number) {
  const db = await getDB();
  await db.prepare(`DELETE FROM li_shipments WHERE id = ?`).bind(id).run();
  revalidatePath("/li-fees");
  redirect("/li-fees");
}
