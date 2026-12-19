"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDB } from "@/lib/db";

function readShipment(formData: FormData) {
  const get = (k: string) => String(formData.get(k) ?? "").trim();
  const num = (k: string) => {
    const v = parseFloat(get(k).replace(/,/g, ""));
    return Number.isFinite(v) ? v : 0;
  };
  return {
    container_type: get("container_type") === "LCL" ? "LCL" : "20GP",
    departure_port: get("departure_port"),
    etd_planned: get("etd_planned"),
    etd_actual: get("etd_actual"),
    eta_planned: get("eta_planned"),
    eta_actual: get("eta_actual"),
    vessel: get("vessel"),
    bl_date: get("bl_date"),
    an_date: get("an_date"),
    forwarder: get("forwarder"),
    customs_broker: get("customs_broker"),
    customs_cleared: get("customs_cleared"),
    delivery_date: get("delivery_date"),
    freight_cost: num("freight_cost"),
    customs_cost: num("customs_cost"),
    delivery_cost: num("delivery_cost"),
    note: get("note"),
  };
}

async function nextShipmentNo(db: Awaited<ReturnType<typeof getDB>>) {
  const year = new Date().getFullYear();
  const row = (await db
    .prepare(`SELECT COUNT(*) AS c FROM shipments WHERE shipment_no LIKE ?`)
    .bind(`${year}-%`)
    .first()) as { c: number } | null;
  const seq = (row?.c ?? 0) + 1;
  return `${year}-${String(seq).padStart(3, "0")}`;
}

export async function createShipment(formData: FormData) {
  const db = await getDB();
  const s = readShipment(formData);
  const no = await nextShipmentNo(db);
  const row = (await db
    .prepare(
      `INSERT INTO shipments
        (shipment_no, container_type, departure_port, etd_planned, etd_actual, eta_planned, eta_actual,
         vessel, bl_date, an_date, forwarder, customs_broker, customs_cleared, delivery_date,
         freight_cost, customs_cost, delivery_cost, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       RETURNING id`
    )
    .bind(
      no, s.container_type, s.departure_port, s.etd_planned, s.etd_actual, s.eta_planned, s.eta_actual,
      s.vessel, s.bl_date, s.an_date, s.forwarder, s.customs_broker, s.customs_cleared, s.delivery_date,
      s.freight_cost, s.customs_cost, s.delivery_cost, s.note
    )
    .first()) as { id: number };
  const shipmentId = row.id;

  // 選択された発注を紐づけ（すでに他の出荷にある発注はスキップ＝UNIQUEで弾く）
  const orderIds = formData.getAll("order_ids").map((v) => Number(v)).filter(Boolean);
  for (const oid of orderIds) {
    try {
      await db.prepare(`INSERT INTO shipment_orders (shipment_id, order_id) VALUES (?, ?)`).bind(shipmentId, oid).run();
    } catch {
      // 既に別の出荷に紐づいている場合は無視
    }
  }

  revalidatePath("/shipments");
  redirect(`/shipments/${shipmentId}`);
}

export async function updateShipment(id: number, formData: FormData) {
  const db = await getDB();
  const s = readShipment(formData);
  await db
    .prepare(
      `UPDATE shipments SET
         container_type = ?, departure_port = ?, etd_planned = ?, etd_actual = ?, eta_planned = ?, eta_actual = ?,
         vessel = ?, bl_date = ?, an_date = ?, forwarder = ?, customs_broker = ?, customs_cleared = ?, delivery_date = ?,
         freight_cost = ?, customs_cost = ?, delivery_cost = ?, note = ?
       WHERE id = ?`
    )
    .bind(
      s.container_type, s.departure_port, s.etd_planned, s.etd_actual, s.eta_planned, s.eta_actual,
      s.vessel, s.bl_date, s.an_date, s.forwarder, s.customs_broker, s.customs_cleared, s.delivery_date,
      s.freight_cost, s.customs_cost, s.delivery_cost, s.note, id
    )
    .run();
  revalidatePath("/shipments");
  revalidatePath(`/shipments/${id}`);
  redirect(`/shipments/${id}`);
}

export async function deleteShipment(id: number) {
  const db = await getDB();
  await db.prepare(`DELETE FROM shipment_orders WHERE shipment_id = ?`).bind(id).run();
  await db.prepare(`DELETE FROM shipments WHERE id = ?`).bind(id).run();
  revalidatePath("/shipments");
  redirect("/shipments");
}

// 発注を出荷へ追加（詳細ページから）
export async function addOrdersToShipment(shipmentId: number, formData: FormData) {
  const db = await getDB();
  const orderIds = formData.getAll("order_ids").map((v) => Number(v)).filter(Boolean);
  for (const oid of orderIds) {
    try {
      await db.prepare(`INSERT INTO shipment_orders (shipment_id, order_id) VALUES (?, ?)`).bind(shipmentId, oid).run();
    } catch {
      /* 既に紐づけ済みは無視 */
    }
  }
  revalidatePath(`/shipments/${shipmentId}`);
  redirect(`/shipments/${shipmentId}`);
}

// 発注を出荷から外す
export async function removeOrderFromShipment(shipmentId: number, orderId: number) {
  const db = await getDB();
  await db.prepare(`DELETE FROM shipment_orders WHERE shipment_id = ? AND order_id = ?`).bind(shipmentId, orderId).run();
  revalidatePath(`/shipments/${shipmentId}`);
  redirect(`/shipments/${shipmentId}`);
}

// 書類受領（工場＝発注ごと）をまとめて保存
export async function saveShipmentDocs(shipmentId: number, formData: FormData) {
  const db = await getDB();
  const ids = String(formData.get("order_ids_csv") ?? "")
    .split(",")
    .map((x) => Number(x.trim()))
    .filter(Boolean);
  for (const oid of ids) {
    const inv = String(formData.get(`inv_${oid}`) ?? "").trim();
    const co = String(formData.get(`co_${oid}`) ?? "").trim();
    const note = String(formData.get(`dnote_${oid}`) ?? "").trim();
    await db
      .prepare(`UPDATE shipment_orders SET invoice_received = ?, co_received = ?, docs_note = ? WHERE shipment_id = ? AND order_id = ?`)
      .bind(inv, co, note, shipmentId, oid)
      .run();
  }
  revalidatePath(`/shipments/${shipmentId}`);
  redirect(`/shipments/${shipmentId}`);
}
