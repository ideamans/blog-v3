// 連載（シリーズ）の定義。notes の series.ts と同じ形（部品も notes から写した: .vitepress/theme/Series*.vue・seriesState.ts）。
// 記事間の相互リンクは SeriesNav が描く。記事側に一覧を持たせない。
//
// date は日本時間で、記事の frontmatter の publishedAt とそろえる。公開前の記事は「（M月D日公開予定）」としてリンクにならない。
// 予約公開は毎朝8:00の GitHub Actions が行うので、時刻は8:00以前にしておく。
// url は rewrites 後の公開URL（posts/ が落ちる。cleanUrls: false なので .html まで）。

export interface SeriesPost {
  url: string
  title: string
  /** 'YYYY-MM-DD HH:mm'（日本時間） */
  date: string
}

export interface Series {
  id: string
  /** 連載名。ブロックの見出しに出る */
  title: string
  /** 連載の説明。見出しの下に1段落 */
  description: string
  posts: SeriesPost[]
}

export const series: Series[] = [
  {
    id: 'mtb',
    title: '連載「mtbを試す」',
    description:
      'Movable TypeのサイトをAIエージェントに任せるためのツール「mtb」を、利用者の立場で実際に動かして紹介する連載。開発者の立場からの解説は、ideaman\'s Notesの連載「詳説 mtb」で書いています。',
    posts: [
      { url: '/2026/12/mtb-install-and-connect.html', title: 'インストールして、いまのMovable Typeにつないでみた', date: '2026-12-16 08:00' },
      { url: '/2026/12/mtb-static-to-cms.html', title: '静的なHTMLのサイト48ページを、AIエージェントでCMS化してみた', date: '2026-12-18 08:00' },
      { url: '/2026/12/mtb-word-to-article.html', title: '入稿されたWordの原稿と写真から、記事を登録させてみた', date: '2026-12-20 08:00' },
      { url: '/2026/12/mtb-pro-trial.html', title: 'mtb Proを7日間の無料試用で使ってみた', date: '2026-12-22 08:00' },
      { url: '/2026/12/mtb-connect-signin.html', title: 'mtb Connectで、Webサービスパスワードを使わずにつないでみた', date: '2026-12-29 08:00' },
      { url: '/2027/01/mtb-codex.html', title: 'Codexから、Movable Typeのサイト構築と記事の登録を頼んでみた', date: '2027-01-06 08:00' },
      { url: '/2027/01/mtb-antigravity.html', title: 'Antigravityから、Movable Typeのサイト構築と記事の登録を頼んでみた', date: '2027-01-08 08:00' }
    ]
  },
  {
    id: 'imagenext',
    title: '連載「image/next 導入記」',
    description:
      'サイトはそのままで画像をWebP・AVIFで配信するOSS「image/next」を、自社のWebサーバーの6つのサイトに、6つの形態で1つずつ導入した記録。レンタルサーバーやVPSで同じ形態を入れるときの手順書として読めるように、コマンドと出力、導入前後の画面をそのまま載せています。',
    // 4〜7回目は別の担当が書いた。題と日付は各記事の frontmatter とそろえる
    posts: [
      { url: '/2026/12/imagenext-web-g6-overview.html', title: '自社のサーバーの6つのサイトを、6つの形態で次世代画像にした', date: '2026-12-22 08:00' },
      { url: '/2026/12/imagenext-batch-vps-cron.html', title: 'バッチ処理を、UbuntuのVPSとnginxで定期実行する', date: '2026-12-23 08:00' },
      { url: '/2026/12/imagenext-watch-almalinux.html', title: '監視サービスを、AlmaLinuxのVPSで常駐させる', date: '2026-12-24 08:00' },
      { url: '/2026/12/imagenext-php-rental-server.html', title: 'PHPを、レンタルサーバーにブラウザの画面だけで導入する', date: '2026-12-25 08:00' },
      { url: '/2026/12/imagenext-nginx-module-debian.html', title: 'nginxモジュールを、Debianのnginxに組み込む', date: '2026-12-27 08:00' },
      { url: '/2026/12/imagenext-apache-module-ubuntu.html', title: 'Apacheモジュールを、UbuntuのApacheに組み込んでAVIFも配信する', date: '2026-12-28 08:00' },
      { url: '/2026/12/imagenext-server-proxy.html', title: 'Webサーバーを、今のWebサーバーに手を入れずに前に置く', date: '2026-12-29 08:00' }
    ]
  }
]
