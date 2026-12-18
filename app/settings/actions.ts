"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDB } from "@/lib/db";

export async function saveCompany(formData: FormData) {
  const db = await getDB();
  const get = (k: string) => String(formData.get(k) ?? "").trim();

  await db
    .prepare(
      `INSERT INTO company (id, name, homepage, phone, fax, address, updated_at)
       VALUES (1, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         homepage = excluded.homepage,
         phone = excluded.phone,
         fax = excluded.fax,
         address = excluded.address,
         updated_at = datetime('now')`
    )
    .bind(get("name"), get("homepage"), get("phone"), get("fax"), get("address"))
    .run();

  revalidatePath("/settings");
  redirect("/settings?saved=1");
}

export async function addApprover(formData: FormData) {
  const db = await getDB();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const name = String(formData.get("name") ?? "").trim();
  if (!email) redirect("/settings");
  await db
    .prepare(
      `INSERT INTO approvers (email, name) VALUES (?, ?)
       ON CONFLICT(email) DO UPDATE SET name = excluded.name`
    )
    .bind(email, name)
    .run();
  revalidatePath("/settings");
  redirect("/settings#approvers");
}

export async function removeApprover(formData: FormData) {
  const db = await getDB();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  await db.prepare(`DELETE FROM approvers WHERE email = ?`).bind(email).run();
  revalidatePath("/settings");
  redirect("/settings#approvers");
}
