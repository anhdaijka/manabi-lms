[English](./README.md) | [Tiếng Việt](./README.vi.md) | 日本語

# ManabiLMS

ManabiLMS は、個人語学講師および少人数クラス向けのマイクロ LMS です。ふりがな構文解析、単語帳（フラッシュカード）、読解・聴解問題グループ、6形式の自動採点クイズ、間隔反復型の誤答ノートといった日本語学習機能に加え、クラス単位の順次公開（ドリップロック）、スピーキング／ライティング課題の手動採点、進捗管理を備えています。

## 技術スタック

- **フレームワーク:** Next.js 16.5（App Router、Turbopack、Cache Components）、React 19、TypeScript
- **UI:** Tailwind CSS v4、shadcn/ui（`@base-ui/react`）、Lucide icons、`@dnd-kit`、Sonner
- **バックエンド:** Supabase（PostgreSQL、Auth、Storage、Row-Level Security、`SECURITY DEFINER` RPC）
- **データ・ユーティリティ:** Zod v4、React Hook Form、PapaParse、SheetJS（`xlsx`）、`browser-image-compression`

## 実装済みの機能

### 講師用スタジオ（`/studio`）

- **教材ビルダー:** コース・モジュール・レッスンのドラッグ＆ドロップ並び替えおよびコース複製。
- **レッスンブロック:** `[漢字](よみ)` 形式のふりがな解析に対応した Markdown（`dangerouslySetInnerHTML` 不使用）、Canva / Google Slides / PowerPoint Online / YouTube / Vimeo / Loom / Drive の埋め込み、PDF、音声。
- **フラッシュカード＆クイズ:** デッキ編集、6形式の設問（`single_choice`、`multi_choice`、`true_false`、`fill_blank`、`ordering`、`matching`）、読解・聴解用の `question_groups`、CSV/XLSX 一括インポート。
- **クラス管理:** 招待コード、手動承認切替、アーカイブ済み受講生の復元、クラス別のモジュール公開制御（`is_unlocked` / `unlock_at`）、提出期限設定、「期限後まで解答非表示」設定。
- **運営＆採点:** 授業ログと出欠管理、スピーキング／ライティング課題の採点キュー（`未採点` / `採点済・再提出` タブ、音声フィードバック録音、再提出依頼）、進捗マトリクスと Excel 出力（`.xlsx`）、Zalo 用リマインド／報告テンプレート、誤答分析および Zoom 画面共有向け解説モード。

### 受講生ポータル（`/learn`）

- **ロードマップ＆レッスン:** ドリップロックによるアクセス制御、公開済みモジュールを跨ぐ前へ／次へ移動、個人メモ、ふりがな表示切替。
- **フラッシュカード:** 3D フリップカード、出題方向切替（語句 → 意味／意味 → 語句）、TTS／音声再生、キーボードショートカット、確認クイズモード。
- **クイズ受験:** グループ本文・音声付き6形式の設問、練習チェック回数上限（`max_practice_checks`）、永続タイマー、シード固定シャッフル、下書き復元、復習画面、「先生に質問」ブックマーク。
- **手動課題提出:** ブラウザ内音声録音、自動圧縮付き画像アップロード＆拡大表示、動画リンク提出。再提出依頼時は前回のテキスト／動画リンクを初期入力。
- **誤答ノート（`/learn/mistakes`）:** グループ文脈付きで全6形式を対話形式で解き直し可能。初回正解後の30分クールダウン、2回連続正解で習得済み判定、クラス別集計に対応。学習ストリークは DB トリガーで自動記録。

### セキュリティとデータ分離

- 主要テーブルに Row-Level Security（RLS）を有効化。
- 受講生は `questions`、`question_groups`、`class_sessions` を直接参照できず、すべて `SECURITY DEFINER` RPC（`get_student_quiz_questions`、`get_student_question_groups`、`check_practice_question`、`grade_and_submit_quiz`、`get_student_mistake_questions`、`review_mistake_question`、`get_student_class_sessions`）経由で取得・実行。
- 正解と解説は `are_assignment_answers_unlocked` の条件を満たすまで返却されない。
- 未公開モジュールへのアクセスは RLS および RPC 内の `can_student_access_assignment` で遮断。
- Storage ポリシーにより、`teacher-feedback-audio` の閲覧を提出者本人に制限し、講師に `submission-media` の削除権限を付与。

## ディレクトリ構成

```text
src/
  app/          Next.js App Router ページ（/studio、/learn、/join、/api、auth）
  components/   UI コンポーネント（studio、learn、shared、auth、ui）
  lib/          Supabase クライアント、Server Actions、パーサー、採点ロジック、共通処理
  types/        Supabase 生成の DB 型定義
  proxy.ts      ルート保護プロキシ（Next.js 16）
scripts/        セキュリティ QA スクリプトおよび JLPT N4 デモデータ SQL
docs/           仕様書、スキーマ／RLS SQL、設計ドキュメント、デプロイチェックリスト
```

## ローカル開発

### 前提条件

- Node.js 20 以上
- Supabase プロジェクト

### セットアップ

1. `.env.example` を `.env.local` にコピーし、以下の環境変数を設定します。
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`（または `NEXT_PUBLIC_SUPABASE_ANON_KEY`）
   - `SUPABASE_SERVICE_ROLE_KEY`（サーバー専用）
   - `NEXT_PUBLIC_APP_URL`（例: `http://localhost:3000`）
2. Supabase の SQL エディタでスキーマと RLS スクリプトを実行します。
   - `docs/05_DATABASE_SCHEMA_FULL.sql`
   - `docs/06_SUPABASE_RLS_AND_AUTH.sql`
   - 任意のデモデータ: `scripts/seed-demo-n4.sql`
3. 依存パッケージをインストールし、開発サーバーを起動します。

```bash
npm install
npm run dev
```

[http://localhost:3000](http://localhost:3000) を開きます。

## 検証コマンド

```bash
npm run typecheck
npm run lint
npm run build
```

単体テスト（Node 標準テストランナー）:

```bash
node --test src/lib/parsers/furigana.test.ts src/lib/parsers/embed-url.test.ts src/lib/grading/auto-grader.test.ts src/lib/grading/mistake-engine.test.ts src/lib/utils/zalo-report.test.ts src/lib/storage/hygiene.test.ts src/lib/utils/quiz-helpers.test.ts src/lib/utils/flashcard-quiz.test.ts
```

設定済み Supabase 環境に対する RLS・RPC セキュリティ検証:

```bash
node scripts/security-qa.mjs
```

## ドキュメント

- [docs/README.md](./docs/README.md) — 仕様書・設計ドキュメント一覧
- [docs/DEPLOYMENT_CHECKLIST.md](./docs/DEPLOYMENT_CHECKLIST.md) — 本番デプロイチェックリスト
