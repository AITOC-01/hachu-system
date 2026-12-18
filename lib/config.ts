// 機能のオン/オフをまとめる設定。

// 発注の「申請・承認」機能。
//  false … 申請なしで発注がそのまま確定（今の運用）。
//  true  … 申請中→承認者が承認して確定（元の運用）。
// 将来また承認が必要になったら、ここを true に戻すだけで元に戻せる。
export const APPROVAL_ENABLED: boolean = false;
