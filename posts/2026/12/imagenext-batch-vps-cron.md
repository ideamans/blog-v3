---
title: image/next 導入記 (2) バッチ処理を、UbuntuのVPSとnginxで定期実行する
excerpt: image/nextのバッチ処理（imagenext-batch）を、Ubuntu 24.04のVPSとnginxで動かすサイトに導入しました。リポジトリの追加から、設定ファイルの2行、1,138枚の一括変換（11分14秒）、nginxの設定、systemdのタイマーでの定期実行までを、実際のコマンドと出力で紹介します。画像の容量は141.6 MBから21.3 MBになりました。
authorId: miyanaga
publishedAt: 2026-12-23 08:00:00
categories: ['webp', 'web-imaging', 'performance']
recommended: false
draft: true
image: /ogp/2026/imagenext-batch-vps-cron.jpg
---

image/nextのバッチ処理（`imagenext-batch`）は、サイトの画像をまとめてWebP・AVIFに変換するプログラムです。常駐はせず、cronやデプロイの処理から呼び出して使います。nginxやApacheには、変換した次世代版を返し分ける設定を加えます。

この回では、「[表示速度ボトルネックの実例研究](https://vigilante.sitespeed.info/)」にバッチ処理を導入した記録を紹介します。サーバーは次のような、よくあるVPSの構成です。

- Ubuntu 24.04・2 CPU・メモリ3.9 GB
- nginxで静的なHTMLと画像を配信している
- 記事はビルドしたHTMLをrsyncでデプロイする。画像はJPEGとPNGで、1,138枚

結果から書くと、画像の容量は141.6 MBから21.3 MBになり（-84.9%）、記事一覧のページで転送する画像は3,459 KBから540 KBになりました。

<SeriesNav id="imagenext" />

## このサイトでバッチ処理を選んだ理由

このサイトの画像が増えるのは、記事をデプロイしたときだけです。CMSから画像がアップロードされることはありません。それなら、変換は定期的に、またはデプロイのあとに1回動かせば足ります。常駐するサービスも、Webサーバーのモジュールも要りません。

バッチ処理は、[導入形態の選び方](https://imagenext.net/ja/guide/choose-a-form)の中で、サーバーに求めるものが最も少ない形態です。必要なのは、Webサーバーの設定を変えられることと、プログラムを定期的に動かせることの2つだけです。レンタルサーバーでも、SSHとcronが使えれば導入できます（後述）。

方針は `smallest` にしました。WebP版とAVIF版の両方を作り、小さいほうを残す設定です。AVIFを受け取れるブラウザにはAVIFを、WebPしか受け取れないブラウザにはWebPを、どちらも受け取れないブラウザには元のJPEG・PNGを返します。

## 1. リポジトリを追加して、インストールする

image/nextのパッケージは、署名付きのリポジトリ [pkg.imagenext.net](https://pkg.imagenext.net/) から配布しています。最初に1回だけ、aptにリポジトリを追加します。手順は[マニュアルのインストール](https://imagenext.net/ja/batch/install)と同じです。

```sh
sudo install -d -m 0755 /etc/apt/keyrings
curl -fsSL https://pkg.imagenext.net/imagenext.asc | sudo tee /etc/apt/keyrings/imagenext.asc > /dev/null
. /etc/os-release
sudo tee /etc/apt/sources.list.d/imagenext.sources > /dev/null <<EOF
Types: deb
URIs: https://pkg.imagenext.net/apt
Suites: ${VERSION_CODENAME}
Components: main
Signed-By: /etc/apt/keyrings/imagenext.asc
EOF
sudo apt update
sudo apt install imagenext-batch
```

`apt update` の出力に、追加したリポジトリが出ていれば成功です。

```text
Hit:2 https://pkg.imagenext.net/apt noble InRelease
```

入ったかどうかは `version` で確かめます。WebPとAVIFの変換に使うライブラリの版も表示されます。

```sh
imagenext-batch version
```

```text
imagenext-batch 1.0.1
core 1.0.1, cache layout 3
libwebp 1.6.0, libavif 1.4.1, aom 3.13.2
```

## 2. 設定ファイルを書く

パッケージは、記入するための設定ファイル `/etc/imagenext/batch.toml` を置きます。中はコメントの付いたひな形で、書き換えるのは次の2行だけです。

```toml
# /etc/imagenext/batch.toml
root = "/var/www/html"
policy = "smallest"
```

`root` は、画像が入っているドキュメントルートです。`policy` は変換の方針で、`webp`（WebPだけ）・`avif`（AVIFだけ）・`smallest`（両方を作り、小さいほうを残す）から選びます。

変換した次世代版は `<root>/imagenext` の下に、元の画像と同じ並びで置かれます。たとえば `/var/www/html/2026/a.png` のAVIF版は `/var/www/html/imagenext/2026/a.png.avif` です。元の画像には一切手を加えません。

## 3. checkで確かめる

`check` は設定ファイルを検証し、読み書きできる場所や空き容量を確かめます。何も変更しないので、何度実行してもかまいません。

```sh
sudo imagenext-batch check
```

```text
Checking /etc/imagenext/batch.toml:
  ok    /etc/imagenext/batch.toml is valid (policy smallest, jobs 1, records auto)
  ok    root /var/www/html is readable
  ok    cache_dir /var/www/html/imagenext is missing; it can be created (local file system 0xef53)
  ok    state_dir /var/lib/imagenext/var-www-html/state is missing; it can be created (local file system 0xef53)
  ok    cache layout none yet (this package: 3)
  ok    records: none yet
  ok    free space 17.1 GB (min_free 1GB)
  ok    no run holds the lock
All checks passed.
```

次世代版を置くディレクトリ（`cache_dir`）と、変換の記録を置くディレクトリ（`state_dir`）は、まだありません。最初の変換のときに作られます。

## 4. 最初の一括変換

**最初の1回はrootで実行します。** 最初の実行が、次世代版のディレクトリと記録のディレクトリを作り、Webサーバーのユーザー（Ubuntuでは `www-data`）に渡します。これで、あとから定期実行するときは `www-data` の権限で動きます。

```sh
sudo imagenext-batch run
```

1枚ごとに、変換の結果が1行ずつ出ます。たとえば、サイトのトップページの大きな写真は次のようになりました。

```text
INFO  convert.done  ideamans-cover.jpeg avif=adopted 863470→95282 (-89.0%) 831ms
INFO  convert.done  ideamans-cover.jpeg webp=adopted 863470→120618 (-86.0%) 219ms
```

863,470バイトのJPEGが、AVIFでは95,282バイト、WebPでは120,618バイトになり、両方とも採用（`adopted`）されました。AVIFの変換は831ミリ秒で、WebPの219ミリ秒の約4倍かかっています。

一方、次のように不採用（`rejected`）になる画像もあります。

```text
INFO  convert.done  apple-touch-icon.png avif=rejected 54510→3375 (-93.8%) 200ms "larger than the webp" notes=DepthReduced
INFO  convert.done  apple-touch-icon.png webp=adopted 54510→3236 (-94.1%) 16ms notes=DepthReduced
```

AVIF版がWebP版より大きかったので、`smallest` の方針どおり、小さいWebP版だけを残しました。AVIFに対応したブラウザにも、この画像はWebPで返します。

最後に集計が出ます。

```text
converted 1,138 originals in 11m14s
  adopted 2,259   rejected 11   unsupported 0   failed 6
  141.6 MB → 21.3 MB (-84.9 %)
```

1,138枚のオリジナルから、2,259個の次世代版を採用し、11分14秒かかりました。最大のメモリの使用量は85 MBでした。2 CPUの小さなVPSでも、サイトを止めずに変換できます。

時間のほとんどはAVIFの変換です。同じサイトを `policy = "webp"` で変換したときは、1分22秒で終わりました。AVIFが必要なければ、`webp` にすると最初の変換がずっと早く済みます。

`failed 6` は、途中で切れた3枚のPNG（サイト側のファイルの不具合）を、WebPとAVIFの2通りで変換しようとして失敗したものです。変換できなかった画像は、元のPNGのまま配信されます。表示が壊れることはありません。

結果は、あとからいつでも `status` で見られます。

```sh
sudo imagenext-batch status
```

```text
1,138 originals
  adopted 2,259   rejected 11   unsupported 0   failed 6
  141.6 MB → 21.3 MB (-84.9 %)
free space 17.1 GB (min_free 1GB)
last run 2026-12-20 12:39:32 UTC (run, 1138 converted)
```

## 5. nginxで次世代版を返す

変換しただけでは、まだ何も変わりません。nginxに、ブラウザが受け取れる形式に合わせて次世代版を返す設定を加えます。設定は `imagenext-batch` が出力します。

```sh
imagenext-batch gen nginx | sudo tee /etc/nginx/snippets/imagenext.conf
```

`smallest` の方針では、次の内容になります。

```nginx
# Generated by imagenext-batch gen nginx (policy: smallest). Do not edit; regenerate.
# Include it in the server { } block, next to root.
set $imagenext_avif "";
if ($http_accept ~* "image/avif(?![^,]*;\s*q=0(?:\.0*)?\s*(?:,|$))") {
    set $imagenext_avif ".avif";
}
set $imagenext_webp "";
if ($http_accept ~* "image/webp(?![^,]*;\s*q=0(?:\.0*)?\s*(?:,|$))") {
    set $imagenext_webp ".webp";
}

location ~* \.(?:jpe?g|png|gif)$ {
    add_header Vary Accept;
    # No original, no variant: a deleted image is gone at once, not at the next run.
    if (!-f $request_filename) {
        return 404;
    }
    try_files /imagenext$uri$imagenext_avif /imagenext$uri$imagenext_webp $uri =404;
}

# Variants are reached only through try_files above; direct requests get 404.
location ^~ /imagenext/ {
    internal;
}
```

ブラウザがリクエストに付ける `Accept` ヘッダーを見て、AVIF版、WebP版、オリジナルの順に、あるものを返します。応答には `Vary: Accept` を付けるので、途中のキャッシュがブラウザごとの形式を取り違えることもありません。

これを、サイトの `server { }` ブロックの `root` の隣で読み込みます。

```nginx
server {
    root /var/www/html;              # location / { } の中ではなく、server { } に書く
    include snippets/imagenext.conf;
    # ……これまでの設定……
}
```

設定を確かめて、nginxを再読み込みします。

```sh
sudo nginx -t && sudo systemctl reload nginx
```

```text
nginx: the configuration file /etc/nginx/nginx.conf syntax is ok
nginx: configuration file /etc/nginx/nginx.conf test is successful
```

## 6. systemdのタイマーで定期実行する

最後に、新しい画像を定期的に変換するようにします。Ubuntuでは、cronの代わりにsystemdのタイマーを使うのが手軽です。`imagenext-batch` がサービスとタイマーのファイルを書き出します。

```sh
sudo imagenext-batch gen systemd --out /etc/systemd/system
sudo systemctl daemon-reload
sudo systemctl enable --now imagenext-batch.timer
```

```text
wrote /etc/systemd/system/imagenext-batch.service
wrote /etc/systemd/system/imagenext-batch.timer
Created symlink /etc/systemd/system/timers.target.wants/imagenext-batch.timer → /etc/systemd/system/imagenext-batch.timer.
```

タイマーは15分ごとに、`www-data` のユーザーで `imagenext-batch run` を実行します。2回目からは、変わった画像だけを変換します。変わった画像が無ければ、1秒もかからずに終わります。サービスは低い優先度（`Nice=10`、I/Oはidle）で動くので、変換中もサイトの応答を妨げにくくなっています。

デプロイのたびにすぐ反映したいときは、デプロイのスクリプトの最後に `imagenext-batch run --quiet` を足します（[cronとデプロイ](https://imagenext.net/ja/batch/schedule)）。

## 確かめる: curlで

同じ画像のURLに、`Accept` ヘッダーを変えて3回リクエストします。トップページの大きな写真（`ideamans-cover.jpeg`）です。

```sh
curl -sI -H 'Accept: image/avif,image/webp,*/*' https://vigilante.sitespeed.info/ideamans-cover.jpeg
curl -sI -H 'Accept: image/webp,*/*' https://vigilante.sitespeed.info/ideamans-cover.jpeg
curl -sI -H 'Accept: */*' https://vigilante.sitespeed.info/ideamans-cover.jpeg
```

それぞれの応答から、必要な行だけを抜き出しました。

```text
Accept: image/avif,image/webp,*/*
content-type: image/avif
content-length: 95282
vary: Accept

Accept: image/webp,*/*
content-type: image/webp
content-length: 120618
vary: Accept

Accept: */*
content-type: image/jpeg
content-length: 863470
vary: Accept
```

AVIFを受け取れるブラウザには95,282バイトのAVIF、WebPだけなら120,618バイトのWebP、どちらも受け取れなければ863,470バイトの元のJPEGが返っています。URLは3回とも同じです。

## 確かめる: DevToolsで

ブラウザでも確かめます。Chromeで記事一覧のページを開き、DevToolsのネットワークのパネルで画像に絞って、キャッシュを無効にして読み込みました。

![記事一覧のページ。左に記事のサムネイル、右に題と概要が並ぶ](/images/2026/imagenext-batch-vps-cron/site-articles.jpg)

導入前は、サムネイルがすべてPNGで、25件で3,459 KBでした。

![導入前のDevTools。サムネイルの種類はpngで、1枚あたり62〜311 KB。25件のリクエストで3,459 KBを転送](/images/2026/imagenext-batch-vps-cron/devtools-before.png)

導入後は、同じ名前のままAVIFで返り、540 KBになりました（-84.4%）。

![導入後のDevTools。名前は同じ.pngのまま種類がavifになり、1枚あたり14〜48 KB。25件のリクエストで540 KBを転送](/images/2026/imagenext-batch-vps-cron/devtools-after.png)

PNGとJPEGのまま残った2枚（`logo_48.png` と `MT_231x104_white.jpg`）は、reCAPTCHAのロゴとバナーで、どちらも別のサイトから読み込んでいる画像です。このサーバーの外にあるので、image/nextの対象ではありません。

1枚の画像を選んで、ヘッダーも見てみます。導入前は `Content-Type: image/png` で187,275バイトでした。

![導入前の応答ヘッダー。Content-Typeはimage/png、Content-Lengthは187275](/images/2026/imagenext-batch-vps-cron/headers-before.png)

導入後は、同じURLのまま `Content-Type: image/avif` で21,312バイトです。`Vary: Accept` も付いています。

![導入後の応答ヘッダー。Content-Typeはimage/avif、Content-Lengthは21312、VaryはAccept](/images/2026/imagenext-batch-vps-cron/headers-after.png)

トップページも見ておきます。上の大きな写真が、画面でいちばん重い画像です。

![表示速度ボトルネックの実例研究のトップページ。上に大きな写真の見出し、下に最新記事が並ぶ](/images/2026/imagenext-batch-vps-cron/site-top.jpg)

導入前は、写真がJPEGで865 KB、画像の合計は18件で3,016 KBでした。

![トップページの導入前のDevTools。ideamans-cover.jpegがjpegで865 KB。18件で3,016 KBを転送](/images/2026/imagenext-batch-vps-cron/devtools-top-before.png)

導入後は、写真がAVIFで95.6 KBになり、合計は447 KBです（-85.2%）。見た目は変わりません。

![トップページの導入後のDevTools。ideamans-cover.jpegがavifで95.6 KB。18件で447 KBを転送](/images/2026/imagenext-batch-vps-cron/devtools-top-after.png)

## デプロイで更新時刻が変わっても、変換し直さない

このサイトのデプロイは、ビルドしたファイルをrsyncで送ります。送り方によっては、中身の変わっていない画像も含めて、全部の画像の更新時刻が新しくなります。

更新時刻だけで「変わったか」を判断すると、デプロイのたびに全画像を変換し直すことになります。image/nextは、更新時刻が変わった画像の中身を確かめ、同じなら変換しません。実際に1,138枚すべての更新時刻を変えてから実行したところ、変換は0枚で、2秒で終わりました。この仕組みの詳しい話は、別の記事で紹介する予定です。

## つまずきやすい所

- **rootの行は `server { }` に書く。** 設定の断片は画像用の `location` を加え、`root` を `server` から引き継ぎます。`root` が `location / { }` の中にしかないと、元の画像も含めてすべての画像が404になります
- **既存の画像用の `location` があるとき。** nginxは最初に一致した正規表現の `location` を使います。`expires` などのために画像用の `location` をすでに書いている場合は、2つ目を足さずに、`try_files` と `add_header` の行をそちらに取り込みます（[nginxの設定](https://imagenext.net/ja/guide/serve-nginx)）
- **デプロイが `imagenext/` を消さないようにする。** `rsync --delete` など、ドキュメントルートを丸ごとそろえるデプロイは、次世代版のディレクトリも消してしまいます。`--exclude=/imagenext/` で対象から外してください。消えても、次の実行で作り直すまで元の画像を返すだけで、表示は壊れません
- **最初の実行はrootで。** 最初に一般のユーザーで実行すると、ディレクトリを作れずにつまずきます。最初の1回だけ `sudo` を付け、あとはタイマーに任せます
- **Debian 12以降とAmazon Linux 2023には、cronのデーモンが入っていない。** Ubuntuと同じつもりで `/etc/cron.d` に行を書いても、何も起きず、何も知らせてくれません。この記事のようにsystemdのタイマーを使うか、先にcronを入れます

## レンタルサーバーで使うとき

バッチ処理は、rootの無いレンタルサーバーでも使えます。SSHが使えるなら、ホームディレクトリに入れます。

```sh
curl --proto '=https' --tlsv1.2 -fsSL https://pkg.imagenext.net/install.sh | sh -s -- imagenext-batch --dir "$HOME/bin"
```

設定ファイルには、コントロールパネルに表示されるドキュメントルートの絶対パスを `root` に書き、記録の置き場所（`state_dir`）もホームディレクトリの下に指定します。定期実行は、コントロールパネルのcronに登録します。実行時間に制限のあるサーバーでは、`--max-time 50s` で区切って少しずつ変換できます。Apacheのサーバーなら、nginxの代わりに `imagenext-batch gen htaccess` が出力する規則を `.htaccess` の先頭に貼ります。

SSHが使えないサーバーでの手順を含め、詳しくはマニュアルの[インストール](https://imagenext.net/ja/batch/install)と[はじめかた](https://imagenext.net/ja/batch/get-started)にあります。PHPが動くレンタルサーバーなら、ブラウザの画面だけで導入できるPHPの形態も選べます。こちらは<SeriesRef url="/2026/12/imagenext-php-rental-server.html">第4回</SeriesRef>で紹介します。

## 次の回

次の回は、監視サービス（`imagenext-watch`）です。このブログのサーバー（AlmaLinuxのVPS）で、サービスとして常駐させました。7,329枚の画像を起動直後に変換し、そのあとは新しく置いた画像を約2秒で変換します。設定はバッチ処理とほとんど同じで、nginxの設定はまったく同じです。
