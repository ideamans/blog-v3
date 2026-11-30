<script setup lang="ts">
import { ArticleList, BlogColumns, BlogHero, SectionTitle } from '@ideamans/blog-theme'
import BlogSidebar from './BlogSidebar.vue'
import { blogArticles } from './site'
</script>

<template>
  <!-- 背景は ideamans-media の materials（AI の自画像・CC0） -->
  <BlogHero
    layout="fade"
    :title="'速いサイトと AI がつくる\n快適な Web'"
    em="速いサイトと AI"
    subtitle="サイトが速いと何が変わるのか、AI をどう仕事に生かすのかを、専門知識がなくても読めるように紹介します。"
    image="/hero/ai-network.webp"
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
