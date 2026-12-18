"use server";

import { revalidatePath } from "next/cache";
import { getDB } from "@/lib/db";

const CATEGORIES = ["forwarder", "customs_broker", "port"];

export async function addOption(formData: FormData) {
  const category = String(formData.get("category") ?? "").trim();
  const label = String(formData.get("label") ?? "").trim();
  if (!CATEGORIES.includes(category) || label === "") return;
  const db = await getDB();
  const row = (await db
    .prepare(`SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM select_options WHERE category = ?`)
    .bind(category)
    .first()) as { next: number } | null;
  await db
    .prepare(`INSERT INTO select_options (category, label, sort_order) VALUES (?, ?, ?)`)
    .bind(category, label, row?.next ?? 1)
    .run();
  revalidatePath("/masters");
}

export async function renameOption(formData: FormData) {
  const id = Number(formData.get("id"));
  const label = String(formData.get("label") ?? "").trim();
  if (!id || label === "") return;
  const db = await getDB();
  await db.prepare(`UPDATE select_options SET label = ? WHERE id = ?`).bind(label, id).run();
  revalidatePath("/masters");
}

export async function deleteOption(formData: FormData) {
  const id = Number(formData.get("id"));
  if (!id) return;
  const db = await getDB();
  await db.prepare(`DELETE FROM select_options WHERE id = ?`).bind(id).run();
  revalidatePath("/masters");
}
