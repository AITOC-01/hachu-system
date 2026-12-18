# 本番公開の手順書（輸入管理システム）

社内ルールの固定構成：**Next.js ＋ Cloudflare Workers ＋ Cloudflare D1 ＋ Cloudflare Access（特定メールのみ許可）**。
この手順書どおりに進めれば、社内の決めた人だけがアクセスできる形で公開できます。
**初回のCloudflare／Accessの設定は、できればエンジニアと一緒に行ってください**（認証はセキュリティの要のため）。

---

## 📌 現在の状態（エンジニアへの引き継ぎ） — 2026-12-18 時点

**手順1〜4は完了済み。残りは「workers.devサブドメイン登録」と「Access認証」の2つだけです。**

| 項目 | 状態・値 |
|---|---|
| GitHub（Private） | `AITOC-01/hachu-system`（main にpush済み） |
| Cloudflare アカウント | `u-kou@aitoc.co.jp`（Account ID: `2e4461620551da20d24f9bbe0be26a7f`） |
| D1 データベース | `hachu-db`（database_id: `8f7fddb1-eaf3-45eb-892d-012c7ad03983`、region APAC） |
| テーブル（migrations 0001〜0043） | ✅ 本番D1に適用済み |
| マスタ投入 | ✅ 商品257・仕入先47・自社情報1・選択肢8（発注は0件・空） |
| Worker デプロイ | ✅ `hachu-system`（Version ID: `b5ee29d7-0235-4cc8-a494-3c58648b6d90`） |
| 公開URL | `https://hachu-system.hachu-system.workers.dev` ★**現在サブドメイン登録済み＝URL有効。ただしCloudflare Access未設定のため、認証なしで誰でもアクセスできる状態（＝業務データ露出中）**。ユーザー判断で、Access設定までこのまま稼働継続中。 |

**🚨 最優先の残り作業：Cloudflare Access（認証）の設定**
- 現在、認証がかかっておらず、URLを知っていれば社外の誰でも仕入先・商品・価格データを閲覧できる状態です。**できるだけ早く**下記「5. Cloudflare Access」を設定してください。
- まずユーザー本人のメールだけ許可すれば、本人のテストは続けつつ外部は遮断できます。運用開始時に他の社員を追加。
- 設定後、**許可外のメール（別アカウント）で開けないこと**を必ず確認。
- サブドメインは登録済みのため、追加の登録作業は不要。

**補足:**
- 商品画像7枚は容量超過（D1の1文あたり上限）で本番未投入。公開後にアプリから入れ直す。元データは開発PCのローカルD1に残存。
- マスタを更新したら `npm run db:seed:dump`（手元のseed更新）→ `npm run db:seed:remote`（本番へ反映）。seedファイルは業務データのためGitHubには含めない（`.gitignore`済み）。

---

## 0. 前提（1回だけ）
- Cloudflare のアカウント（無料枠で開始可）
- GitHub のアカウント
- このフォルダ（hachu-system）がそのまま使えること（コードは準備済み）

## 1. GitHub に private リポジトリを作る
- GitHub で **Private**（非公開）リポジトリを作成（社内ルール：絶対に Public にしない）。空のリポジトリでOK（README等は付けない）。
- このフォルダを初めてGit化して push する。フォルダ内で順に実行：
  - `git init`
  - `git add -A`
  - `git commit -m "最初のコミット"`
  - `git branch -M main`
  - `git remote add origin <リポジトリURL>`
  - `git push -u origin main`
- ※ `.gitignore` で発注データ（`.wrangler/`）・バックアップ（`*.sqlite`）・秘密情報（`.env*` / `.dev.vars`）は除外済み。業務データはリポジトリに入りません。

## 2. Cloudflare で D1（データベース）を作る
- `npx wrangler login`（ブラウザでCloudflareにログインしてCLIを許可）
- `npx wrangler d1 create hachu-db`
- 表示された **database_id** を `wrangler.jsonc` の `"database_id"`（今は `local-dev-placeholder`）に貼り替える。

## 3. 本番のD1に、これまでの設計（テーブル）を反映する
- `npm run db:migrate:remote`（＝ `npx wrangler d1 migrations apply hachu-db --remote`）
  - ローカルで作ってきた migrations（0001〜最新の 0043）がすべて本番D1に入ります。
  - ※ `--remote` が本番。`--local` は手元の開発用。
  - ⚠️ このとき本番D1は**空**です（商品・仕入先マスタは手元の開発用にしか入っていません）。

## 3b. 本番D1に、マスタ（商品・仕入先・自社情報・選択肢）を入れる
- 手元の `seeds/master_seed.sql` に、商品257件・仕入先47件・自社情報・選択肢がまとまっています（発注データは含みません）。
- 本番D1へ流し込む：
  - `npm run db:seed:remote`（＝ `npx wrangler d1 execute hachu-db --remote --file=seeds/master_seed.sql`）
- ※ このファイルは**業務データ**なのでGitHubには上げません（`.gitignore`で除外済み）。手元のPCから本番へ直接入れます。
- ※ マスタを更新したら、手元で `npm run db:seed:dump`（下記）を実行し直せば、最新のseedが作れます。

## 4. デプロイ（公開）する
- `npm run deploy`（または `npx opennextjs-cloudflare build && npx wrangler deploy`）
- 公開URL（`https://hachu-system.<アカウント>.workers.dev` など）が表示される。
  - ただし **この時点ではまだ認証なし**。必ず次の「5. Access認証」を先に設定してから社内に共有すること。

## 5. Cloudflare Access（認証）を設定する ★セキュリティの要★
- Cloudflare ダッシュボード → **Zero Trust** → **Access** → **Applications** → **Add an application**（Self-hosted）
- 対象ドメイン：公開URLのドメインを指定
- ポリシー：**Allow**、条件を **Emails** にして、**アクセスを許可する社員のメールアドレスだけ**を列挙する。
  - 例：`jimu0717@gmail.com` など、必要な人だけ。
- これで、許可メール以外は開けなくなります（Googleログイン等でメール確認）。
- ※ 独自のパスワード認証・メール認証は作らない（社内ルール）。認証は必ず Access に任せる。

## 6. 秘密情報（もしあれば）は Secrets に
- APIキー等をソースに直接書かない。必要なら：
  - `npx wrangler secret put <名前>` で登録（コードからは環境変数として読む）。
- 個人情報・会員情報・未公開情報はリポジトリにコミットしない。

## 7. 公開後の確認
- 許可したメールでログインできること。
- 許可していないメール（別アカウント）では開けないこと。
- `preview_urls` が `false` のまま（プレビューURLでAccessをすり抜けられないため）。

---

## 注意（困ったら「エンジニアに相談」）
- 認証（Access）の設定ミスは、**社外に丸見え**になる危険があります。初回は必ず確認してもらう。
- 決済情報・会員の個人情報など「漏れると致命的な情報」を扱う話が出たら、無理せずエンジニアへ。
- 本システムが今扱うのは仕入先・発注などの業務データです。個人のクレジット情報などは扱いません。
