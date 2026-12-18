// 輸入の流れ（各段階）の定義。表示・入力フォームをここ1か所から作る（DRY）。
// 実際の業務フロー（8ステップ）に合わせる。
// 第1段階「発注（PO送付）」は既存の発注情報・注文書が入口。ここでは 発注先 だけ追加。

export type FieldType = "text" | "date" | "textarea" | "check" | "checkdate" | "checktext";

export type StageField = {
  key: string;        // orders テーブルの列名
  label: string;      // 画面に出す日本語ラベル
  type?: FieldType;   // 省略時は text
  hint?: string;      // 入力欄の補足（プレースホルダ）
  options?: string[]; // 指定すると「プルダウン（選択式）」になる
  noBlank?: boolean;  // プルダウンの「（未選択）」を出さない（defaultValue と併用）
  // 指定した項目が特定の値のときだけ表示。equals=1値一致／in=いずれかに一致。
  showWhen?: { field: string; equals?: string; in?: string[] };
  required?: boolean; // 表示されているとき、未入力なら保存できない（必須）
  defaultToday?: boolean; // 未入力のとき「今日の日付」を初期値にする（date用）
  defaultValue?: string;  // 未入力のときの初期値（プルダウン等。例：生産状況＝生産中）
  autoFilled?: boolean;   // 自動で初期値が入る項目（出港地・残金区分・前金$など）。進捗の「入力済み」判定には数えない
  keepIfValue?: boolean;  // showWhen の条件を満たさなくても、値が入っていれば表示し続ける（履歴として残す）
  pcsSuffix?: boolean;    // 入力した箱数の右に「（= N pcs）」を表示する（個口・添付個口）
  optionsFrom?: string;   // 選択肢を select_options マスタの category から取得（画面で編集可）
  rowGroup?: string;      // 同じ値の連続した項目を1行（横並び）にまとめる
  col?: number;           // 横並び時の列幅の比率（省略時1。例：備考を2にすると他の2倍の幅）
  maxWidth?: number;      // 入力欄の最大幅(px)。狭くしたいとき（例：発注先プルダウン）
  // チェックボックス（type:"check"）をONにしたときの連動動作。
  // clear=指定した項目を空にする／setToday=指定した項目に今日の日付を入れる。
  onCheck?: { clear?: string[]; setToday?: string[] };
  // プルダウン（options）で特定の値を選んだときの連動動作（値ごとに複数指定可）。
  // setTodayIfEmpty=未入力の項目に今日の日付を入れる／clear=指定した項目を空にする。
  // 例：生産状況＝完了→完成日に今日、生産状況＝生産中→完成日を空に。
  onBecome?: { equals: string; setTodayIfEmpty?: string[]; clear?: string[] }[];
  // 詳細ページの表示用（任意）：
  checkedLabel?: string;  // type:"check" のとき、ONの表示文言（例：「あり」）
  pkgOnly?: boolean;      // 包装データの詳細項目（変更なしの発注では表示しない）
  alertEmpty?: boolean;   // 空のとき赤く「● 未提出」を出す（必須でなくても）
};

export type Stage = {
  no: number;         // 段階番号
  id: string;         // URL等で使う英字キー
  title: string;      // 段階名
  short: string;      // ホーム等で使う短い名前
  summary: string;    // 一覧で見せる1行説明
  fields: StageField[];
  // 指定項目が特定の値のときだけ、見出しの後ろに文言を付け足す
  //（例：前金区分＝前金30%のときだけ「（前金30％手配）」を付ける）
  titleSuffixWhen?: { field: string; equals: string; suffix: string };
  // この段階を「完了（入力済み）」とみなす条件。指定するとこの判定だけで完了を決める。
  //（例：生産完了は「出荷前 量産画像確認＝済」、または「再確認要＋完成日あり」で完了）
  completeWhen?: (row: Record<string, unknown>) => boolean;
};

// 第1段階「発注」の短い名前（STAGES には含めないので別に定義）
export const STAGE1_SHORT = "発注";

// 第1段階「発注（PO送付）」に追記する項目（発注NO・発注日・仕入先・明細・注文書は既存）
export const ORDER_EXTRA_FIELDS: StageField[] = [
  { key: "order_destination", label: "発注先", options: ["直接工場", "李さん経由"], maxWidth: 200 },
  // 個口（箱数）：注文数に対応する総個口数。添付個口：総個口のうち添付がある個口数。
  { key: "packages", label: "個口", hint: "総個口数（注文数に対応する箱数）", rowGroup: "pkgcount", autoFilled: true, pcsSuffix: true },
  // 添付：可／不可。可のときだけ「添付個口（箱数）」を入力し、対応pcsを表示する。
  { key: "attach_ok", label: "添付", options: ["不可", "可"], noBlank: true, defaultValue: "不可", rowGroup: "pkgcount" },
  { key: "cartons", label: "添付個口", hint: "箱数", rowGroup: "pkgcount", showWhen: { field: "attach_ok", equals: "可" }, pcsSuffix: true, required: true },
  // 不良品内容確認：チェックボックス＋期間テキスト。チェックすると期間に既定値
  //（前回発注日〜今回発注日の前日）が自動で入る（手で直せる）。
  // その右に不良数を2つ：客先から戻った分・自社3F作業で出た分。
  { key: "defect_check_period", label: "不良品内容確認（期間）", type: "checktext", hint: "例：260101-261208", rowGroup: "defect" },
  { key: "defect_qty_customer", label: "不良数（客先）", hint: "お客様から戻った不良数", rowGroup: "defect" },
  { key: "defect_qty_3f", label: "不良数（自社3F作業）", hint: "自社3F作業で出た不良数", rowGroup: "defect" },
  { key: "defect_note", label: "不良 備考", type: "textarea", hint: "不良の内容・原因・対応など" },
];

// 包装データ（新規発注ページと同じUI＝「変更なし/変更あり」＋化粧箱変更・カートン変更・取説変更・その他・内容メモ）。
// 画面は PackagingDataCard で描画するが、保存（saveStages）のためにキーだけここで定義する。
export const PACKAGING_KEYS = ["dc_color", "dc_carton", "dc_manual", "dc_other", "data_change", "data_submit_date"];

// 第2段階以降（入口の発注はステージ一覧には含めず、進捗として扱う）
export const STAGES: Stage[] = [
  {
    no: 2,
    id: "po_pi",
    title: "PO・PIサインバック",
    // 前金区分が「前金30%」のときだけ見出しに「（前金30％手配）」を付ける（前金不要なら付けない）
    titleSuffixWhen: { field: "pay1_pct", equals: "前金30%", suffix: "（前金30％手配）" },
    short: "PO・PI/前金",
    summary: "PO送付→PO署名受領／PI受領→署名して返送。前金は仕入先の条件に従い手配（小工場はPO・PIなし）",
    fields: [
      // PO：①工場担当へ送付（今日を既定）→ ②工場から署名済POを受領（チェックで受領日を記録）
      { key: "po_sent_date", label: "PO 送付（工場へ）", type: "checkdate", defaultToday: true },
      { key: "po_signed_date", label: "PO 署名受領", type: "checkdate" },
      // PI：①受領（AITOCへ）｜ PI番号 ｜ ②署名返送（工場へ）を1行に横並び
      { key: "pi_received_date", label: "PI 受領（AITOCへ）", type: "checkdate", rowGroup: "pi" },
      { key: "pi", label: "PI番号", hint: "工場から届いたPIの番号", rowGroup: "pi" },
      { key: "pi_returned_date", label: "PI 署名返送（工場へ）", type: "checkdate", rowGroup: "pi" },
      // 前金：仕入先マスタの前金条件に従う。「前金30%」のときだけ送金・前金項目を表示。
      // 前金の4項目（区分｜送金日｜＄｜レート）は1行に横並び（rowGroup "pay1"）。
      { key: "pay1_pct", label: "前金 区分（仕入先の条件）", options: ["前金30%", "出港時100%"], rowGroup: "pay1", autoFilled: true },
      { key: "pay1_date", label: "前金 送金日", type: "date", showWhen: { field: "pay1_pct", equals: "前金30%" }, rowGroup: "pay1" },
      { key: "pay1_usd", label: "前金 ＄", showWhen: { field: "pay1_pct", equals: "前金30%" }, rowGroup: "pay1", autoFilled: true },
      { key: "pay1_rate", label: "前金 レート", showWhen: { field: "pay1_pct", equals: "前金30%" }, rowGroup: "pay1" },
      { key: "remit_slip", label: "送金水単をPIと一緒に返送", type: "check", showWhen: { field: "pay1_pct", equals: "前金30%" } },
      // PO・PI自体が無い小さい工場
      // 「PO・PIなし」をONにしたら、PO署名受領・PI受領・PI番号・PI署名返送は空に、
      // PO送付日はチェックした日（今日）にする。
      {
        key: "no_po_pi",
        label: "PO・PIなし",
        type: "check",
        onCheck: {
          clear: ["po_signed_date", "pi_received_date", "pi", "pi_returned_date"],
          setToday: ["po_sent_date"],
        },
      },
      // 「PO・PIなし」のときだけ発注日を表示（他のPO・PI/前金の項目は隠す）
      { key: "no_po_pi_order_date", label: "発注日", type: "date", showWhen: { field: "no_po_pi", equals: "1" }, autoFilled: true },
    ],
  },
  {
    no: 3,
    id: "production",
    title: "生産",
    short: "生産",
    summary: "生産の進み具合・完成予定日",
    fields: [
      // 生産状況・完成予定日・完成日 を1行に横並び（rowGroup "prod"）
      {
        key: "production_status",
        label: "生産状況",
        options: ["生産中", "済"],
        defaultValue: "生産中",
        rowGroup: "prod",
        onBecome: [
          { equals: "済", setTodayIfEmpty: ["actual_ready_date"] }, // 済→完成日に今日（空のとき）
          { equals: "生産中", clear: ["actual_ready_date"] },        // 生産中→完成日を空に
        ],
      },
      { key: "goods_ready_date", label: "完成予定日", type: "date", rowGroup: "prod" },
      { key: "actual_ready_date", label: "完成日", type: "date", rowGroup: "prod" },
    ],
  },
  {
    no: 4,
    id: "inspection",
    title: "生産完了",
    short: "生産完了",
    summary: "サンプル確認（新商品・変更時）と出荷前の量産画像確認",
    // 完了＝「出荷前 量産画像確認＝済」、または「再確認要＋完成日あり」（やり直し完了）
    completeWhen: (r) => {
      const chk = String(r.sample_check ?? "").trim();
      if (chk === "済") return true;
      if (chk === "再確認要" && String(r.sample_done_date ?? "").trim() !== "") return true;
      return false;
    },
    fields: [
      // 出荷前 量産画像確認：済／再確認要。再確認要のときだけ「備考」と「再確認日」を出す（どちらも必須）。
      { key: "sample_check", label: "出荷前 量産画像確認", options: ["済", "再確認要"], rowGroup: "insp_a", col: 1 },
      { key: "sample_check_note", label: "備考", hint: "再確認の内容", showWhen: { field: "sample_check", equals: "再確認要" }, required: true, keepIfValue: true, rowGroup: "insp_a", col: 2 },
      { key: "sample_recheck_date", label: "再確認日", type: "date", showWhen: { field: "sample_check", equals: "再確認要" }, required: true, keepIfValue: true, rowGroup: "insp_a", col: 1 },
      // 再確認要のとき、やり直し後の「完成日」。入れるとこの段階は「済（完了）」になり、履歴（再確認日・備考・完成日）は残る。
      { key: "sample_done_date", label: "完成日", type: "date", showWhen: { field: "sample_check", equals: "再確認要" }, keepIfValue: true, rowGroup: "insp_a", col: 1 },
      // サンプル確認（新商品・仕様/化粧箱 変更時）：なし（既定）／済／再確認要。再確認要のときだけ備考欄を出す。
      { key: "pre_ship_check", label: "サンプル確認（新商品・仕様等変更時）", options: ["なし", "済", "再確認要"], defaultValue: "なし", noBlank: true, rowGroup: "insp_b", col: 1 },
      { key: "pre_ship_check_note", label: "備考", hint: "再確認の内容", showWhen: { field: "pre_ship_check", equals: "再確認要" }, required: true, rowGroup: "insp_b", col: 2 },
      { key: "pre_ship_recheck_date", label: "再確認日", type: "date", showWhen: { field: "pre_ship_check", equals: "再確認要" }, required: true, rowGroup: "insp_b", col: 1 },
    ],
  },
  {
    no: 5,
    id: "booking",
    title: "船予約",
    short: "船手配",
    summary: "フォワーダー・出港地・船名・出入港予定",
    fields: [
      { key: "forwarder", label: "フォワーダー", optionsFrom: "forwarder", rowGroup: "ship1" },
      { key: "departure_port", label: "出港地", optionsFrom: "port", rowGroup: "ship1", autoFilled: true },
      { key: "vessel_voyage", label: "船名・航海番号", rowGroup: "ship_plan" },
      { key: "etd_planned", label: "出港予定日", type: "date", rowGroup: "ship_plan" },
      { key: "eta_planned", label: "入港予定日", type: "date", rowGroup: "ship_plan" },
    ],
  },
  {
    no: 6,
    id: "shipping",
    title: "通関書類・残金支払・出入港日",
    short: "出港・入港",
    summary: "出港〜入港、残金/全額の支払、サレンダーB/L・書類受領",
    fields: [
      // コンテナ積込日・INVOICE＆PL受領・受領日・通関書類の照合 を1行に
      { key: "loading_date", label: "コンテナ積込日（バンニング）", type: "date", rowGroup: "top6" },
      { key: "rel_invoice", label: "INVOICE＆PACKING LIST受領", options: ["未受領", "済"], defaultValue: "未受領", noBlank: true, rowGroup: "top6", onBecome: [{ equals: "済", setTodayIfEmpty: ["rel_invoice_date"] }, { equals: "未受領", clear: ["rel_invoice_date"] }] },
      { key: "rel_invoice_date", label: "受領日", type: "date", rowGroup: "top6" },
      { key: "docs_verify", label: "通関書類の照合", options: ["未照合", "照合OK", "相違あり"], defaultValue: "未照合", noBlank: true, rowGroup: "top6" },
      { key: "pay2_full", label: "残金 区分", options: ["残金70%", "全額100%"], rowGroup: "settle", autoFilled: true },
      { key: "pay2_usd", label: "残金 ＄", rowGroup: "settle", autoFilled: true },
      { key: "pay2_date", label: "残金 送金日", type: "date", rowGroup: "settle" },
      { key: "pay2_rate", label: "残金 レート", rowGroup: "settle" },
      { key: "pay2_note", label: "備考（金額を変えたときの理由など）", type: "textarea", hint: "例：為替変動で調整／一部を別途支払い 等" },
      // 原産地証明 受領・受領日：備考の下
      { key: "rel_co", label: "原産地証明 受領", options: ["なし", "済"], defaultValue: "なし", noBlank: true, rowGroup: "recv_co", onBecome: [{ equals: "済", setTodayIfEmpty: ["rel_co_date"] }, { equals: "なし", clear: ["rel_co_date"] }] },
      { key: "rel_co_date", label: "受領日", type: "date", rowGroup: "recv_co" },
      { key: "etd_changed", label: "出港日", type: "date", rowGroup: "ship2" },
      { key: "bl_date", label: "サレンダーB/L受領日", type: "date", rowGroup: "ship2" },
      { key: "an_date", label: "A/N受領日", type: "date", rowGroup: "ship2" },
      { key: "eta_port", label: "入港日", type: "date", rowGroup: "ship2" },
    ],
  },
  {
    no: 7,
    id: "customs",
    title: "通関配送手配・輸入許可・入荷予定",
    short: "通関",
    summary: "通関業者・INVOICE・関税・入荷予定日",
    fields: [
      { key: "customs_broker", label: "通関業者", optionsFrom: "customs_broker", rowGroup: "customs_top" },
      { key: "customs_docs", label: "通関書類提出", options: ["未提出", "済"], defaultValue: "未提出", noBlank: true, rowGroup: "customs_top" },
      { key: "eta_arrival", label: "入荷予定日", type: "date", rowGroup: "customs_top" },
      { key: "import_permit", label: "輸入許可書", options: ["未受領", "受領済"], defaultValue: "未受領", noBlank: true, rowGroup: "customs_duty" },
      { key: "customs_duty", label: "関税", options: ["なし", "あり"], defaultValue: "なし", noBlank: true, rowGroup: "customs_duty" },
      { key: "customs_duty_amount", label: "関税額", hint: "例：5% ／ 商品の一部のみ 等", showWhen: { field: "customs_duty", equals: "あり" }, rowGroup: "customs_duty", col: 2 },
      // 通関での問い合わせ（照会）と、その対応・回答の記録
      { key: "customs_inquiry", label: "通関照会", options: ["なし", "あり"], defaultValue: "なし", noBlank: true, rowGroup: "customs_inq" },
      { key: "customs_inquiry_date", label: "照会日", type: "date", showWhen: { field: "customs_inquiry", equals: "あり" }, rowGroup: "customs_inq" },
      { key: "customs_inquiry_note", label: "照会内容・対応（回答）", type: "textarea", hint: "通関で聞かれた内容と、こちらの回答・対応", showWhen: { field: "customs_inquiry", equals: "あり" } },
      // 輸入原価の計算用（任意）。為替は前金/残金レートを使用、運賃等は円。詳細ページで1個あたり原価を自動表示。
      { key: "freight_cost", label: "海上運賃(円)", hint: "合計", rowGroup: "cost" },
      { key: "customs_fee", label: "通関費用(円)", hint: "合計", rowGroup: "cost" },
      { key: "delivery_cost", label: "国内配送費(円)", hint: "合計", rowGroup: "cost" },
      { key: "duty_jpy", label: "関税額(円)", hint: "合計", rowGroup: "cost" },
    ],
  },
  {
    no: 8,
    id: "arrival",
    title: "入荷",
    short: "入荷",
    summary: "配送・入荷",
    fields: [
      { key: "arrival_date", label: "入荷日", type: "date", rowGroup: "arr1" },
    ],
  },
];

// すべての段階項目の列名（SELECT や保存で使う）
export const ALL_STAGE_KEYS: string[] = [
  ...ORDER_EXTRA_FIELDS.map((f) => f.key),
  ...PACKAGING_KEYS,
  ...STAGES.flatMap((s) => s.fields.map((f) => f.key)),
];

// 進捗項目は orders.progress_data（JSON）にまとめて保存する。
// 読み出し時にこの関数で発注行へ重ね合わせる：
//  - JSON にある項目は JSON を優先（新しい保存先）
//  - JSON に無い項目は従来の各列の値をそのまま使う（既存データのフォールバック）
// これにより、既存データの一括変換なしで移行でき、今後の新項目は列を増やさずJSONに入る。
export function applyProgress<T extends Record<string, unknown>>(row: T): T {
  let data: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(String(row.progress_data ?? "{}"));
    if (parsed && typeof parsed === "object") data = parsed as Record<string, unknown>;
  } catch {
    /* 壊れたJSONは無視し、従来の列で読む */
  }
  for (const k of ALL_STAGE_KEYS) {
    if (Object.prototype.hasOwnProperty.call(data, k)) (row as Record<string, unknown>)[k] = data[k];
  }
  return row;
}

// 進捗項目だけを JSON 文字列にまとめる（保存用）。
export function buildProgressData(submitted: Record<string, string>): string {
  const obj: Record<string, string> = {};
  for (const k of ALL_STAGE_KEYS) obj[k] = submitted[k] ?? "";
  return JSON.stringify(obj);
}

// ある段階に1つでも入力があれば「着手済み」とみなす
// その段階に「実際に入力があるか」を判定する。
// 自動で入る初期値（autoFilled の項目／defaultValue のままの値）は入力とみなさない。
// 生産状況（ステージ3）を、ステージ4（出荷前量産画像確認）とも連動して決める。
// ・やり直しの完成日（sample_done_date）あり → 済
// ・出荷前量産画像確認＝再確認要（やり直し中、完成日まだ）→ 生産中
// ・通常の完成日（actual_ready_date）あり → 済
// ・旧「完了」→ 済／それ以外は現状維持
export function resolveProductionStatus(row: Record<string, unknown>): string {
  const done = String(row["sample_done_date"] ?? "").trim();
  const chk = String(row["sample_check"] ?? "").trim();
  const ready = String(row["actual_ready_date"] ?? "").trim();
  const cur = String(row["production_status"] ?? "").trim();
  if (done) return "済";
  if (chk === "再確認要") return "生産中";
  if (ready) return "済";
  if (cur === "完了") return "済";
  return cur;
}

// その段階に「自動以外の実入力があるか」（既定値・自動入力は除く）
function hasRealInput(stage: Stage, row: Record<string, unknown>): boolean {
  return stage.fields.some((f) => {
    const v = String(row[f.key] ?? "").trim();
    if (v === "") return false;
    if (f.autoFilled) return false; // 自動で入る項目は数えない
    if (f.defaultValue && v === f.defaultValue) return false; // 既定値のままは数えない
    return true;
  });
}

// その段階に「必須なのに未提出（空）」の項目があるか。
// showWhen の条件を満たす（＝その項目が本来表示される）ときだけ必須とみなす。
export function hasRequiredGap(stage: Stage, row: Record<string, unknown>): boolean {
  return stage.fields.some((f) => {
    if (!f.required) return false;
    const condMet =
      !f.showWhen ||
      (f.showWhen.in
        ? f.showWhen.in.includes(String(row[f.showWhen.field] ?? ""))
        : String(row[f.showWhen.field] ?? "") === f.showWhen.equals);
    if (!condMet) return false;
    return String(row[f.key] ?? "").trim() === "";
  });
}

// その段階が「完了（入力済み）」か。完了条件があればそれで判定、無ければ実入力の有無で判定。
// ただし「必須なのに未提出」の項目があれば完了にしない（進捗バーを緑にしない）。
export function stageFilled(stage: Stage, row: Record<string, unknown>): boolean {
  if (hasRequiredGap(stage, row)) return false;
  if (stage.completeWhen) return stage.completeWhen(row);
  return hasRealInput(stage, row);
}

// 段階の状態：done=完了／progress=対応中（入力はあるが未完了）／empty=未入力
export function stageStatus(
  stage: Stage,
  row: Record<string, unknown>
): "done" | "progress" | "empty" {
  if (stageFilled(stage, row)) return "done";
  return hasRealInput(stage, row) ? "progress" : "empty";
}

// 現在どこまで進んでいるか（最後に入力のある段階）を返す。なければ発注のみ。
export function currentStage(row: Record<string, unknown>): Stage | null {
  let last: Stage | null = null;
  for (const s of STAGES) {
    if (stageFilled(s, row)) last = s;
  }
  return last;
}

// 現在の段階番号（1〜8）。第2段階以降に入力が無ければ 1（発注）。
export function currentStageNo(row: Record<string, unknown>): number {
  const s = currentStage(row);
  return s ? s.no : 1;
}

// ホーム等で使う「段階番号 → 短い名前」の一覧（発注=1 を含む全8段階）
export const STAGE_SHORTS: { no: number; short: string }[] = [
  { no: 1, short: STAGE1_SHORT },
  ...STAGES.map((s) => ({ no: s.no, short: s.short })),
];
