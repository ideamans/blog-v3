<script setup lang="ts">
import { useData } from 'vitepress'
import { ArticleList, BlogColumns, BlogHero, SectionTitle } from '@ideamans/blog-theme'
import BlogSidebar from './BlogSidebar.vue'
import { blogArticles } from './site'

const { frontmatter } = useData()
</script>

<template>
  <BlogHero :title="frontmatter.title" :subtitle="frontmatter.subtext" image="/ogp-bg.jpg" />
  <BlogColumns>
    <SectionTitle>最新記事</SectionTitle>
    <ArticleList :articles="blogArticles.slice(0, 12)" variant="card" />
    <div class="idmb-more">
      <a href="/categories.html" class="btn btn-outline btn-primary">カテゴリから記事を探す</a>
    </div>
    <template #sidebar><BlogSidebar hide-featured-mobile hide-latest /></template>
  </BlogColumns>
</template>
