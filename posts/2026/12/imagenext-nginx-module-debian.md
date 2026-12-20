---
title: image/next 導入記 (5) nginxモジュールを、Debianのnginxに組み込む
excerpt: Debian 13のVPSで動いているnginxに、image/nextのnginxモジュールをaptで入れました。設定はserver { } に空のimagenext { } を書くだけです。既存の1,586枚はimagenext-batchで2分47秒で変換し、280.3 MBが57.2 MBになりました。
authorId: miyanaga
publishedAt: 2026-12-27 08:00:00
categories: ['webp', 'web-imaging']
recommended: false
image: /ogp/2026/imagenext-nginx-module-debian.jpg
draft: true
---

image/nextを自社のサイトに入れていく連載の5回目です。今回は **nginxモジュール**を、DebianのVPSで動いているnginxに入れます。

ディストリビューションのnginxを `apt` で入れて使っているVPSなら、この形態がいちばん手軽です。パッケージを1つ入れて、`server { }` に空の `imagenext { }` ブロックを書くだけで、同じURLのままWebPを返すようになります。常駐するサービスとcronは要りません。

入れたサイトは「[実例に学ぶ通販「添え言葉」](https://assist-words-blog.ideamans.com/)」です。通販サイトのマイクロコピーの実例集で、各サイトの画面を切り抜いたPNGが記事ごとにたくさん載っています。結果を先に書くと、サイトの1,586枚の画像は280.3 MBから57.2 MBに（79.6%削減）、35枚の画像が載った記事の画像の転送量は3,817 KBから974 KBになりました。

<SeriesNav id="imagenext" />

## 試した環境

- Debian 13（trixie）のVPS
- nginx 1.26.3（Debianのパッケージのnginx）。ドキュメントルートは `/var/www/html`
- image/nextは公開中の0.1.1。変換の方針は既定の `webp`

![実例に学ぶ通販「添え言葉」の記事のページ。通販サイトの画面を切り抜いた画像が並ぶ](/images/2026/imagenext-nginx-module/site.webp)

## nginxモジュールのしくみ

モジュールはnginxの中で、画像のリクエストごとにオリジナル（元の画像）と次世代版（WebP版・AVIF版）を照合し、ブラウザに合う方を返します。次世代版がまだ無い画像には、まずオリジナルを返し、その応答のあとでパッケージに同梱した変換プログラムを起動します。変換プログラムはnginxとは別のプロセスで動くので、変換が失敗してもnginxには影響しません。

次世代版と記録は `/var/lib/imagenext/` の下に置かれ、ドキュメントルートには何も書きません。デプロイでドキュメントルートを丸ごと入れ替えても、次世代版は消えません。

## 1. リポジトリを登録する

image/nextのパッケージは、署名付きのaptリポジトリpkg.imagenext.netから配布しています。最初に一度だけ登録します。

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
```

リポジトリはディストリビューションの版ごとに分かれていて、`Suites` には `trixie` などのコード名が入ります。Debian 12・13、Ubuntu 22.04・24.04に対応しています。

## 2. モジュールを入れる

```sh
sudo apt install libnginx-mod-http-imagenext
```

入るのは、nginxのモジュール本体、モジュールを読み込む設定、変換プログラムの3つです。

```text
/usr/lib/nginx/modules/ngx_http_imagenext_module.so
/usr/share/nginx/modules-available/mod-http-imagenext.conf
/usr/libexec/imagenext/nginx/imagenext-convert
/var/lib/imagenext
```

モジュールの読み込みは、パッケージが `/etc/nginx/modules-enabled/50-mod-http-imagenext.conf` で済ませます。`load_module` の行を `nginx.conf` へ書き足す必要はありません。書き足すと二重の読み込みとなり、`nginx -t` が失敗します。

## 3. server { } にimagenext { } を書く

サイトの `server { }` に、空の `imagenext { }` ブロックを足します。

```nginx
server {
    listen 80;
    server_name example.com;
    root /var/www/html;

    imagenext { }
}
```

設定はこれだけです。オリジナルはこの `server` の `root` にある画像で、すべて既定値のまま有効になります。変換の方針を変えたいときは、ブロックの中に書きます（たとえば `policy smallest;` でAVIFも作る）。

**`root` は `server { }` の直下に書きます。** モジュールは `server` ブロックの `root` を読みます。`location / { }` の中にしか `root` が無いと、`nginx -t` が `imagenext: no root` で止まります。

設定を確かめて、再読み込みします。

```sh
sudo nginx -t && sudo systemctl reload nginx
```

```text
nginx: configuration file /etc/nginx/nginx.conf test is successful
```

再読み込みすると、モジュールがこのサイトの設定を、既定値を埋めた形で `/var/lib/imagenext/var-www-html/state/effective.toml` に書き出します。サイトのディレクトリの名前は、ドキュメントルートのパスから付けられます（`/var/www/html` なら `var-www-html`）。

```toml
form = "nginx"
root = "/var/www/html"
cache_dir = "/var/lib/imagenext/var-www-html/cache"
state_dir = "/var/lib/imagenext/var-www-html/state"
policy = "webp"
min_saving = 0.05
extensions = ["jpg", "jpeg", "png", "gif"]
min_size = "5KB"
max_size = "10MB"
jobs = 1
min_free = "1GB"
```

（抜粋です。実際のファイルには、画質やログの設定も入っています。）

## 4. 最初のリクエストはオリジナル、数秒後にWebP

1枚の画像に、WebPを受け付けるブラウザと同じ `Accept` を付けて2回リクエストしました。

```sh
curl -sI -H 'Accept: image/webp' https://example.com/articles/ux-curse-of-knowledge-more/devirock.png \
  | grep -i -E 'content-type|content-length|vary'
```

1回目（12:54:55）は、まだ次世代版が無いのでPNGのまま返ります。

```text
content-type: image/png
content-length: 30314
vary: Accept
```

4秒後（12:54:59）の2回目は、同じURLでWebPが返りました。

```text
content-type: image/webp
content-length: 18464
vary: Accept
```

1回目の応答のあとで変換プログラムが動き、次世代版を作ったわけです。30,314バイトのPNGが18,464バイトになりました。

どちらの応答にも `Vary: Accept` が付きます。`Accept` によって中身が変わることを、ブラウザや途中のキャッシュに知らせるためです。

## 5. 既存の画像はimagenext-batchで一括変換する

モジュールだけでも、アクセスがあるたびに画像は変換されていきます。ただ、モジュールが同時に動かす変換は既定で1つなので、画像の多いページは何回か表示してから揃います。アクセスを待たずに全部変換しておくには、バッチ処理の `imagenext-batch` を足します。

```sh
sudo apt install imagenext-batch
```

モジュールが書き出した `effective.toml` を指定すれば、モジュールと同じ設定・同じディレクトリで変換します。ディレクトリの持ち主のnginxのユーザー（Debianでは `www-data`）で実行します。

```sh
sudo -u www-data imagenext-batch status --config /var/lib/imagenext/var-www-html/state/effective.toml
```

確認のためのリクエストで変換された4枚を除き、1,582枚が未変換でした。

```text
1,586 originals
  adopted 4   rejected 0   unsupported 0   failed 0
  135.1 KB → 72.4 KB (-46.4 %)
  unconverted 1,582 (the next run converts them)
free space 15.9 GB (min_free 1GB)
```

一括変換を実行します。

```sh
sudo -u www-data imagenext-batch run --config /var/lib/imagenext/var-www-html/state/effective.toml
```

```text
converted 1,582 originals in 2m47s (4 up to date)
  adopted 1,580   rejected 0   unsupported 2   failed 0
  280.1 MB → 57.1 MB (-79.6 %)
```

2 CPUのVPSで2分47秒でした。たとえば692,534バイトの `site-ogp.png` は、76,856バイトのWebP（-88.9%）になっています。終わったあとの `status` は次のとおりです。

```text
1,586 originals
  adopted 1,584   rejected 0   unsupported 2   failed 0
  280.3 MB → 57.2 MB (-79.6 %)
free space 15.9 GB (min_free 1GB)
last run 2026-12-20 12:58:00 UTC (run, 1582 converted)
```

モジュールのキャッシュのために、別の `batch.toml` を書かないでください。既定値がモジュールと違うため、別のキャッシュができてしまいます。必ずモジュールが書き出した `effective.toml` を指定します。

## DevToolsで見た結果

ChromeのDevToolsでネットワークのパネルを開き、種類を「画像」に絞って、キャッシュを無効にして読み込みました。ページは「[ux-curse-of-knowledge-more](https://assist-words-blog.ideamans.com/2026/ux-curse-of-knowledge-more.html)」の記事で、画像は35枚です。

導入前はPNGのまま返り、画像の転送量は3,817 KBでした。

![導入前のDevToolsのネットワークのパネル。画像のタイプはpng](/images/2026/imagenext-nginx-module/before-network.webp)

導入後は、名前は `.png` のまま、タイプがwebpになりました。転送量は974 KBです。

![導入後のDevToolsのネットワークのパネル。名前は .pngのまま、タイプがwebpになり、下の欄に974 KBを転送しましたと出ている](/images/2026/imagenext-nginx-module/after-network.webp)

1枚のレスポンスのヘッダーには、`Content-Type: image/webp` と `Vary: Accept` が付いています。

![導入後の1枚の画像のレスポンスヘッダー。Content-Typeはimage/webp、VaryはAccept](/images/2026/imagenext-nginx-module/after-headers.webp)

## 結果

| | 導入前 | 導入後 |
|---|---:|---:|
| サイトの画像（1,586枚） | 280.3 MB | 57.2 MB（-79.6%） |
| 記事のページの画像（35枚） | 3,817 KB | 974 KB |

このサイトの画像は画面を切り抜いたPNGで、前回のスクリーンショットのJPEG（-68.9%）よりも縮み方が大きく、サイト全体で元の約5分の1になりました。

## つまずきやすい所

### nginxを更新するときはモジュールも一緒に

nginxの動的モジュールは、読み込むnginxと版がぴったり合っている必要があります。image/nextのnginxモジュールは、ディストリビューションのnginxの版に合わせて作っています。どちらもリポジトリから入れていれば、`apt upgrade` で一緒に揃います。

- Debianが新しいnginxを出し、対応するモジュールがまだ公開されていないとき、`apt upgrade` はnginxを**保留**します（kept back）。モジュールの公開を待ってください
- `apt full-upgrade` や `apt install nginx`、リリースのアップグレードでは、代わりにモジュールの**削除**を提案することがあります（`The following packages will be REMOVED: libnginx-mod-http-imagenext`）。そのまま進めないでください。設定に `imagenext { }` が残っていると、次の再起動でnginxが `unknown directive "imagenext"` で起動しなくなります

### 外すときは、設定が先・パッケージが後

nginxには知らないディレクティブを読み飛ばす仕組みがありません。パッケージを先に消すと、残った `imagenext { }` のせいでサイト全体が止まります。外すときは、`imagenext { }` を消して再読み込みしてから、パッケージを削除します。

### ログのレベル

モジュールのログはnginxのエラーログに出ます。Debianの既定の `error` レベルでは、空き容量が足りないといった警告が出ません。`error_log /var/log/nginx/error.log warn;` にしておくと安心です。

手順の正本は、image/nextのマニュアルの[nginxモジュールのはじめかた](https://imagenext.net/ja/nginx-module/get-started)と[運用](https://imagenext.net/ja/nginx-module/operations)です。

## 次の回

次の回は、UbuntuのVPSのApacheに、Apacheモジュールを入れます。こちらは `ImageNext On` の1行で有効になります。変換の方針を `smallest` にして、AVIFも作ります。
