"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ReactNode } from "react";

// 品番・品名にマウスを乗せると「現在の段階」を目立つ吹き出しで表示する。
// 吹き出しは画面の最前面（document.body 直下・position:fixed）に出すので、
// 表の固定ヘッダーや横スクロール枠に隠れたり切れたりしない。
export default function StageTooltip({
  no,
  label,
  block,
  children,
}: {
  no: number;
  label: string;
  block?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  function show() {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos({ x: r.left, y: Math.max(6, r.top - 46) });
  }

  return (
    <span
      ref={ref}
      className={block ? "block" : "inline-block"}
      onMouseEnter={show}
      onMouseMove={show}
      onMouseLeave={() => setPos(null)}
    >
      {children}
      {pos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="flex items-center gap-2 rounded-lg shadow-xl px-3 py-2 pointer-events-none"
            style={{
              position: "fixed",
              left: pos.x,
              top: pos.y,
              zIndex: 9999,
              backgroundColor: "#0f172a",
              color: "#ffffff",
            }}
          >
            <span
              className="inline-flex items-center justify-center w-6 h-6 rounded-full text-sm font-bold"
              style={{ backgroundColor: "#fbbf24", color: "#0f172a" }}
            >
              {no}
            </span>
            <span className="text-sm font-semibold whitespace-nowrap">現在の段階：{label}</span>
          </div>,
          document.body
        )}
    </span>
  );
}
