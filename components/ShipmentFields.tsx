// 出荷（コンテナ）の船積み・通関フィールド。新規作成・編集で共用。
// 選択肢（出港地・フォワーダー・通関業者）は候補付きテキスト（入力も選択もできる）。

export type ShipmentData = {
  container_type?: string;
  departure_port?: string;
  etd_planned?: string;
  etd_actual?: string;
  eta_planned?: string;
  eta_actual?: string;
  vessel?: string;
  bl_date?: string;
  an_date?: string;
  forwarder?: string;
  customs_broker?: string;
  customs_cleared?: string;
  delivery_date?: string;
  freight_cost?: number;
  customs_cost?: number;
  delivery_cost?: number;
  note?: string;
};

export type ShipmentOptions = {
  port: string[];
  forwarder: string[];
  customs_broker: string[];
};

const inputCls = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none";
const labelCls = "block text-sm font-medium text-slate-700 mb-1";

function Lbl({ children }: { children: React.ReactNode }) {
  return <span className={labelCls}>{children}</span>;
}

export function ShipmentFields({ data, options }: { data?: ShipmentData; options: ShipmentOptions }) {
  return (
    <div className="space-y-4">
      {/* コンテナ種別・出港地 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block">
          <Lbl>コンテナ種別</Lbl>
          <select name="container_type" defaultValue={data?.container_type ?? "20GP"} className={inputCls}>
            <option value="20GP">20GP（コンテナ1本）</option>
            <option value="LCL">LCL（散貨・混載）</option>
          </select>
        </label>
        <label className="block">
          <Lbl>出港地</Lbl>
          <input name="departure_port" list="opt_port" defaultValue={data?.departure_port} placeholder="厦門 など" className={inputCls} />
          <datalist id="opt_port">
            {options.port.map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
        </label>
      </div>

      {/* 出港予定・出港・入港予定・入港 */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <label className="block">
          <Lbl>出港予定日</Lbl>
          <input type="date" name="etd_planned" defaultValue={data?.etd_planned} className={inputCls} />
        </label>
        <label className="block">
          <Lbl>出港日</Lbl>
          <input type="date" name="etd_actual" defaultValue={data?.etd_actual} className={inputCls} />
        </label>
        <label className="block">
          <Lbl>入港予定日</Lbl>
          <input type="date" name="eta_planned" defaultValue={data?.eta_planned} className={inputCls} />
        </label>
        <label className="block">
          <Lbl>入港日</Lbl>
          <input type="date" name="eta_actual" defaultValue={data?.eta_actual} className={inputCls} />
        </label>
      </div>

      {/* 船名・B/L・A/N */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block">
          <Lbl>船名・航海番号</Lbl>
          <input name="vessel" defaultValue={data?.vessel} placeholder="例：WAN HAI 123 / W456" className={inputCls} />
        </label>
        <div className="grid grid-cols-2 gap-4">
          <label className="block">
            <Lbl>B/L（サレンダー）日</Lbl>
            <input type="date" name="bl_date" defaultValue={data?.bl_date} className={inputCls} />
          </label>
          <label className="block">
            <Lbl>A/N日</Lbl>
            <input type="date" name="an_date" defaultValue={data?.an_date} className={inputCls} />
          </label>
        </div>
      </div>

      {/* フォワーダー・通関業者 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block">
          <Lbl>フォワーダー</Lbl>
          <input name="forwarder" list="opt_forwarder" defaultValue={data?.forwarder} className={inputCls} />
          <datalist id="opt_forwarder">
            {options.forwarder.map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
        </label>
        <label className="block">
          <Lbl>通関業者</Lbl>
          <input name="customs_broker" list="opt_broker" defaultValue={data?.customs_broker} className={inputCls} />
          <datalist id="opt_broker">
            {options.customs_broker.map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
        </label>
      </div>

      {/* 通関完了・配送入荷 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block">
          <Lbl>通関完了・輸入許可日</Lbl>
          <input type="date" name="customs_cleared" defaultValue={data?.customs_cleared} className={inputCls} />
        </label>
        <label className="block">
          <Lbl>配送・入荷日</Lbl>
          <input type="date" name="delivery_date" defaultValue={data?.delivery_date} className={inputCls} />
        </label>
      </div>

      {/* 費用（各発注へ体積CBMで按分 → 1個あたり原価に反映） */}
      <div>
        <div className="text-xs text-slate-400 mb-1">費用（円）・この出荷の合計を入れると、各発注へ体積（CBM）で按分されます</div>
        <div className="grid grid-cols-3 gap-4">
          <label className="block">
            <Lbl>船賃（円）</Lbl>
            <input type="number" step="1" name="freight_cost" defaultValue={data?.freight_cost || ""} placeholder="0" className={inputCls + " text-right"} />
          </label>
          <label className="block">
            <Lbl>通関費（円）</Lbl>
            <input type="number" step="1" name="customs_cost" defaultValue={data?.customs_cost || ""} placeholder="0" className={inputCls + " text-right"} />
          </label>
          <label className="block">
            <Lbl>配送費（円）</Lbl>
            <input type="number" step="1" name="delivery_cost" defaultValue={data?.delivery_cost || ""} placeholder="0" className={inputCls + " text-right"} />
          </label>
        </div>
      </div>

      <label className="block">
        <Lbl>備考</Lbl>
        <input name="note" defaultValue={data?.note} className={inputCls} />
      </label>
    </div>
  );
}
