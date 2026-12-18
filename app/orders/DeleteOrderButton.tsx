"use client";

import { useTransition } from "react";
import { deleteOrder } from "./actions";

/**
 * 発注を削除するボタン。
 * variant="full"  … 詳細ページ用の大きめボタン
 * variant="icon"  … 一覧の各行用の小さな「×」ボタン
 */
export function DeleteOrderButton({
  id,
  orderNo,
  label,
  variant = "full",
}: {
  id: number;
  orderNo: string;
  label?: string;
  variant?: "full" | "icon";
}) {
  const [pending, startTransition] = useTransition();

  function onClick() {
    const name = orderNo ? `発注 ${orderNo}` : "この発注";
    if (
      !window.confirm(
        `「${name}」を削除します。よろしいですか？\n` +
          `発注の記録と各段階の入力内容がすべて消え、元に戻せません。`
      )
    ) {
      return;
    }
    startTransition(async () => {
      await deleteOrder(id);
    });
  }

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={pending}
        title="この発注を削除"
        aria-label="この発注を削除"
        className="inline-flex h-6 w-6 items-center justify-center rounded border border-red-200 bg-white text-red-600 hover:bg-red-50 disabled:opacity-40"
      >
        {pending ? "…" : "×"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      className="shrink-0 rounded border border-red-300 bg-red-50 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
    >
      {pending ? "削除中…" : label ?? "この発注を削除"}
    </button>
  );
}
