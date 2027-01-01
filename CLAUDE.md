# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## プロジェクト概要

アイデアマンズ株式会社の技術ブログ。VitePressベースの静的サイトジェネレータで構築。Web高速化・画像軽量化に関するコンテンツを発信。

## デザインは共通テーマ（@ideamans/blog-theme）

**ヘッダー・フッター・記事の部品は npm の `@ideamans/blog-theme`**（リポジトリ `ideamans/ideamans-blog-theme`、2026-11-30〜）。
blog・vigilante・assist-words・notes で同じものを使う。ヘッダー・フッターは製品ページ（`@ideamans/products-branding-2026`）と同じ。

- **見た目を変えるときはテーマのリポジトリを直して出し直す**（このサイトの Vue に Tailwind の塊を書き足さない。ほかのブログに届かない）
- このサイトにあるのは `.vitepress/theme/site.ts`（サイト名・マーク・ナビ・カテゴリ・フッターの段＝`BlogSite`）と、ページを部品で組む `.vue` だけ
- **サイトの色は `style.css` の daisyUI のテーマ**（primary・secondary）。罫と面は idmpb の色で、全ブログで同じ
- `style.css` の `@import '@ideamans/blog-theme'` は `tailwindcss` の直後に置く。`config` の `head` の `...blogThemeHead()` はヘッダーの出し入れの素のスクリプト（MPA で動く）
- 部品の一覧と使い方は `node_modules/@ideamans/blog-theme/README.md`（エージェント向けは `llms.txt`）
- 会社のフッター（製品・メディアの一覧）の中身は products-branding の `vue/footer-links.js`。新しいメディアを作ったらそちらに足す

## 開発コマンド

```bash
yarn dev        # 開発サーバー起動（ブラウザ自動オープン）
yarn build      # プロダクションビルド
yarn serve      # ビルド済みサイトのプレビュー

# 予約した下書きのうち、今日公開されるものを確かめる（書き換えない）
yarn publish-scheduled --dry-run

./deploy.sh     # 手元からビルドして公開（ナレッジの zip も送る）
```

## 技術スタック

- **VitePress 2（2.0.0-alpha）** - 静的サイトジェネレータ（MPA mode, `cleanUrls: false`）。vite 8 で動く
  （2026-11 に 1.6 から移行。出力の違いは画像の `width`/`height` 属性・コードブロックの `dir="ltr"`・見出しアンカーの `aria-label` の引用符だけで、画面は同一）
- **Vue 3.5** - Composition API & `<script setup>`
- **TypeScript**
- **Tailwind CSS 4.2 + DaisyUI 5.5** - スタイリング（`@tailwindcss/vite`、`.vitepress/theme/style.css` の `@plugin`）
- **パッケージは yarn（`yarn.lock`）だけ。** CI も `yarn install`。pnpm-lock.yaml は 2025-05 から更新されていない残骸だったので消した
- **Dayjs** - 日付処理

### 依存を上げるときに止めているもの（2026-11-06）

- **tailwindcss / @tailwindcss/vite は `~4.2`。** 4.3 は既定の `--font-sans` を `system-ui` から
  `-apple-system, "Segoe UI", Roboto, ...` に変えた。このサイトはフォントを指定していないので、
  Windows・Linux で和文の書体が変わる
- **daisyui は `~5.5`。** 5.7 で `btn-ghost` の挙動が変わった（`aria-current` で塗る・文字色を継承しない）。
  ヘッダー（共通テーマ）で `btn-ghost` を使っている
- **vitepress は 2.0.0-alpha（2026-11-10〜）。** vite 5 に残っていた high はこれで消えた。alpha の版を上げたら、
  出力（ページ数・head・本文）と画面を前の版と比べてから入れる
- **`tags/[tag].paths.js` は gray-matter を直接 import している。** 消すとタグページ18枚が
  **エラーにならずに**消える（VitePress が paths ローダーの失敗を黙って無視する）

## ファイルとURLの対応関係

### URL Rewriting ルール（`.vitepress/config.ts`）

| ファイルパス | 公開URL |
|-------------|---------|
| `posts/2025/03/slug.md` | `/2025/03/slug.html` |
| `categories/tech.md` | `/tech/index.html` |
| `monthly/2025-03.md` | `/2025/03/index.html` |
| `index.md` | `/index.html` (トップページ) |

**ポイント:**
- `.html` 拡張子は残る（`cleanUrls: false`）
- `posts/` プレフィックスはURLから除去される
- カテゴリ・月別ページは `index.html` に変換

### 動的ルート生成

**カテゴリページ** (`categories/[category].paths.js`):
- `categories.ts` の全カテゴリに対してルート生成

**月別アーカイブ** (`monthly/[year]-[month].paths.js`):
- 2017年7月から現在+1ヶ月までのルートを自動生成

## 画像は WebP で配信される（image/next・2026-12-20〜）

本番（web-g6）では、自社OSSの image/next（`imagenext-watch`）が記事の JPEG・PNG・GIF を WebP に変換し、
対応ブラウザには同じURLのまま WebP を返す。記事側の作業は要らないが、**画質・形式・圧縮率を比べる記事の画像は
変換させてはいけない**（読者が見る比較用の画像がすり替わり、記事の数字と合わなくなる）。

- **比べるための画像は、ファイル名に `.raw.` を入れる**（例: `jpeg-q80.raw.jpg`、`before.raw.png`）。
  この名前の画像は変換されず、掲載したままのバイトで配信される
- 2026-12-20 より前の比較記事の画像（437枚）は、名前を変えずに web-g6 の
  `vhosts/blog.ideamans.com/imagenext-watch/watch.toml` の `exclude` に一覧で入れてある。
  既存の記事の画像の名前は変えない（URLが変わる）
- 変換したものは `html/imagenext/` に置かれる。デプロイの rsync は `--exclude=/imagenext/` で
  ここを消さない（`.github/workflows/publish*.yml`）。**この除外を外さないこと**
- 確かめ方: `curl -sI -H 'Accept: image/webp' https://blog.ideamans.com/<画像のパス>` が
  `content-type: image/webp`（`.raw.` の画像と除外した画像は元の形式のまま）

## 記事のfrontmatter

```yaml
---
title: 記事タイトル（10〜30文字程度）
excerpt: 誰が・何をできるようになるか（省略時は本文から自動生成されるので必ず書く）
authorId: miyanaga  # kikuchi, nose, miyanaga のいずれか
publishedAt: 2025-05-27 13:56:00
categories: ['tech', 'performance']  # categories.ts の basename を使用
recommended: false
image: /path/to/image.png  # オプション：OGP画像（省略時は自動生成）
---
```

### 下書きと予約公開

`draft: true` を付けた記事は、本番ビルドから外れる（一覧・カテゴリ・月別・タグ・RSS・sitemap・ナレッジにも出ない）。
`yarn dev` では除外されないので、本番と同じURLでプレビューできる。

**`draft: true` の記事は、`publishedAt` の日付が来たら自動で公開される。** 毎朝8:00（日本時間）に
`.github/workflows/publish-scheduled.yml` が `scripts/publish-scheduled.mjs` を動かし、
公開日が今日以前の記事から `draft: true` の行を外してコミットし、ビルドしてデプロイする（下の「デプロイ」）。

- 予約公開したいときは、公開したい日を `publishedAt` に入れて `draft: true` を付けて push するだけでよい
- 見るのは日付だけで、時刻は見ない（`publishedAt: 2026-11-05 12:00:00` でも 11/5 の8:00に出る）。
  `publishedAt` が無い旧記事は `publishedDate` を見る
- **日付を過ぎたまま寝かせておく下書きは作れない。** 次の朝に公開される。公開しない記事は、下書きにせず削除する
- 下書きの判定は `.vitepress/config.ts`（srcExclude）、`theme/posts.data.ts`、`tags/[tag].paths.js`、
  `scripts/publish-scheduled.mjs` の4か所。片方だけ変えないこと
- 手動でも GitHub の Actions 画面から `Publish scheduled drafts` を実行できる
- Actions のトークンで push したコミットでは `publish.yml` が起動しないので、予約公開のワークフローの中でデプロイまで行う

### デプロイ

- PR では `build.yml` がビルドだけを確かめる（デプロイしない）。
- main への push で `publish.yml` がビルドして公開する。予約公開は `publish-scheduled.yml` の中で同じ手順を踏む
  （2つは同じ手順なので、変えるときは両方直す）
- **Actions からは、サイトの `html/` にしか書けない専用鍵で送る**（secret `WEB_G6_DEPLOY_KEY`、2026-10-27〜）。
  鍵は web-g6 の `authorized_keys` で `rrsync -wo /root/web/vhosts/blog.ideamans.com/html` に縛ってあり、
  宛先は `root@66.42.39.68:`（その `html/` からの相対）。ホスト鍵はワークフローに固定で書いてある。
  `--delete` は付けていない（`deploy.sh` と同じ）
- **ナレッジの zip（`knowledge/blog.zip`）も同じ鍵で送る。** 鍵の forced command は web-g6 の
  `/root/web/bin/deploy-gate`（門番）で、rsync なら `html/` へ、`ssh ... knowledge-zip < knowledge/blog.zip` なら
  knowledge の `incoming/blog.zip` の置き換えだけを許す。他のサイトにも他のセットの zip にも書けない
- 手元の `./deploy.sh`（`~/.ssh/config` の `web-g6`）も、ビルド・サイトの rsync・zip の送信を同じようにまとめて行う

**主役は記事の題ではなく「誰に・何が得られるか」（2026-12-26〜。宮永さんの指示）。** SNS で初めて見る人には、連載名やサブタイトルでは
誰のための何の話か伝わらない。型は `ogp-benefit` を使い、対象の読者 → 得られること（大きく）→ 証拠（記事の実測・画面）→ 記事の題（小さく）の順に置く。
**excerpt（概要） も同じ観点**で「誰が・何をできるようになるか・何が解消するか」から書く。「〜を紹介」「〜を解説」で終わる記事の説明にしない（60〜160字）。
月報だけは対象外。2025年以降の公開済みの記事は 2026-12-26 に作り直した（ファイル名の末尾が `-2`）。

**OGP画像（2026-11-30〜）:** **新しい記事は必ず HTML の版下から書き出す**（notes と同じ仕組み・同じ決まり）。`/ogp-image` や下の自動生成には頼らない。
`ogp/<年>/<slug>.html` を書いて `yarn ogp` → `public/ogp/<年>/<slug>.jpg` を frontmatter の `image:` に入れる。
仕組みと型は `@ideamans/blog-theme` の README の「OGP」、手順はスキル `blog-ogp`（`/plugin install blog-ogp@ideamans-private`）。
色とマークは `ogp.config.json`（blog の青 `#3582b2`）。Streamline のアイコンを使った画像を初めて出すときは、
フッターの「Icons by Streamline」は `Layout.vue` の `#footer-legal` に入れてある（2026-12-14）。
決まりは notes と同じ: 右下はマークの場所なので物を置かない・文字は 24px 以上・数字は記事の実測だけ（版下のコメントに出典）・
短い句に読点を入れない・**地と証拠の種類を直近の数本と続けない**（`ls ogp/<年>/` と版下の先頭のコメントで確かめる）。

**連載（2026-12-14〜）:** notes と同じ仕組み。`series.ts` に連載を定義し、記事の導入のあと（最初の見出しの前）に `<SeriesNav id="…" />` を置く。
本文から連載の別の回を指すときは `<SeriesRef url="…">…</SeriesRef>`（公開前の回はリンクにならない）。題は「連載名 (回) 題」（例「mtbを試す (1) …」）、
OGP では左下の題（`.from`）にだけ連載名と回を入れる。部品（`.vitepress/theme/Series*.vue`・`seriesState.ts`）は notes から写したもので、直すときは両方を直す。

**OGP画像の自動生成（従来・2026-11-30 より前の記事だけ）:**
- `image` 省略時: `banners.ideamans.com` でタイトル・日付・著者から動的生成
- Twitter Card: `alogorithm2.ideamans.com` でアルゴリズム生成画像

## 記事の途中の誘導バナー（2027-01-02〜）

本文の中間にいちばん近い h2 の上に、「表示速度ボトルネックの実例研究」（vigilante）の記事バナーを `[PR]` 付きで自動で差し込む。
`.vitepress/vigilante-banner.ts`（**blog と notes に同じ内容を置いた配布物**。直すときは両方に入れる）を `transformHtml` から呼ぶ。

- **出したくない記事は frontmatter に `banner: false`**
- ファーストビューに入れないため、手前の本文が600字未満の見出しや、本文の25〜80%の外にある見出しには置かない。合う h2 が無い記事には出ない
- 開発サーバーには出ない。`yarn build` して確かめる
- 記事の選択・文言・見た目は `ideamans/sitespeed-vigilante-blog` の `.vitepress/banner/`。こちらの `min-height` はずれ防止の確保分
- UTM は `utm_campaign=article_banner&utm_content=<vigilante の記事のスラッグ>`

## 記事の文体・トーン

- **文体**: です・ます調（敬体）
- **対象読者**: Web開発者、技術意思決定者
- **特徴**:
  - 専門用語は使うが、必要に応じて説明を加える
  - 会話調で親しみやすく、かつ専門性を維持
  - 見出し（`##`）で構造化、リストで整理
  - 自社サービス（LightFile, Ranklet）への言及あり
  - 月報は活動報告形式、技術記事は解説形式

**月報の例:**
```markdown
飛び石連休のGWが始まり、札幌も桜が見ごろになりました。2024年4月の活動報告です。

---

## 見出し1

本文...

## 見出し2
```

## テーマ拡張・カスタマイズ

### コンポーネント構成 (`.vitepress/theme/`)

| ファイル | 役割 |
|---------|------|
| `Layout.vue` | ルーティング判定（Home/Article/Category/Monthly ほか）。枠は共通テーマの `BlogLayout` |
| `site.ts` | 共通テーマに渡すサイトの設定（`BlogSite`）と、記事を `BlogArticle` に直す関数 |
| `Article.vue` | 記事表示（共通テーマの `ArticleHeader`・`ArticleBody`・前後記事・関連記事） |
| `BlogSidebar.vue` | サイドバー（Ranklet4 の人気ランキング・カテゴリ・タグ） |
| `posts.data.ts` | 記事一覧のContent Loader |

### Content Loaderパターン

```typescript
// posts.data.ts
export default createContentLoader('posts/**/*.md', {
  excerpt: true,
  transform(raw): Post[] {
    return raw
      .map(({ url, frontmatter }) => ({
        ...frontmatter,
        url: url.replace(/^\/posts\//, '/')  // URLからposts/を除去
      }))
      .sort((a, b) => Dayjs(b.publishedAt) - Dayjs(a.publishedAt))
  }
})
```

### 新しいデータローダーを追加する

1. `.vitepress/theme/xxx.data.ts` を作成
2. `createContentLoader` または直接データをエクスポート
3. Vue コンポーネントで `import { data } from './xxx.data.js'`

### 新しいカテゴリを追加する

1. `categories.ts` に `{ basename: 'new-cat', name: '表示名' }` を追加
2. 自動的に `/new-cat/index.html` が生成される

### ビルド時フック

```typescript
// .vitepress/config.ts
buildEnd: vitepress-machine-readability  // Atom フィード生成 (/feed.xml)

transformHead: ({ head, pageData }) => {
  // OGP/Twitter Card メタタグの動的生成
}
```

### スタイルのカスタマイズ

- `@tailwindcss/vite`（`.vitepress/config.ts` の `vite.plugins`）: Tailwind 4 をビルドに組み込む。postcss の設定ファイルは無い
- `.vitepress/theme/style.css`: カスタムCSS（proseスタイル調整など）
- DaisyUIテーマ: `light` のみ（ダークテーマ無効）

## データ定義ファイル

| ファイル | 内容 |
|---------|------|
| `authors.ts` | 著者情報（id, name, username, email, bio） |
| `categories.ts` | カテゴリ定義（basename, name） |

**現在のカテゴリ一覧:**
`core-web-vitals`, `cvr`, `lighthouse`, `mt-plugins`, `pagespeed-insights`, `seo`, `webp`, `web-imaging`, `event`, `cloud-cost`, `case-study`, `ranklet`, `pr`, `tech`, `journal`, `lightfile`, `performance`, `reports`

## Prettier設定

- シングルクォート使用
- セミコロンなし
- 行幅80文字
- トレイリングカンマなし
