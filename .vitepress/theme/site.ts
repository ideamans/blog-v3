// 共通テーマ（@ideamans/blog-theme）に渡すこのサイトの設定と、記事データの変換
import type { BlogArticle, BlogSite } from '@ideamans/blog-theme'
import { data as posts, type Post } from './posts.data.js'
import { categories, slugifyTag } from '../../categories.js'

export const toBlogArticle = (p: Post): BlogArticle => ({
  url: p.url,
  title: p.title,
  lead: p.excerpt,
  date: (p.publishedAt ?? '').slice(0, 10),
  category: p.categories?.[0],
  tags: p.tags,
  thumbnail: p.image,
})

export const blogArticles: BlogArticle[] = posts.map(toBlogArticle)

// 記事が1件以上あるカテゴリ（フッター・メニュー・サイドバー）
export const visibleCategories = categories.filter((c) => posts.some((p) => p.categories?.includes(c.basename)))

// ヘッダーは横幅が限られる。**直近の記事でよく使っているカテゴリ**だけに絞る。
// 直近から数えるので、書くテーマが変われば手を入れなくても入れ替わる
const HEADER_RECENT_POSTS = 60
const HEADER_CATEGORY_LIMIT = 3
const counts = new Map<string, number>()
for (const p of [...posts]
  .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
  .slice(0, HEADER_RECENT_POSTS)) {
  for (const c of p.categories ?? []) counts.set(c, (counts.get(c) ?? 0) + 1)
}
const headerCategories = categories
  .filter((c) => counts.has(c.basename))
  .sort((a, b) => (counts.get(b.basename) ?? 0) - (counts.get(a.basename) ?? 0))
  .slice(0, HEADER_CATEGORY_LIMIT)

const categoryHref = (basename: string) => `/${basename}/index.html`

export const site: BlogSite = {
  title: "ideaman's Blog",
  reading: 'アイデアマンズブログ',
  footerStyle: 'band',
  tagline: 'フロントエンド高速化・画像軽量化で「Webフィットネス」を推進するアイデアマンズのブログ',
  logo: '/blog.svg',
  origin: 'https://blog.ideamans.com',
  utmSource: 'blog.ideamans.com',
  nav: [
    ...headerCategories.map((c) => ({ text: c.name, href: categoryHref(c.basename) })),
    { text: 'カテゴリ一覧', href: '/categories.html' },
    { text: 'タグ一覧', href: '/tags.html' },
  ],
  menu: visibleCategories
    .filter((c) => !headerCategories.includes(c))
    .map((c) => ({ text: c.name, href: categoryHref(c.basename) })),
  search: { set: 'blog', label: 'ブログ内を検索' },
  rss: '/feed.rss',
  categories: categories.map((c) => ({ id: c.basename, label: c.name, href: categoryHref(c.basename), badgeClass: c.badgeClass })),
  tagHref: (tag) => `/tags/${slugifyTag(tag)}.html`,
  footerColumns: [
    {
      title: 'カテゴリー',
      links: visibleCategories.slice(0, Math.ceil(visibleCategories.length / 2)).map((c) => ({ text: c.name, href: categoryHref(c.basename) })),
    },
    {
      title: ' ',
      links: visibleCategories.slice(Math.ceil(visibleCategories.length / 2)).map((c) => ({ text: c.name, href: categoryHref(c.basename) })),
    },
    {
      title: 'アーカイブ',
      links: [
        { text: 'カテゴリ一覧', href: '/categories.html' },
        { text: 'タグ一覧', href: '/tags.html' },
        { text: 'RSS', href: '/feed.rss' },
      ],
    },
  ],
}
