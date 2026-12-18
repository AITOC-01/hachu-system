"use client";

import { useRef, useState } from "react";

// 商品画像：品番の枠と同じ大きさで表示。画像（枠）をクリックするとファイルを選べる。
// 選んだらその場でプレビュー。画像の下には何も表示しない。
export function ImageField({ defaultImage }: { defaultImage?: string | null }) {
  const [preview, setPreview] = useState<string | null>(null); // 新しく選んだ画像
  const inputRef = useRef<HTMLInputElement>(null);

  function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) setPreview(URL.createObjectURL(f));
  }

  const shown = preview ?? defaultImage ?? null;

  return (
    <div className="shrink-0" style={{ width: 140 }}>
      <span className="block text-sm font-semibold text-slate-700 mb-1">商品画像</span>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        title="クリックして画像を選ぶ"
        style={{ width: 140, height: 50 }}
        className={`flex items-center justify-center overflow-hidden rounded border ${
          shown ? "border-slate-300 bg-white" : "border-dashed border-slate-300 bg-white"
        } hover:border-slate-500 focus:outline-none`}
      >
        {shown ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={shown} alt="商品画像" className="object-contain" style={{ maxWidth: "100%", maxHeight: "100%" }} />
        ) : (
          <span className="text-xs text-slate-400">＋ 画像</span>
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        name="image"
        accept="image/*"
        onChange={onChange}
        className="hidden"
      />
    </div>
  );
}
