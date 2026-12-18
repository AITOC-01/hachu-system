"use client";

import { useState, useTransition } from "react";
import { setProductHidden } from "./actions";

// 商品一覧で、発注メニュー（新規発注の品番・品名プルダウン）に
// その商品を「表示」するか「非表示」にするかをワンクリックで切り替える。
export default function HideToggle({ id, hidden }: { id: number; hidden: boolean }) {
  const [shown, setShown] = useState(!hidden); // true=メニューに表示
  const [pending, startTransition] = useTransition();

  return (
    <label className="inline-flex items-center gap-2 cursor-pointer select-none">
      <input
        type="checkbox"
        checked={shown}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.checked;
          setShown(next);
          startTransition(() => setProductHidden(id, !next));
        }}
        className="h-4 w-4 rounded border-slate-300"
      />
      <span className={`text-xs ${shown ? "text-slate-500" : "text-red-500"}`}>
        {shown ? "表示" : "非表示"}
      </span>
    </label>
  );
}
