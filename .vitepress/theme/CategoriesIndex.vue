<script setup lang="ts">
import { computed } from 'vue'
import { data as posts } from './posts.data.js'
import { categories } from '../../categories.js'
import { BlogColumns, CategoryBadge, SectionTitle } from '@ideamans/blog-theme'
import BlogSidebar from './BlogSidebar.vue'

const visibleCategories = computed(() =>
  categories
    .map((c) => ({
      ...c,
      count: posts.filter((p) => p.categories?.includes(c.basename)).length
    }))
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count)
)
</script>

<template>
  <BlogColumns :breadcrumbs="[{ text: 'カテゴリ一覧' }]">
        <SectionTitle as="h1">
          <span class="text-base-content/50 text-sm font-medium mr-2">アーカイブ</span>
          カテゴリ一覧
        </SectionTitle>
        <p class="idmb-lead">
          記事数の多い順に並んでいます。
        </p>

        <ul class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <li v-for="cat in visibleCategories" :key="cat.basename">
            <a
              :href="`/${cat.basename}/index.html`"
              class="flex items-center justify-between gap-3 p-4 rounded-lg bg-base-200 hover:bg-base-300 transition-colors"
            >
              <span class="flex items-center gap-3 min-w-0">
                <CategoryBadge
                  :category="cat.basename"
                                    size="sm"
                />
              </span>
              <span class="badge badge-ghost shrink-0">{{ cat.count }}</span>
            </a>
          </li>
        </ul>
      
    <template #sidebar><BlogSidebar hide-featured-mobile hide-latest /></template>
  </BlogColumns>
</template>
