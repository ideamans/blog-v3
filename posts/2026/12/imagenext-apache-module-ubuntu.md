---
title: image/next 導入記 (6) Apacheモジュールを、UbuntuのApacheに組み込んでAVIFも配信する
excerpt: Ubuntu 24.04のVPSで動いているApacheに、image/nextのApacheモジュールをaptで入れました。VirtualHostに2行を足すだけで、AVIFを受け付けるブラウザにはAVIF、WebPだけのブラウザにはWebPを返します。415枚の画像は111.3 MBから17.6 MBになりました。
authorId: miyanaga
publishedAt: 2026-12-28 08:00:00
categories: ['webp', 'web-imaging']
recommended: false
image: /ogp/2026/imagenext-apache-module-ubuntu.jpg
draft: true
---

image/nextを自社のサイトに入れていく連載の6回目です。今回は **Apacheモジュール**を、UbuntuのVPSで動いているApacheに入れます。

Apacheを `apt` や `dnf` で入れて使っているVPSなら、この形態が手軽です。パッケージを1つ入れて、VirtualHostに `ImageNext On` を書けば有効になります。今回はもう1行 `ImageNextPolicy smallest` を足して、WebPとAVIFの両方を作り、ブラウザが受け付ける中でいちばん小さいものを返すようにしました。

入れたサイトは「[ideaman's Notes](https://notes.ideamans.com/)」です。Webパフォーマンスの調査のメモが中心で、グラフや散布図のPNGが多く載っています。結果を先に書くと、415枚の画像は111.3 MBから17.6 MBに（84.1%削減）、31枚の画像が載った記事の画像の転送量は3,004 KBから714 KBになりました。

<SeriesNav id="imagenext" />

## 試した環境

- Ubuntu 24.04のVPS（2 CPU・メモリ3.9 GB）
- Apache 2.4.58（UbuntuのパッケージのApache）。ドキュメントルートは `/var/www/html`
- image/nextは公開中の1.0.1。変換の方針は `smallest`（WebPとAVIFを作り、小さい方を残す）

![ideaman's Notesの記事のページ。CrUXと全ブラウザのRUMを突き合わせた記事](/images/2026/imagenext-apache-module/site.webp)

## Apacheモジュールのしくみ

しくみは前回のnginxモジュールと同じです。モジュールはApacheの中で、画像のリクエストごとにオリジナル（元の画像）と次世代版（WebP版・AVIF版）を照合し、ブラウザに合う方を返します。次世代版がまだ無い画像には、まずオリジナルを返し、その応答のあとで同梱の変換プログラムを起動します。

次世代版と記録は `/var/lib/imagenext/` の下に置かれ、ドキュメントルートには何も書きません。キャッシュはサイトごとに持つので、あとでnginxに乗り換えても、作った次世代版はそのまま使えます。

## 1. リポジトリを登録する

pkg.imagenext.netのaptリポジトリを、最初に一度だけ登録します（前回と同じ手順です）。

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

## 2. モジュールを入れる

```sh
sudo apt install libapache2-mod-imagenext
```

入るのは、モジュール本体、読み込みの設定、変換プログラムです。

```text
/etc/apache2/mods-available/imagenext.conf
/etc/apache2/mods-available/imagenext.load
/usr/lib/apache2/modules/mod_imagenext.so
/usr/libexec/imagenext/apache/imagenext-convert
/var/lib/imagenext
```

パッケージが `a2enmod imagenext` まで済ませるので、自分でモジュールを有効にする必要はありません。ただし、読み込んだだけでは何もしません。`imagenext.load` には次のように書いてあります。

```apache
# image/next: WebP / AVIF for every image Apache serves (libapache2-mod-imagenext).
# Enabled by the package (a2enmod imagenext). It does nothing until a virtual host says `ImageNext On`.
LoadModule imagenext_module /usr/lib/apache2/modules/mod_imagenext.so
```

## 3. VirtualHostに2行を足す

サイトのVirtualHostに、`ImageNext On` と `ImageNextPolicy smallest` を足します。

```apache
<VirtualHost *:80>
    ServerName   example.com
    DocumentRoot /var/www/html

    ImageNext       On
    ImageNextPolicy smallest
</VirtualHost>
```

`ImageNext On` だけなら、既定の方針の `webp` で動きます。ほかの設定は、`ImageNext` に設定名をCamelCaseでつないだディレクティブとして書きます（`ImageNextShortCache 5s` など）。オリジナルは `DocumentRoot` にある画像です。

設定を確かめて、再読み込みします。

```sh
sudo apachectl configtest && sudo systemctl reload apache2
```

知らないディレクティブや誤った値は、`configtest` が報告します。

## 4. 最初はPNG、4秒後にAVIF

1枚の画像を、AVIFを受け付けるブラウザと同じ `Accept` で、4秒おきに3回リクエストしました。

```sh
curl -sI -H 'Accept: image/avif,image/webp,*/*' https://example.com/posts/2026/crux-vs-rum/lcp-scatter-all.png \
  | grep -i -E 'content-type|content-length|vary'
```

1回目（13:00:29）は、まだ次世代版が無いのでPNGのまま返ります。

```text
content-type: image/png
content-length: 139271
vary: Accept
```

2回目（13:00:33）からはAVIFが返りました。3回目（13:00:37）も同じです。

```text
content-type: image/avif
content-length: 27713
vary: Accept
```

139,271バイトの散布図のPNGが、27,713バイトのAVIFになりました。

### WebPだけのブラウザにはWebP

同じ画像を、AVIFを受け付けないブラウザの `Accept`（`image/webp` だけ）でリクエストすると、WebPが返ります。

```sh
curl -sI -H 'Accept: image/webp' https://example.com/posts/2026/crux-vs-rum/lcp-scatter-all.png \
  | grep -i -E 'content-type|content-length'
```

```text
content-type: image/webp
content-length: 48564
```

`smallest` はWebP版とAVIF版の両方を作り、ブラウザが受け付けるものの中から小さい方を返します。どちらも受け付けない古いブラウザには、元のPNGを返します。URLはどれも同じです。

## 5. 既存の画像はimagenext-batchで一括変換する

アクセスを待たずに全部の画像を変換しておくため、バッチ処理の `imagenext-batch` を足しました。

```sh
sudo apt install imagenext-batch
```

モジュールが書き出した `effective.toml` を指定し、Apacheのユーザー（Ubuntuでは `www-data`）で実行します。これで、モジュールと同じ設定・同じディレクトリで変換します。

```sh
sudo -u www-data imagenext-batch run --config /var/lib/imagenext/var-www-html/state/effective.toml
```

```text
converted 413 originals in 9m57s (2 up to date)
  adopted 816   rejected 7   unsupported 3   failed 0
  111.0 MB → 17.6 MB (-84.2 %)
```

2 CPUのVPSで9分57秒かかりました。AVIFはWebPよりも変換に多くの計算が要るので、`smallest` や `avif` の方針では時間が長くなります。昼間に動いているサーバーで実行するなら、マニュアルのとおり `nice -n 10 ionice -c3` を付けて低い優先度で動かすと、サイトの応答への影響を抑えられます。

`adopted` は配信に使うと決めた次世代版の数です。1枚のオリジナルからWebP版とAVIF版の2つを数えます。`rejected` の7は、作ってみたものの採用しなかった次世代版です。次世代版は、オリジナルより十分に小さくならなければ（既定で5%以上）使いません。

終わったあとの `status` は次のとおりです。

```sh
sudo -u www-data imagenext-batch status --config /var/lib/imagenext/var-www-html/state/effective.toml
```

```text
415 originals
  adopted 820   rejected 7   unsupported 3   failed 0
  111.3 MB → 17.6 MB (-84.1 %)
free space 15.4 GB (min_free 1GB)
last run 2026-12-20 13:10:44 UTC (run, 413 converted)
```

## DevToolsで見た結果

ChromeのDevToolsでネットワークのパネルを開き、種類を「画像」に絞って、キャッシュを無効にして読み込みました。ページは「[CrUXはどのくらいあてになるか](https://notes.ideamans.com/posts/2026/crux-vs-rum.html)」の記事で、画像は31枚です。

導入前は、グラフのPNGがそのまま返り、画像の転送量は3,004 KBでした。

![導入前のDevToolsのネットワークのパネル。グラフの画像のタイプはpng](/images/2026/imagenext-apache-module/before-network.webp)

導入後は、名前は `.png` のまま、タイプがavifになりました。ChromeはAVIFを受け付けるので、ほとんどの画像でAVIFが選ばれています。転送量は714 KBです。

![導入後のDevToolsのネットワークのパネル。名前は .pngのまま、タイプがavifになっている](/images/2026/imagenext-apache-module/after-network.webp)

1枚のレスポンスのヘッダーには、`Content-Type: image/avif` と `Vary: Accept` が付いています。

![導入後の1枚の画像のレスポンスヘッダー。Content-Typeはimage/avif、Content-Lengthは21368、VaryはAccept](/images/2026/imagenext-apache-module/after-headers.webp)

## 結果

| | 導入前 | 導入後 |
|---|---:|---:|
| サイトの画像（415枚） | 111.3 MB | 17.6 MB（-84.1%） |
| 記事のページの画像（31枚） | 3,004 KB | 714 KB |
| 散布図1枚（lcp-scatter-all.png） | 139,271バイト（PNG） | AVIF 27,713バイト／WebP 48,564バイト |

この散布図では、AVIFがWebPよりさらに4割ほど小さくなりました。変換に時間がかかってもAVIFを作る価値があるのは、こういう画像です。逆に、AVIFの方が大きくなる画像では、`smallest` はWebPだけを残します。

## つまずきやすい所

### 外すときは、設定が先・パッケージが後

パッケージを先に消すと、設定に残った `ImageNext` のディレクティブのせいで、Apacheが次の再起動で起動しなくなります（`Invalid command 'ImageNext'`）。外すときは、VirtualHostから `ImageNext` の行を消して再読み込みしてから、パッケージを削除します。パッケージを消しても壊れない設定にしておきたいなら、ディレクティブを `<IfModule imagenext_module>` で囲む方法もあります（[マニュアルの運用](https://imagenext.net/ja/apache-module/operations)）。

### 方針を変えたら、作り直しに時間がかかる

`webp` から `smallest` のように変換の方針を変えると、モジュールはキャッシュが別の設定で作られたことに気づき、次世代版を作り直します。リクエストに応じて少しずつ作り直すので、全部を早く揃えたいときは、もう一度 `imagenext-batch run` を実行します。AVIFを作る方針では、今回のように数百枚で10分ほどかかることを見込んでおきます。

### nginxに乗り換えても変換し直さない

キャッシュはモジュールではなくサイト（`/var/lib/imagenext/var-www-html/`）に属します。同じドキュメントルートのままApacheからnginxに移っても、作った次世代版はそのまま使えます。

手順の正本は、image/nextのマニュアルの[Apacheモジュールのはじめかた](https://imagenext.net/ja/apache-module/get-started)です。

## 次の回

次の回は連載の最終回です。今のWebサーバーに手を入れられないサイトのために、Webサーバー（imagenext-server）を前に置くプロキシのモードを試します。最後に、6つの形態の選び方を振り返ります。
