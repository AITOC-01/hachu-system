"use client";

export function PrintButton() {
  return (
    <button
      onClick={() => window.print()}
      className="no-print inline-flex items-center px-4 py-2 rounded-lg text-sm font-medium text-white bg-gradient-to-b from-slate-700 to-slate-900 shadow-sm hover:from-slate-600 hover:to-slate-800"
    >
      PDFで保存 / 印刷する
    </button>
  );
}
