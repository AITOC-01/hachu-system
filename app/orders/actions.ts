"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDB } from "@/lib/db";
import { currentUserEmail, getCurrentUser } from "@/lib/auth";
import { orderNoBase } from "@/lib/format";
import { ALL_STAGE_KEYS, resolveProductionStatus, buildProgressData } from "@/lib/stages";
import { APPROVAL_ENABLED } from "@/lib/config";

type LineInput = {
  product_id: number | null;
  seller_item_no: string;
  jp_item_no?: string;
  name: string;
  quantity: number;
  unit_price_usd: number;
  // 単価が「仕入先2の単価」か（商品マスタのどちらの単価列へ戻すか）
  price_is_supplier2?: boolean;
};

// 発注NOは発注日(DDMMYY)だけにする。同じ日に複数発注しても -XX は付けない
// （別商品・別仕入先で見分ける方針）。そのため同じ番号が重複することがある。
async function nextOrderNo(_db: D1Database, base: string): Promise<string> {
  return base;
}

export async function createOrder(formData: FormData) {
  const db = await getDB();
  const email = await currentUserEmail();

  const supplierId = Number(formData.get("supplier_id") || 0);
  const orderDestination = String(formData.get("order_destination") ?? "").trim();
  const orderDate = String(formData.get("order_date") ?? "").trim();
  const shipment = String(formData.get("shipment") ?? "").trim();
  const remarks = String(formData.get("remarks") ?? "").trim();
  // データ変更（任意）：化粧箱・カートン・取説・その他のチェックと内容メモ
  const dcColor = String(formData.get("dc_color") ?? "").trim();
  const dcCarton = String(formData.get("dc_carton") ?? "").trim();
  const dcManual = String(formData.get("dc_manual") ?? "").trim();
  const dcOther = String(formData.get("dc_other") ?? "").trim();
  const dataChange = String(formData.get("data_change") ?? "").trim();

  let lines: LineInput[] = [];
  try {
    lines = JSON.parse(String(formData.get("items") ?? "[]"));
  } catch {
    lines = [];
  }
  lines = lines.filter((l) => l && l.quantity > 0 && l.name);

  if (!supplierId) throw new Error("仕入先を選んでください。");
  if (!orderDate) throw new Error("発注日を入れてください。");
  if (lines.length === 0) throw new Error("商品を1つ以上、数量を入れて追加してください。");

  const total = lines.reduce((sum, l) => sum + l.quantity * l.unit_price_usd, 0);
  const orderNo = await nextOrderNo(db, orderNoBase(orderDate));

  // 申請・承認がオフのときは、申請を挟まずそのまま確定（approved）にする。
  const initialStatus = APPROVAL_ENABLED ? "pending" : "approved";

  const orderRow = (await db
    .prepare(
      `INSERT INTO orders
        (order_no, order_date, supplier_id, order_destination, status, shipment, remarks, total_usd, created_by,
         dc_color, dc_carton, dc_manual, dc_other, data_change)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       RETURNING id`
    )
    .bind(
      orderNo, orderDate, supplierId, orderDestination, initialStatus, shipment, remarks, total, email,
      dcColor, dcCarton, dcManual, dcOther, dataChange
    )
    .first()) as { id: number };

  const orderId = orderRow.id;

  const stmts = lines.map((l, i) =>
    db
      .prepare(
        `INSERT INTO order_items
          (order_id, product_id, seller_item_no, name, quantity, unit_price_usd, amount_usd, line_no)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        orderId,
        l.product_id,
        l.seller_item_no,
        l.name,
        l.quantity,
        l.unit_price_usd,
        l.quantity * l.unit_price_usd,
        i + 1
      )
  );
  await db.batch(stmts);

  // 発注の表で手直しした「品番・品名・単価」を商品マスタにも反映する。
  // 単価は、選んだ仕入先に対応する列（単価1=unit_price_usd / 単価2=unit_price_usd2）へ戻す。
  // （仕入先マスタ＝会社情報は変更しない）
  const masterStmts = lines
    .filter((l) => l.product_id)
    .map((l) =>
      db
        .prepare(
          l.price_is_supplier2
            ? `UPDATE products SET jp_item_no = ?, name = ?, unit_price_usd2 = ? WHERE id = ?`
            : `UPDATE products SET jp_item_no = ?, name = ?, unit_price_usd = ? WHERE id = ?`
        )
        .bind(String(l.jp_item_no ?? "").trim(), l.name, l.unit_price_usd, l.product_id)
    );
  if (masterStmts.length > 0) {
    await db.batch(masterStmts);
    revalidatePath("/products");
  }

  revalidatePath("/orders");
  redirect(`/orders/${orderId}`);
}

export async function approveOrder(orderId: number) {
  const user = await getCurrentUser();
  if (!user.isApprover) throw new Error("承認する権限がありません。");
  const db = await getDB();
  await db
    .prepare(
      `UPDATE orders
          SET status = 'approved', approved_by = ?, approved_at = datetime('now'), reject_reason = ''
        WHERE id = ? AND status = 'pending'`
    )
    .bind(user.email, orderId)
    .run();
  revalidatePath("/orders");
  revalidatePath(`/orders/${orderId}`);
  redirect(`/orders/${orderId}`);
}

export async function rejectOrder(orderId: number, formData: FormData) {
  const user = await getCurrentUser();
  if (!user.isApprover) throw new Error("承認する権限がありません。");
  const reason = String(formData.get("reason") ?? "").trim();
  const db = await getDB();
  await db
    .prepare(
      `UPDATE orders
          SET status = 'rejected', approved_by = ?, approved_at = datetime('now'), reject_reason = ?
        WHERE id = ? AND status = 'pending'`
    )
    .bind(user.email, reason, orderId)
    .run();
  revalidatePath("/orders");
  revalidatePath(`/orders/${orderId}`);
  redirect(`/orders/${orderId}`);
}

export async function saveStages(orderId: number, formData: FormData) {
  // 各段階の入力をまとめて保存（すべて TEXT 列。列名は許可リストに限定）。
  const db = await getDB();
  // 送られてきた入力から行データを作り、生産状況はステージ4とも連動させて確定する
  const submitted: Record<string, string> = {};
  for (const key of ALL_STAGE_KEYS) submitted[key] = String(formData.get(key) ?? "").trim();
  submitted["production_status"] = resolveProductionStatus(submitted);

  // 進捗項目は JSON のまとめ列(progress_data)に保存する（列を増やさず項目を追加できる土台）。
  await db
    .prepare(`UPDATE orders SET progress_data = ? WHERE id = ?`)
    .bind(buildProgressData(submitted), orderId)
    .run();
  revalidatePath("/orders");
  revalidatePath(`/orders/${orderId}`);
  redirect(`/orders/${orderId}`);
}

export async function reopenOrder(orderId: number) {
  // 差し戻し後、申請者が修正せず「もう一度申請中に戻す」簡易操作
  const db = await getDB();
  await db
    .prepare(`UPDATE orders SET status = 'pending', reject_reason = '' WHERE id = ? AND status = 'rejected'`)
    .bind(orderId)
    .run();
  revalidatePath(`/orders/${orderId}`);
  redirect(`/orders/${orderId}`);
}

// 発注の編集：商品明細（品名・数量・単価）＋発送条件・備考を更新し、合計を再計算する。
// 発注NO・発注日・仕入先は変更しない（NOは発注日から作るため）。商品マスタも変更しない。
export async function updateOrder(orderId: number, formData: FormData) {
  const db = await getDB();
  const shipment = String(formData.get("shipment") ?? "").trim();
  const remarks = String(formData.get("remarks") ?? "").trim();

  let lines: {
    product_id: number | null;
    seller_item_no: string;
    jp_item_no: string;
    name: string;
    quantity: number;
    unit_price_usd: number;
  }[] = [];
  try {
    lines = JSON.parse(String(formData.get("items") ?? "[]"));
  } catch {
    lines = [];
  }
  lines = lines.filter((l) => l && l.quantity > 0 && l.name);
  if (lines.length === 0) throw new Error("商品を1つ以上、数量を入れてください。");

  const total = lines.reduce((sum, l) => sum + l.quantity * l.unit_price_usd, 0);

  await db
    .prepare(`UPDATE orders SET shipment = ?, remarks = ?, total_usd = ? WHERE id = ?`)
    .bind(shipment, remarks, total, orderId)
    .run();

  // 明細は入れ替え（全削除→再登録）
  await db.prepare(`DELETE FROM order_items WHERE order_id = ?`).bind(orderId).run();
  const stmts = lines.map((l, i) =>
    db
      .prepare(
        `INSERT INTO order_items
          (order_id, product_id, seller_item_no, name, quantity, unit_price_usd, amount_usd, line_no)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        orderId,
        l.product_id ?? null,
        String(l.seller_item_no ?? ""),
        l.name,
        l.quantity,
        l.unit_price_usd,
        l.quantity * l.unit_price_usd,
        i + 1
      )
  );
  await db.batch(stmts);

  revalidatePath("/orders");
  revalidatePath(`/orders/${orderId}`);
  revalidatePath("/");
  redirect(`/orders/${orderId}`);
}

// 発注の複製：似た発注をコピーして新しい発注を作る。
// 仕入先・発送条件・備考・発注先・包装データ・商品明細をコピーし、
// 発注日は今日、発注NOは今日から採番、進捗は空（新規）にする。
export async function duplicateOrder(orderId: number) {
  const db = await getDB();
  const email = await currentUserEmail();

  const src = (await db
    .prepare(
      `SELECT supplier_id, order_destination, shipment, remarks, total_usd,
              dc_color, dc_carton, dc_manual, dc_other, data_change
         FROM orders WHERE id = ?`
    )
    .bind(orderId)
    .first()) as Record<string, unknown> | null;
  if (!src) throw new Error("複製元の発注が見つかりません。");

  const today = new Date();
  const orderDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const orderNo = await nextOrderNo(db, orderNoBase(orderDate));
  const initialStatus = APPROVAL_ENABLED ? "pending" : "approved";

  const newRow = (await db
    .prepare(
      `INSERT INTO orders
        (order_no, order_date, supplier_id, order_destination, status, shipment, remarks, total_usd, created_by,
         dc_color, dc_carton, dc_manual, dc_other, data_change)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       RETURNING id`
    )
    .bind(
      orderNo, orderDate, Number(src.supplier_id), String(src.order_destination ?? ""), initialStatus,
      String(src.shipment ?? ""), String(src.remarks ?? ""), Number(src.total_usd ?? 0), email,
      String(src.dc_color ?? ""), String(src.dc_carton ?? ""), String(src.dc_manual ?? ""),
      String(src.dc_other ?? ""), String(src.data_change ?? "")
    )
    .first()) as { id: number };
  const newId = newRow.id;

  // 明細をコピー
  const itemsRes = await db
    .prepare(
      `SELECT product_id, seller_item_no, name, quantity, unit_price_usd, amount_usd, line_no
         FROM order_items WHERE order_id = ? ORDER BY line_no`
    )
    .bind(orderId)
    .all();
  const items = (itemsRes.results ?? []) as unknown as Record<string, unknown>[];
  if (items.length > 0) {
    const stmts = items.map((it) =>
      db
        .prepare(
          `INSERT INTO order_items
            (order_id, product_id, seller_item_no, name, quantity, unit_price_usd, amount_usd, line_no)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          newId,
          it.product_id ?? null,
          String(it.seller_item_no ?? ""),
          String(it.name ?? ""),
          Number(it.quantity ?? 0),
          Number(it.unit_price_usd ?? 0),
          Number(it.amount_usd ?? 0),
          Number(it.line_no ?? 0)
        )
    );
    await db.batch(stmts);
  }

  revalidatePath("/orders");
  revalidatePath("/");
  redirect(`/orders/${newId}/edit`);
}

export async function deleteOrder(orderId: number) {
  // 発注を1件まるごと削除する（元に戻せない操作）。
  // 明細（order_items）も一緒に消す。D1では外部キーのカスケードが
  // 効かない場合があるため、明示的に子行→親行の順で削除する。
  const db = await getDB();
  await db.prepare(`DELETE FROM order_items WHERE order_id = ?`).bind(orderId).run();
  await db.prepare(`DELETE FROM orders WHERE id = ?`).bind(orderId).run();
  revalidatePath("/orders");
  revalidatePath("/");
  redirect("/orders");
}
