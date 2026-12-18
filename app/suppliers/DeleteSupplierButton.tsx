"use client";

import { useTransition } from "react";
import { deleteSupplier } from "./actions";

export function DeleteSupplierButton({
  id,
  name,
}: {
  id: number;
  name: string;
}) {
  const [pending, startTransition] = useTransition();

  function onClick() {
    if (!window.confirm(`「${name}」を削除します。よろしいですか？\n（この操作は元に戻せません）`)) {
      return;
    }
    startTransition(async () => {
      const res = await deleteSupplier(id);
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
      {pending ? "削除中…" : "削除"}
    </button>
  );
}
