<script setup lang="ts">
import { PromoCard, RssButton, SidebarBox, SidebarLinks, TagCloud, LatestArticles, countTags } from '@ideamans/blog-theme'
import { data as posts } from './posts.data.js'
import { blogArticles, visibleCategories } from './site'

defineProps<{ hideFeaturedMobile?: boolean; hideLatest?: boolean }>()

const categoryItems = visibleCategories.map((c) => ({
  label: c.name,
  href: `/${c.basename}/index.html`,
  count: posts.filter((p) => p.categories?.includes(c.basename)).length,
}))
const tags = countTags(blogArticles).slice(0, 30)
</script>

<template>
  <div :class="{ 'hidden lg:block': hideFeaturedMobile }">
    <PromoCard
      href="https://www.ideamans.com/"
      eyebrow="運営"
      title="アイデアマンズ株式会社"
      text="フロントエンド高速化・画像軽量化で「Webフィットネス」を推進"
    />
  </div>
  <RssButton />
  <!-- 7日間の人気ランキング（Ranklet4。ウィジェットのスクリプトは config.ts の head） -->
  <SidebarBox title="7日間の人気ランキング">
    <aside id="ranklet4-CAUCzJlNf1OGoYooG8uf"></aside>
  </SidebarBox>
  <SidebarLinks title="カテゴリー" more="/categories.html" :items="categoryItems" />
  <TagCloud v-if="tags.length" title="タグ" more="/tags.html" :tags="tags" />
  <LatestArticles v-if="!hideLatest" :articles="blogArticles.slice(0, 3)" />
</template>
