"use client";

import { useTransition } from "react";
import { deleteProduct } from "./actions";

export function DeleteProductButton({
  id,
  name,
}: {
  id: number;
  name: string;
}) {
  const [pending, startTransition] = useTransition();

  function onClick() {
    if (!window.confirm(`「${name || "この商品"}」を削除します。よろしいですか？\n（この操作は元に戻せません）`)) {
      return;
    }
    startTransition(async () => {
      const res = await deleteProduct(id);
      if (res && !res.ok) {
        window.alert(res.message);
      }
    });
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      className="shrink-0 rounded border border-red-300 bg-red-50 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
    >
      {pending ? "削除中…" : "この商品を削除"}
    </button>
  );
}
