"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDB } from "@/lib/db";

function read(formData: FormData) {
  const get = (k: string) => String(formData.get(k) ?? "").trim();
  const kind = get("kind") === "フォワーダー" ? "フォワーダー" : "通関業者";
  return {
    kind,
    name: get("name"),
    contact_person: get("contact_person"),
    address: get("address"),
    phone: get("phone"),
    fax: get("fax"),
    email: get("email"),
    note: get("note"),
    is_active: formData.get("is_active") ? 1 : 0,
  };
}

export async function createAgent(formData: FormData) {
  const db = await getDB();
  const a = read(formData);
  await db
    .prepare(
      `INSERT INTO agents (kind, name, contact_person, address, phone, fax, email, note, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(a.kind, a.name, a.contact_person, a.address, a.phone, a.fax, a.email, a.note, a.is_active)
    .run();
  revalidatePath("/agents");
  redirect("/agents");
}

export async function updateAgent(id: number, formData: FormData) {
  const db = await getDB();
  const a = read(formData);
  await db
    .prepare(
      `UPDATE agents SET
         kind = ?, name = ?, contact_person = ?, address = ?, phone = ?, fax = ?, email = ?, note = ?, is_active = ?
       WHERE id = ?`
    )
    .bind(a.kind, a.name, a.contact_person, a.address, a.phone, a.fax, a.email, a.note, a.is_active, id)
    .run();
  revalidatePath("/agents");
  redirect("/agents");
}

export async function deleteAgent(id: number) {
  const db = await getDB();
  await db.prepare(`DELETE FROM agents WHERE id = ?`).bind(id).run();
  revalidatePath("/agents");
  redirect("/agents");
}
