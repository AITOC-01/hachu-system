import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * D1 データベース（binding 名 "DB"）を取得する。
 * サーバーコンポーネント／サーバーアクションの中で使う。
 */
export async function getDB(): Promise<D1Database> {
  const { env } = await getCloudflareContext({ async: true });
  return env.DB;
}
