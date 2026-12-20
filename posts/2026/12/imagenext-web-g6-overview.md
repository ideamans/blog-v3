---
title: image/next 導入記 (1) 自社のサーバーの6つのサイトを、6つの形態で次世代画像にした
excerpt: サイトはそのままで画像をWebP・AVIFで配信するOSS「image/next」を、自社のWebサーバーの6つのサイトに、それぞれ別の形態で導入しました。どの環境にどの形態を選んだか、画像の容量とページの転送量がどう変わったかをまとめます。記事一覧のページでは、画像の転送量が3,459 KBから540 KBになりました。
authorId: miyanaga
publishedAt: 2026-12-22 08:00:00
categories: ['webp', 'web-imaging', 'performance']
recommended: false
draft: true
image: /ogp/2026/imagenext-web-g6-overview.jpg
---

アイデアマンズは、小規模サイトの画像を、サイトはそのままで次世代画像フォーマット（WebP・AVIF）に変換して配信するツールセット「image/next」を、オープンソースで公開しました。

公開に先立ち、自社のWebサーバーで運営しているサイトに、image/nextを入れました。image/nextには、サーバーの環境に合わせて選べる6つの形態があります。そこで、6つのサイトにそれぞれ別の形態を入れ、6つとも実際に動かしています。

この連載では、その導入の記録を、形態ごとに1回ずつ紹介します。サーバーのOSやWebサーバーはサイトごとに違い、レンタルサーバーに近い環境もあれば、管理者の権限があるVPSもあります。ご自分のサーバーに近い回を、そのまま手順書として使えるように書きました。第1回のこの記事は、全体像です。

<SeriesNav id="imagenext" />

## 導入すると何が変わるか

まず、結果を1つ見てください。「[表示速度ボトルネックの実例研究](https://vigilante.sitespeed.info/articles/)」の記事一覧のページを、Chromeの開発者ツール（DevTools）のネットワークのパネルで、画像だけに絞って読み込んだところです。キャッシュは無効にしています。

導入前は、記事のサムネイルがPNGのまま配信され、25件の画像で3,459 KBを転送していました。

![導入前のDevTools。記事のサムネイルの種類はpngで、1枚あたり62〜311 KB。下の欄に25件のリクエストで3,459 KBを転送したと出ている](/images/2026/imagenext-web-g6-overview/devtools-before.png)

image/nextを入れたあとは、同じページ、同じURLの画像が、AVIFで返ってきます。転送量は540 KBになりました（-84.4%）。

![導入後のDevTools。画像の名前は同じ.pngのままで、種類がavifに変わり、1枚あたり14〜48 KB。下の欄に25件のリクエストで540 KBを転送したと出ている](/images/2026/imagenext-web-g6-overview/devtools-after.png)

画像の名前は `sycomcojp1-thumbnail.png` のまま、種類の欄だけが `avif` に変わっています。HTMLも画像のURLも変えていません。ブラウザがAVIFやWebPを受け取れると伝えてきたときだけ次世代版を返し、受け取れないブラウザにはこれまでどおりPNGを返します。

## 6つの形態

image/nextは、画像を変換するコアを共通にして、それをサーバーに組み込む形を6つ用意しています。

| 形態 | パッケージ | 向いている環境 |
|---|---|---|
| バッチ処理 | `imagenext-batch` | cronやデプロイの処理から一括変換する。レンタルサーバーでも使える |
| PHP | `imagenext-php` | `.htaccess` とPHPが使えるApacheのレンタルサーバー |
| 監視サービス | `imagenext-watch` | 常駐サービスを動かせるVPS。画像の追加・差し替えを数秒で反映 |
| Apacheモジュール | `libapache2-mod-imagenext` など | aptやdnfで入れたApache 2.4 |
| nginxモジュール | `libnginx-mod-http-imagenext` など | ディストリビューションのnginx |
| Webサーバー | `imagenext-server` | 既存のWebサーバーの裏、またはCDNとオリジンの間 |

どの形態も、同じ設定と同じ次世代版の置き方を使います。合うものを1つ入れれば動き、あとで別の形態に乗り換えても変換し直す必要はありません。

## どのサイトに、どの形態を入れたか

![自社の5つのサイトの画面と画像の容量の変化。B2Bトップページ研究（PHP）70.2 MB→21.8 MB、表示速度ボトルネックの実例研究（バッチ処理）141.6 MB→21.3 MB、ideaman's Blog（監視サービス）426.8 MB→228.0 MB、ideaman's Notes（Apacheモジュール）111.3 MB→17.6 MB、実例に学ぶ通販「添え言葉」（nginxモジュール）280.3 MB→57.2 MB](/images/2026/imagenext-web-g6-overview/own-sites.webp)

今回の6つのサイトと、それぞれの環境、選んだ形態です。数字はどれも2026年12月20日の実測で、どのサイトも、いったんimage/nextを外して画像がJPEG・PNGのまま配信される状態に戻してから、マニュアルの手順で入れ直しました。サーバーは2 CPU・メモリ3.9 GBのVPSで、パッケージは公開中の1.0.0です。

| 形態 | サイト | 環境 | 画像の数 | 画像の容量（オリジナル → 次世代版） |
|---|---|---|---:|---|
| [バッチ処理](https://imagenext.net/ja/batch/) | [表示速度ボトルネックの実例研究](https://vigilante.sitespeed.info/) | UbuntuのVPS・nginx。systemdのタイマーで定期実行。WebPとAVIF | 1,138 | 141.6 MB → 21.3 MB（-84.9%） |
| [監視サービス](https://imagenext.net/ja/watch/) | [ideaman's Blog](https://blog.ideamans.com/)（このブログ） | AlmaLinuxのVPS・nginx。サービスとして常駐。WebP | 7,329 | 426.8 MB → 228.0 MB（-46.6%） |
| [PHP](https://imagenext.net/ja/php/) | [B2Bトップページ研究](https://b2b-top.whitepapers.ideamans.com/) | レンタルサーバー相当（Apache 2.4＋PHP 8.3・.htaccess）。ブラウザの設定のページだけで導入。WebP | 431 | 70.2 MB → 21.8 MB（-68.9%） |
| [nginxモジュール](https://imagenext.net/ja/nginx-module/) | [実例に学ぶ通販「添え言葉」](https://assist-words-blog.ideamans.com/) | DebianのVPS・ディストリビューションのnginx 1.26.3。WebP | 1,586 | 280.3 MB → 57.2 MB（-79.6%） |
| [Apacheモジュール](https://imagenext.net/ja/apache-module/) | [ideaman's Notes](https://notes.ideamans.com/) | UbuntuのVPS・Apache 2.4.58。WebPとAVIF | 415 | 111.3 MB → 17.6 MB（-84.1%） |
| [Webサーバー](https://imagenext.net/ja/server/) | 社内向けの解説サイト（ログインが必要） | AlmaLinux。既存のnginxの前に置き、画像だけを通す。WebP | 1,694 | 1枚の例: PNG 76,273バイト → WebP 34,080バイト |

画像の容量は、サイトにあるすべてのJPEG・PNG・GIFの合計と、次世代版を配信するときの合計です（MBは1024基準）。削減の幅がサイトによって違うのは、画像の中身が違うからです。スクリーンショットの多いサイトは大きく減り、このブログのように小さな画像や、もともと軽く圧縮したJPEGが多いサイトは減り方が小さくなります。

「WebPとAVIF」と書いた2つのサイトは、方針（`policy`）を `smallest` にしています。WebP版とAVIF版の両方を作り、小さいほうだけを残す設定です。AVIFは小さくなりやすい一方、変換の時間が長くなります。そこで、ほかのサイトはWebPだけ（`webp`）にしました。

## ページ単位では、どれくらい軽くなったか

ブラウザが1ページを開いたときに転送する画像の量で比べます。DevToolsのネットワークのパネルで、画像だけに絞り、キャッシュを無効にして測りました。

| 形態 | ページ | 導入前 | 導入後 | 削減 | 画像の数 |
|---|---|---:|---:|---:|---:|
| バッチ処理 | [記事一覧](https://vigilante.sitespeed.info/articles/) | 3,459 KB | 540 KB | -84.4% | 25 |
| 監視サービス | [トップページ](https://blog.ideamans.com/) | 3,311 KB | 734 KB | -77.8% | 22 |
| 監視サービス | [記事](https://blog.ideamans.com/2026/04/sitespeed-vigilante-blog.html) | 4,570 KB | 1,358 KB | -70.3% | 17 |
| PHP | [記事](https://b2b-top.whitepapers.ideamans.com/sections/hero.html) | 6,319 KB | 1,900 KB | -69.9% | 42 |
| nginxモジュール | [記事](https://assist-words-blog.ideamans.com/2026/ux-curse-of-knowledge-more.html) | 3,817 KB | 974 KB | -74.5% | 35 |
| Apacheモジュール | [記事](https://notes.ideamans.com/posts/2026/crux-vs-rum.html) | 3,004 KB | 714 KB | -76.2% | 31 |

サイト全体の削減率が-46.6%だったこのブログも、記事のページでは7割以上減っています。サイト全体の数字には、ほとんど表示されない古い画像や、変換の対象にならない小さな画像も含まれるためです。ページの表示に使う画像は、写真やスクリーンショットのような大きなものが中心なので、読む人が実際に受け取る量はこちらの表に近くなります。

## 形態の選び方

形態は、サーバーで何ができるかで決まります。上から順に、できるものを選んでください。

1. **aptやdnfでパッケージを入れ、Webサーバーのモジュールを追加できる** → Apacheモジュール・nginxモジュール
2. **Webサーバーの裏で、常駐するプログラムを動かせる** → Webサーバー（`imagenext-server`）
3. **Webサーバーの設定を変えられ、サービスを動かせる** → 監視サービス（`imagenext-watch`）
4. **プログラムを起動できるPHPがある**（レンタルサーバー） → PHP（`imagenext-php`）
5. **Webサーバーの設定を変えられ、プログラムを定期的に動かせる** → バッチ処理（`imagenext-batch`）

これはマニュアルの「[導入形態の選び方](https://imagenext.net/ja/guide/choose-a-form)」の順番です。モジュールが最初に来るのは、Webサーバー自身がリクエストのたびにオリジナルと次世代版を照合するので、画像を差し替えた直後から古い次世代版を返さず、ほかに常駐させるものも要らないからです。

ただし、今回のように「どれでも選べる」サーバーでは、運用の手間で選んでもかまいません。たとえば、記事をデプロイして公開するサイトならバッチ処理で十分です。デプロイのあとに1回変換すれば済みます。CMSから画像をアップロードするサイトなら、置いた画像を数秒で変換する監視サービスが向いています。

監視サービスとバッチ処理は、Webサーバーの設定が同じです。バッチ処理で始めて、あとからサービスを登録するだけで監視サービスに移ることもできます。

## 連載の各回

形態ごとの回では、パッケージの導入から、確認、つまずきやすい所までを順に紹介します。

- <SeriesRef url="/2026/12/imagenext-batch-vps-cron.html">(2) バッチ処理</SeriesRef> — UbuntuのVPSとnginxで、systemdのタイマーから定期的に変換します。WebPとAVIFの両方を作り、ブラウザに合わせて返し分けます
- <SeriesRef url="/2026/12/imagenext-watch-almalinux.html">(3) 監視サービス</SeriesRef> — AlmaLinuxのVPSとnginxで、サービスとして常駐させます。置いた画像が約2秒で変換されます
- <SeriesRef url="/2026/12/imagenext-php-rental-server.html">(4) PHP</SeriesRef> — レンタルサーバーと同じ条件で、ファイルを置いてブラウザの設定のページから導入します
- <SeriesRef url="/2026/12/imagenext-nginx-module-debian.html">(5) nginxモジュール</SeriesRef> — Debianのnginxにモジュールを組み込みます
- <SeriesRef url="/2026/12/imagenext-apache-module-ubuntu.html">(6) Apacheモジュール</SeriesRef> — UbuntuのApacheにモジュールを組み込みます
- <SeriesRef url="/2026/12/imagenext-server-proxy.html">(7) Webサーバー</SeriesRef> — 既存のnginxの前に置き、画像のリクエストだけを通します

導入の手順そのものは、[image/nextのドキュメント](https://imagenext.net/ja/)にまとまっています。パッケージは[pkg.imagenext.net](https://pkg.imagenext.net/)から配布しています。

## 次の回

次の回は、バッチ処理です。UbuntuのVPSで、リポジトリの追加から、設定ファイルの2行、最初の一括変換（1,138枚で11分14秒）、nginxの設定、定期実行までを、実際のコマンドと出力で紹介します。
