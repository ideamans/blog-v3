<script setup lang="ts">
import { computed } from 'vue'
import { useData, useRoute } from 'vitepress'
import {
  ArticleBody,
  ArticleHeader,
  BlogColumns,
  PrevNext,
  RelatedArticles,
  ShareButtons,
} from '@ideamans/blog-theme'
import { data as authors } from './authors.data.js'
import { getCategoryLabel } from '../../categories.js'
import BlogSidebar from './BlogSidebar.vue'
import { blogArticles } from './site'
import { data as posts } from './posts.data.js'

const { frontmatter } = useData()
const route = useRoute()

const index = computed(() => blogArticles.findIndex((a) => a.url === route.path))
const current = computed(() => blogArticles[index.value])
// 配列は新しい順なので、index-1 が新しい記事、index+1 が古い記事
const newer = computed(() => (index.value > 0 ? blogArticles[index.value - 1] : null))
const older = computed(() =>
  index.value >= 0 && index.value < blogArticles.length - 1 ? blogArticles[index.value + 1] : null,
)

const author = computed(() => {
  const a = authors.find((a) => a.username === frontmatter.value.authorId)
  return a ? { name: a.name, avatar: a.image ? `https://blog.ideamans.com${a.image}` : undefined } : undefined
})

const primaryCategory = computed<string>(() => {
  const c = frontmatter.value.categories
  if (Array.isArray(c) && c.length > 0) return c[0]
  return frontmatter.value.category ?? ''
})

const displayDate = computed(() => (current.value?.date ?? String(frontmatter.value.publishedAt ?? '')).slice(0, 10))

// 関連記事（同じプライマリカテゴリの他記事、最新3件）
const related = computed(() => {
  const cat = primaryCategory.value
  if (!cat) return []
  const urls = new Set(posts.filter((p) => p.url !== route.path && p.categories?.includes(cat)).map((p) => p.url))
  return blogArticles.filter((a) => urls.has(a.url)).slice(0, 3)
})

const lead = computed(() => (typeof frontmatter.value.excerpt === 'string' ? frontmatter.value.excerpt : undefined))
const tags = computed(() => (Array.isArray(frontmatter.value.tags) ? frontmatter.value.tags : []))
const breadcrumbs = computed(() =>
  primaryCategory.value
    ? [{ text: getCategoryLabel(primaryCategory.value), href: `/${primaryCategory.value}/index.html` }, { text: frontmatter.value.title }]
    : [{ text: frontmatter.value.title }],
)
</script>

<template>
  <BlogColumns :breadcrumbs="breadcrumbs">
    <article>
      <ArticleHeader
        :title="frontmatter.title"
        :lead="lead"
        :category="primaryCategory || undefined"
        :date="displayDate || undefined"
        :author="author"
        :tags="tags"
      />
      <ArticleBody />
      <ShareButtons :title="frontmatter.title" message="同じ課題を持つ仲間にも教えてあげませんか？" />
      <PrevNext :older="older" :newer="newer" />
    </article>
    <template #sidebar><BlogSidebar /></template>
  </BlogColumns>
  <RelatedArticles :articles="related" />
</template>
