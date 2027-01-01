import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Dayjs from 'dayjs'
import markdownItCjkFriendly from 'markdown-it-cjk-friendly'
import { defineConfig } from 'vitepress'
import { blogThemeHead } from '@ideamans/blog-theme/config'
import { withMachineReadability } from 'vitepress-machine-readability'
import { excludeNotFoundFromSitemap, writeNotFoundPage } from './not-found.js'
import tailwindcss from '@tailwindcss/vite'
import { crosslinkPlugin } from './crosslink-plugin.js'
import { insertVigilanteBanner } from './vigilante-banner.js'
import { categories as categoryList } from '../categories.js'
import { getCategoryLabel } from '../categories.js'
// @ts-ignore ビルド済みの単一ファイル（services/knowledge が配布元）
import { buildKnowledgePackage } from './knowledge-indexer.mjs'

const categoryNameByBasename = new Map(categoryList.map((c) => [c.basename, c.name]))

// 下書き機構: frontmatter に `draft: true` を持つ記事は本番ビルドから除外する。
// dev サーバーでは除外しないため、通常のURL・レイアウトのままプレビューできる。
// 公開日が来た下書きは毎朝 scripts/publish-scheduled.mjs が draft を外して公開する。
// 判定の正規表現はそちらとそろえること。
const isProductionBuild = process.env.NODE_ENV === 'production' || process.argv.includes('build')

const BLOG_SRC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function collectDraftPaths(dir: string): string[] {
  const result: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      result.push(...collectDraftPaths(full))
    } else if (entry.name.endsWith('.md')) {
      const head = fs.readFileSync(full, 'utf8').slice(0, 1000)
      const fm = head.match(/^---\r?\n([\s\S]*?)\r?\n---/)
      if (fm && /(^|\n)draft:\s*true\s*(\r?\n|$)/.test(fm[1])) {
        result.push(path.relative(BLOG_SRC_DIR, full).split(path.sep).join('/'))
      }
    }
  }
  return result
}

const draftExcludes = isProductionBuild ? collectDraftPaths(path.join(BLOG_SRC_DIR, 'posts')) : []


export default defineConfig(
  withMachineReadability({
  mpa: true,
  lang: 'ja',
  vite: {
    plugins: [tailwindcss()],
    // 連載のリンク（SeriesNav・SeriesRef）が「公開済みか」を判定する基準時刻。ビルド時刻に固定する（notes と同じ）
    define: { __SERIES_NOW__: Date.now() }
  },
  title: `ideaman's Blog`,
  description:
    'フロントエンド高速化・画像軽量化で「Webフィットネス」を推進するアイデアマンズのブログ',
  cleanUrls: false,
  ignoreDeadLinks: true,
  // CLAUDE.md は社内向けのAI指示書、deadlink.md はリンク切れ調査のメモ。
  // どちらも読者向けではないので公開ページにしない。本番では下書きも外す
  srcExclude: ['CLAUDE.md', 'deadlink.md', ...draftExcludes],
  sitemap: {
    hostname: 'https://blog.ideamans.com',
    transformItems: (items) => {
      // not-found は 404 の中身にするだけのページなので載せない
      return excludeNotFoundFromSitemap(
        items.filter((item) => {
          const url = item.url
          return !url.startsWith('CLAUDE')
        })
      )
    }
  },
  rewrites: {
    'posts/:year/:month/:slug.md': ':year/:month/:slug.md',
    'categories/:category.md': ':category/index.md',
    'monthly/:year-:month.md': ':year/:month/index.md'
  },
  markdown: {
    config: (md) => {
      // CJK句読点の隣で **太字** が機能しない CommonMark の問題を回避
      md.use(markdownItCjkFriendly)
      md.use(crosslinkPlugin, {
        getSlug: (env) => {
          // posts/2025/01/example.md → example
          const match = env.relativePath?.match(/\/([^/]+)\.md$/)
          return match ? match[1] : 'unknown'
        }
      })
    }
  },
  head: [
    // 共通テーマのヘッダーの動き（下へスクロールで隠れる・メニューを外側のクリックで閉じる）
    ...blogThemeHead(),
    // フィードの自動検出（RSS リーダー・検索エンジンが /feed.xml を見つけられるように）
    ['link', { rel: 'alternate', type: 'application/atom+xml', title: "ideaman's Blog", href: 'https://blog.ideamans.com/feed.xml' }],
    ['meta', { name: 'twitter:site', content: '@ideamans' }],
    // OGP画像を持っているので大きい方。summary だと小さいサムネイルになる
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    // [
    //   'meta',
    //   {
    //     name: 'twitter:image',
    //     content: 'https://logo.ideamans.com/ogp.svg?width=800&phrase=blog'
    //   }
    // ],
    [
      'link',
      {
        rel: 'icon',
        type: 'image/x-icon',
        href: '/blog.svg'
      }
    ],
    [
      'script',
      {
        async: '',
        src: 'https://tags.ideamans.com/scripts/blog.js'
      }
    ],
    [
      'script',
      {
        // ナレッジ基盤の検索UI。MPAなのでVueのハンドラは使えず素のJSで動く。
        // 本体（InstantSearch）は検索を始めた人だけが読む遅延ロード。
        src: '/knowledge-search.js',
        defer: ''
      }
    ],
    [
      'script',
      {
        async: '1',
        src: 'https://free.ranklet4.com/widgets/CAUCzJlNf1OGoYooG8uf.js'
      }
    ]
  ],
  buildEnd: async (config) => {
    // ナレッジのインデクサより先に走らせる。ここで not-found.html を消すので
    // 「出力にあるページだけを採る」インデクサから自動的に外れる
    writeNotFoundPage(config.outDir)

    // ナレッジパッケージ。deploy.sh が knowledge.ideamans.com へ送る。
    const pkg = await buildKnowledgePackage(config, {
      id: 'blog',
      title: "ideaman's Blog",
      description:
        'フロントエンド高速化・画像軽量化で「Webフィットネス」を推進するアイデアマンズの技術ブログ',
      origin: 'https://blog.ideamans.com',
      include: 'posts/**/*.md',
      out: 'knowledge/blog.zip',
      outline: { group_by: 'date' },
      search: { facets: ['category_labels', 'category_path', 'tags', 'author', 'year'] },
      map: (page) => {
        const fm = page.frontmatter
        if (fm.draft) return null

        // 旧Astrowind由来のキーと新キーが同じファイルに二重で入っている。
        // theme/posts.data.ts と同じ優先順で正規化する。
        const categories: string[] =
          Array.isArray(fm.categories) && fm.categories.length > 0
            ? fm.categories
            : typeof fm.category === 'string' && fm.category
              ? [fm.category]
              : []

        return {
          // rewrites で posts/ が URL から落ちるが createContentLoader は
          // 適用前の URL を返すので、ここで合わせる
          url: page.url.replace(/^\/posts\//, '/'),
          title: fm.title,
          summary: fm.excerpt ?? page.excerpt,
          published_at:
            fm.publishedAt ?? fm.publishedDate ?? fm.updatedAt ?? fm.updatedDate,
          updated_at: fm.updatedAt ?? fm.updatedDate,
          category_path: categories,
          category_labels: categories.map(getCategoryLabel),
          tags: fm.tags,
          author: fm.authorId ?? fm.author,
          image: fm.image,
        }
      },
    })
    console.log(
      `[knowledge] ${pkg.out} (${pkg.documents}件 / ${(pkg.bytes / 1024).toFixed(1)}KB / ${pkg.generation})`
    )
  },
  // 月別・カテゴリ・タグは動的ルートで、テンプレートの frontmatter が
  // そのまま title になる（111ページが揃って "monthly" になっていた）。
  // params からページ固有の title を作る。
  transformPageData: (pageData) => {
    // **長い題の記事からはサイト名の付加を外す。** 既定の
    // `:title | ideaman's Blog` は17字を毎ページ食う。日本語の題は Google が
    // 全角30字前後で切るので、その17字は「題が何字表示されるか」に直接効く。
    //
    // ただし外しっぱなしにすると、今度は「月報 2024年8月」のような短い題が
    // 単体で残って短すぎになる（L2-21 の下限15字を割る）。だから題の長さで
    // 付ける／外すを決める。
    //   43字以下 … サフィックスを付けても60字に収まる → ブランドを残す
    //   43字超   … 付けると60字を超える → 外して題だけにする
    //
    // relativePath は rewrites 適用後なので使えない。filePath が実体。
    const SUFFIX = " | ideaman's Blog".length // 17
    if (pageData.filePath?.startsWith('posts/') && (pageData.title?.length ?? 0) > 60 - SUFFIX) {
      return { titleTemplate: false }
    }
    const params = pageData.params as Record<string, string> | undefined
    if (!params) return
    // **説明文も動的ルートごとに作る。** 付けないとサイト共通の1文が
    // 147ページに出て、検索結果でどれも同じ説明になる。
    if (params.year && params.month) {
      const month = Number(params.month)
      return {
        title: `${params.year}年${month}月の記事`,
        description: `${params.year}年${month}月にアイデアマンズブログで公開した記事の一覧です。フロントエンド高速化・画像軽量化・WebP対応など、Webフィットネスに関する記事をまとめています。`
      }
    }
    if (params.category) {
      const label = getCategoryLabel(params.category)
      return {
        title: `${label}の記事`,
        description: `${label}に関する記事の一覧です。アイデアマンズブログでは、フロントエンドの高速化と画像の軽量化について、実測にもとづく知見を記事にしています。`
      }
    }
    if (params.tag) {
      const label = params.tagLabel ?? params.tag
      return {
        title: `${label} の記事`,
        description: `「${label}」の付いた記事の一覧です。アイデアマンズブログでは、フロントエンドの高速化と画像の軽量化について、実測にもとづく知見を記事にしています。`
      }
    }
  },
  // 記事の中間の h2 の上に、vigilante の記事バナーを差し込む
  transformHtml: (html, _id, { pageData }) =>
    insertVigilanteBanner(html, pageData, (path) => /^(posts\/)?\d{4}\/\d{2}\/(?!index\.md$)[^/]+\.md$/.test(path)),

  transformHead: ({ head, pageData }) => {
    const siteUrl = 'https://blog.ideamans.com'

    // ページURLの構築
    const relativePath = pageData.relativePath ?? ''
    const pagePath = relativePath
      .replace(/\.md$/, '.html')
      .replace(/^posts\//, '')
      .replace(/(^|\/)index\.html$/, '$1')
    const pageUrl = `${siteUrl}/${pagePath}`

    // canonical URL
    head.push(['link', { rel: 'canonical', href: pageUrl }])

    // og:url
    head.push(['meta', { property: 'og:url', content: pageUrl }])

    // og:title（全ページ共通）
    const pageTitle = pageData.frontmatter?.title || `ideaman's Blog`
    head.push(['meta', { property: 'og:title', content: pageTitle }])

    // monthly/category/tag はテンプレートのダミーfrontmatter
    // (title: 'monthly' / 'category' / 'tag') を使用するアーカイブページ。
    // 記事JSON-LDは不適切なため、インデックス扱いでメタのみ出力する。
    // categoriesIndex / tagsIndex / tagPage フラグもアーカイブとして扱う。
    const templateTitles = new Set(['monthly', 'category', 'tag'])
    const isArchiveTemplate =
      templateTitles.has(pageData.frontmatter?.title) ||
      pageData.frontmatter?.categoriesIndex ||
      pageData.frontmatter?.tagsIndex ||
      pageData.frontmatter?.tagPage

    if (pageData.frontmatter?.index || !pageData.frontmatter?.title || isArchiveTemplate) {
      // インデックス/アーカイブページ
      const subTitle = pageData.frontmatter.subtext
      const description =
        pageData.frontmatter.description || pageData.frontmatter.subtext ||
        'フロントエンド高速化・画像軽量化で「Webフィットネス」を推進するアイデアマンズのブログ'

      head.push(['meta', { property: 'og:type', content: 'website' }])
      head.push(['meta', { property: 'og:description', content: description }])
      const indexOgImage = `${siteUrl}/ogp-bg.jpg`
      head.push([
        'meta',
        {
          property: 'og:image',
          content: indexOgImage
        }
      ])
      head.push([
        'meta',
        {
          property: 'twitter:image',
          content: indexOgImage
        }
      ])
    } else {
      // 記事ページ
      const title = pageData.frontmatter.title
      const authorId = pageData.frontmatter.authorId
      const publishedAt = pageData.frontmatter.publishedAt
      const image = pageData.frontmatter.image
      const description = pageData.frontmatter.excerpt || pageData.frontmatter.description || pageData.description || ''

      head.push(['meta', { property: 'og:type', content: 'article' }])

      if (description) {
        head.push(['meta', { property: 'og:description', content: description }])
      }

      // Twitter Card
      head.push([
        'meta',
        {
          name: 'twitter:title',
          content: title
        }
      ])

      // OGP画像
      const ogImage = image
        ? (image.startsWith('http') ? image : `${siteUrl}${image}`)
        : `${siteUrl}/ogp-bg.jpg`

      head.push([
        'meta',
        {
          property: 'twitter:image',
          content: ogImage
        }
      ])

      head.push(['meta', { name: 'twitter:card', content: 'summary_large_image' }])

      head.push(['meta', { property: 'og:image', content: ogImage }])

      // 構造化データ (JSON-LD) - Article
      const jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: title,
        datePublished: Dayjs(publishedAt).format('YYYY-MM-DD'),
        author: {
          '@type': 'Person',
          name: authorId === 'kikuchi' ? '菊池 崇' : authorId === 'nose' ? '野瀬' : '宮永 邦彦',
          url: 'https://www.ideamans.com/'
        },
        publisher: {
          '@type': 'Organization',
          name: 'アイデアマンズ株式会社',
          url: 'https://www.ideamans.com/',
          logo: {
            '@type': 'ImageObject',
            url: `${siteUrl}/blog.svg`
          }
        },
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': pageUrl
        },
        ...(ogImage ? { image: ogImage } : {}),
        ...(description ? { description } : {})
      }

      head.push([
        'script',
        { type: 'application/ld+json' },
        JSON.stringify(jsonLd)
      ])

      // 構造化データ (JSON-LD) - BreadcrumbList
      // ホーム > (カテゴリ) > 記事タイトル
      const firstCatBasename = Array.isArray(pageData.frontmatter.categories)
        ? pageData.frontmatter.categories[0]
        : undefined
      const firstCatName = firstCatBasename
        ? categoryNameByBasename.get(firstCatBasename)
        : undefined

      const breadcrumbItems: Array<{
        '@type': 'ListItem'
        position: number
        name: string
        item: string
      }> = [
        { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${siteUrl}/` }
      ]
      if (firstCatBasename && firstCatName) {
        breadcrumbItems.push({
          '@type': 'ListItem',
          position: 2,
          name: firstCatName,
          item: `${siteUrl}/${firstCatBasename}/`
        })
        breadcrumbItems.push({
          '@type': 'ListItem',
          position: 3,
          name: title,
          item: pageUrl
        })
      } else {
        breadcrumbItems.push({
          '@type': 'ListItem',
          position: 2,
          name: title,
          item: pageUrl
        })
      }

      const breadcrumbLd = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbItems
      }

      head.push([
        'script',
        { type: 'application/ld+json' },
        JSON.stringify(breadcrumbLd)
      ])
    }
  },
  appearance: false
},
  // 検索エンジンとAIから読める状態にする。既存の transformHead / buildEnd は潰さない
  {
    hostname: 'https://blog.ideamans.com/',
    organization: {
      name: 'アイデアマンズ株式会社',
      url: 'https://www.ideamans.com/'
    },
    // このサイトは概要文を excerpt で書いている
    map: { description: ['excerpt'] },
    defaultImage: '/ogp-bg.jpg',
    twitter: { site: '@ideamans', card: 'summary_large_image' },
    // フィードは /feed.xml の1本。旧 /atom.xml と /feed.rss はリダイレクトで受ける
    feed: { pattern: 'posts/**/*.md', title: "ideaman's Blog" },
    // Markdown の原本も配る（LLMがHTMLから本文を復元しなくて済む）
    markdownSource: true,
    lint: 'warn'
  })
)
