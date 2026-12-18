import { headers } from "next/headers";
import { getDB } from "@/lib/db";

export type CurrentUser = {
  email: string;        // 表示用（本番はメール、開発は仮の文言）
  rawEmail: string | null; // Cloudflare Access が付与したメール（無ければ null）
  isDev: boolean;       // ローカル開発（Access なし）
  isApprover: boolean;  // 承認者かどうか
};

async function accessEmail(): Promise<string | null> {
  const h = await headers();
  return h.get("cf-access-authenticated-user-email");
}

/**
 * ログイン中ユーザーのメールアドレス（表示用）。
 */
export async function currentUserEmail(): Promise<string> {
  const email = await accessEmail();
  return email || "（開発用ユーザー）";
}

/**
 * ログイン中ユーザーの詳細（承認権限つき）。
 * - 本番: Cloudflare Access のメールが approvers 表にあれば承認者。
 * - ローカル開発: Access が無いので、動作確認のため承認者として扱う。
 */
export async function getCurrentUser(): Promise<CurrentUser> {
  const rawEmail = await accessEmail();
  if (!rawEmail) {
    return { email: "（開発用ユーザー）", rawEmail: null, isDev: true, isApprover: true };
  }
  const db = await getDB();
  const row = await db
    .prepare(`SELECT email FROM approvers WHERE email = ?`)
    .bind(rawEmail)
    .first();
  return { email: rawEmail, rawEmail, isDev: false, isApprover: !!row };
}
