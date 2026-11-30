<script setup lang="ts">
import Dayjs from 'dayjs'
import { ArticleList, BlogColumns, SectionTitle } from '@ideamans/blog-theme'
import BlogSidebar from './BlogSidebar.vue'
import { blogArticles } from './site'

const props = defineProps<{ year: number; month: number }>()
const startingWith = Dayjs(new Date(props.year, props.month - 1, 1)).format('YYYY-MM')
const articles = blogArticles.filter((a) => a.date?.startsWith(startingWith))
</script>

<template>
  <BlogColumns :breadcrumbs="[{ text: `${year}年${month}月` }]">
    <SectionTitle as="h1"><span class="text-sm font-medium opacity-50 mr-2">月別</span>{{ year }}年{{ month }}月</SectionTitle>
    <p class="idmb-lead">{{ year }}年{{ month }}月に公開された記事の一覧です。</p>
    <ArticleList :articles="articles" />
    <template #sidebar><BlogSidebar hide-featured-mobile hide-latest /></template>
  </BlogColumns>
</template>
