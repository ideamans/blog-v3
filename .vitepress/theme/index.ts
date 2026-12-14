import type { Theme } from 'vitepress'
import { provideBlogSite } from '@ideamans/blog-theme'
import { site } from './site'
import './style.css'
import Layout from './Layout.vue'
import SeriesNav from './SeriesNav.vue'
import SeriesRef from './SeriesRef.vue'

export default {
  Layout,
  enhanceApp({ app }) {
    provideBlogSite(app, site)
    app.component('SeriesNav', SeriesNav)
    app.component('SeriesRef', SeriesRef)
  },
} satisfies Theme
