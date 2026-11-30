<script setup lang="ts">
import { ArticleList, BlogColumns, BlogHero, SectionTitle } from '@ideamans/blog-theme'
import BlogSidebar from './BlogSidebar.vue'
import { blogArticles } from './site'
</script>

<template>
  <!-- 素材は ideamans-media の materials（AI の自画像は CC0・DevTools の画面は自社製。題材は dummy-ec-site） -->
  <BlogHero
    layout="split"
    tone="light"
    kicker="ideaman's Blog"
    logo="/blog.svg"
    :title="'速いサイトと AI がつくる\n快適な Web'"
    subtitle="表示速度と AI を追求するアイデアマンズのブログです。サイトが速いと何が変わるのか、AI をどう仕事に生かすのかを、専門知識がなくても読めるように紹介します。"
    :tags="['表示速度', '画像の最適化', 'AI 活用', 'お知らせ']"
    image="/hero/ai-network.webp"
    :shots="[{ src: '/hero/devtools-network.webp', width: 1000, height: 625 }]"
  />
  <BlogColumns>
    <SectionTitle>最新記事</SectionTitle>
    <ArticleList :articles="blogArticles.slice(0, 12)" variant="card" />
    <div class="idmb-more">
      <a href="/categories.html" class="btn btn-outline btn-primary">カテゴリから記事を探す</a>
    </div>
    <template #sidebar><BlogSidebar hide-featured-mobile hide-latest /></template>
  </BlogColumns>
</template>
