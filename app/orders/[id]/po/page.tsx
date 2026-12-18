import Link from "next/link";
import { notFound } from "next/navigation";
import { getPoData } from "@/lib/po";
import { usd, qty } from "@/lib/format";
import { PrintButton } from "./PrintButton";

export const dynamic = "force-dynamic";

export default async function PoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const orderId = Number(id);
  const po = await getPoData(orderId);
  if (!po) notFound();

  return (
    <div>
      <style>{`
        @media print {
          header, footer, nav, .no-print { display: none !important; }
          main { padding: 0 !important; }
          .po-wrap { padding: 0 !important; }
          @page { size: A4; margin: 14mm; }
        }
      `}</style>

      <div className="no-print mb-4 flex items-center gap-3">
        <Link href={`/orders/${orderId}`} className="text-sm text-slate-600 hover:underline">← 発注詳細へ戻る</Link>
        <PrintButton />
        {po.company.name === "" && (
          <span className="text-xs text-amber-700">
            ※「自社情報」が未登録です。設定すると上部の会社名・住所が入ります。
          </span>
        )}
      </div>

      <div className="po-wrap">
        <div className="mx-auto bg-white text-black border border-slate-300 shadow-sm"
             style={{ width: "190mm", padding: "10mm", fontFamily: "Arial, Helvetica, sans-serif" }}>
          {/* ヘッダー: 自社情報 */}
          <div className="text-center leading-tight">
            <div style={{ fontSize: "18px", fontWeight: 700, letterSpacing: "1px" }}>
              {po.company.name || "（自社情報 未登録）"}
            </div>
            {po.company.homepage && <div style={{ fontSize: "11px" }}>{po.company.homepage}</div>}
            {po.company.address && <div style={{ fontSize: "11px" }}>{po.company.address}</div>}
            {(po.company.phone || po.company.fax) && (
              <div style={{ fontSize: "11px" }}>
                {po.company.phone && <>TEL : {po.company.phone}　</>}
                {po.company.fax && <>FAX : {po.company.fax}</>}
              </div>
            )}
          </div>

          {/* タイトル */}
          <div className="text-center" style={{ margin: "18px 0 6px" }}>
            <span style={{ fontSize: "20px", fontWeight: 700, letterSpacing: "2px" }}>PURCHASE ORDER</span>
          </div>
          <div className="flex justify-end" style={{ fontSize: "12px" }}>
            <div>
              <div>NO. {po.order_no}</div>
              <div>DATE : {po.date_str}</div>
            </div>
          </div>

          {/* 売主 */}
          <div style={{ fontSize: "12px", marginTop: "10px" }}>
            <div className="flex gap-2">
              <span style={{ minWidth: "70px" }}>SELLERS :</span>
              <div>
                <div>{po.seller.contact_person}</div>
                <div>{po.seller.company_name}</div>
                {po.seller.address && <div>{po.seller.address}</div>}
                {(po.seller.phone || po.seller.fax) && (
                  <div>
                    {po.seller.phone && <>Tel: {po.seller.phone}　</>}
                    {po.seller.fax && <>Fax: {po.seller.fax}</>}
                  </div>
                )}
              </div>
            </div>
          </div>

          <p style={{ fontSize: "11px", margin: "12px 0" }}>
            This is to confirm our purchase of the following goods from you on the terms and conditions stated below.
          </p>

          {/* 明細 */}
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }}>
            <thead>
              <tr>
                <th style={cellH}>Description</th>
                <th style={{ ...cellH, width: "90px", textAlign: "right" }}>Quantity</th>
                <th style={{ ...cellH, width: "90px", textAlign: "right" }}>Unit Price<br />USD$</th>
                <th style={{ ...cellH, width: "110px", textAlign: "right" }}>Amount<br />USD$</th>
              </tr>
            </thead>
            <tbody>
              {/* 貿易条件（F.O.B. 港）：仕入先マスタの「貿易条件」。様式の "F.O.B. ShenZhen" の位置 */}
              {po.trade_terms && (
                <tr>
                  <td style={cell}></td>
                  <td style={{ ...cell, textAlign: "center", fontWeight: 700 }} colSpan={3}>
                    {po.trade_terms}
                  </td>
                </tr>
              )}
              {po.items.map((it, i) => (
                <tr key={i}>
                  <td style={{ ...cell, whiteSpace: "pre-line" }}>{it.description}</td>
                  <td style={{ ...cell, textAlign: "right" }}>{qty(it.quantity)}</td>
                  <td style={{ ...cell, textAlign: "right" }}>{it.unit_price_usd.toFixed(3)}</td>
                  <td style={{ ...cell, textAlign: "right" }}>{it.amount_usd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
              ))}
              {/* 余白行 */}
              {Array.from({ length: Math.max(0, 6 - po.items.length) }).map((_, i) => (
                <tr key={`e${i}`}>
                  <td style={cell}>&nbsp;</td><td style={cell}></td><td style={cell}></td><td style={cell}></td>
                </tr>
              ))}
              <tr>
                <td style={{ ...cell, textAlign: "right", fontWeight: 700 }} colSpan={3}>Total</td>
                <td style={{ ...cell, textAlign: "right", fontWeight: 700 }}>
                  {po.total_usd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
              </tr>
            </tbody>
          </table>

          <div style={{ fontSize: "12px", marginTop: "14px" }}>
            <div>SHIPMENT: {po.shipment || "—"}</div>
            <div>REMARKS: {po.remarks || ""}</div>
          </div>

          {/* 署名 */}
          <div className="flex justify-between" style={{ fontSize: "12px", marginTop: "40px" }}>
            <div>
              <div>Buyers :</div>
              <div style={{ marginTop: "4px", fontWeight: 700 }}>{po.company.name}</div>
              <div style={{ marginTop: "40px", borderTop: "1px solid #000", width: "180px", paddingTop: "2px" }}>SIGNATURE</div>
            </div>
            <div>
              <div>Sellers :</div>
              <div style={{ marginTop: "44px", borderTop: "1px solid #000", width: "180px", paddingTop: "2px" }}>SIGNATURE</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const cellH: React.CSSProperties = {
  border: "1px solid #000",
  padding: "6px 8px",
  textAlign: "left",
  fontWeight: 700,
};
const cell: React.CSSProperties = {
  border: "1px solid #000",
  padding: "6px 8px",
  verticalAlign: "top",
};
