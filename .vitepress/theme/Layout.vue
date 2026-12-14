<script setup lang="ts">
// 枠（ヘッダー・フッター）は共通テーマ @ideamans/blog-theme。ここではページの種類を振り分けるだけ
import { computed } from 'vue'
import { useData, useRoute } from 'vitepress'
import { BlogLayout } from '@ideamans/blog-theme'
import Home from './Home.vue'
import Article from './Article.vue'
import Category from './Category.vue'
import Monthly from './Monthly.vue'
import CategoriesIndex from './CategoriesIndex.vue'
import TagsIndex from './TagsIndex.vue'
import Tag from './Tag.vue'
import NotFound from './NotFound.vue'
import { categories } from '../../categories.js'

const { page, frontmatter } = useData()
const { path } = useRoute()

const category = computed(() => {
  const matches = path.match(/^\/(.+?)\/(index.html)?$/)
  if (!matches) return null
  return categories.find((c) => c.basename === matches[1])
})

const yearMonthIndex = computed(() => {
  const matches = path.match(/^\/(\d{4})\/(\d{2})\/(index.html)?$/)
  return matches ? { year: Number(matches[1]), month: Number(matches[2]) } : null
})
</script>

<template>
  <BlogLayout>
    <Home v-if="frontmatter.index" />
    <CategoriesIndex v-else-if="frontmatter.categoriesIndex" />
    <TagsIndex v-else-if="frontmatter.tagsIndex" />
    <Tag v-else-if="frontmatter.tagPage" />
    <Category v-else-if="category" :category="category" />
    <Monthly v-else-if="yearMonthIndex" :year="yearMonthIndex.year" :month="yearMonthIndex.month" />
    <NotFound v-else-if="page.isNotFound" />
    <Article v-else />
    <!-- OGP の図のアイコン（Streamline Ultimate Color）は CC BY 4.0 なので帰属表示を出す（@ideamans/blog-theme の README の「OGP」） -->
    <template #footer-legal>Icons by&nbsp;<a href="https://www.streamlinehq.com/" rel="noopener">Streamline</a></template>
  </BlogLayout>
</template>
