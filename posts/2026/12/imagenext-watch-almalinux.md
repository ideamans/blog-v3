---
title: image/next 導入記 (3) 監視サービスを、AlmaLinuxのVPSで常駐させる
excerpt: image/nextの監視サービス（imagenext-watch）を、AlmaLinux 10のVPSとnginxで動かすこのブログに導入しました。dnfでの導入から、watch.toml、check、サービスの起動までの手順と、7,329枚を6分23秒で変換したあと、新しく置いた画像が約2秒でWebPになる様子を紹介します。比較記事の画像を変換させない工夫も書きました。
authorId: miyanaga
publishedAt: 2026-12-24 08:00:00
categories: ['webp', 'web-imaging', 'performance']
recommended: false
draft: true
image: /ogp/2026/imagenext-watch-almalinux.jpg
---

image/nextの監視サービス（`imagenext-watch`）は、サーバーで常駐して、ドキュメントルートの画像を見張るプログラムです。画像が追加・差し替えされると数秒後にWebP・AVIFの次世代版を作り、画像が削除されると次世代版も削除します。配信はnginxやApacheが受け持ち、image/nextはリクエストのたびの処理には関わりません。

この回では、いまお読みのideaman's Blogに監視サービスを導入した記録を紹介します。サーバーは次のような構成です。

- AlmaLinux 10のVPS（2 CPU・メモリ3.9 GB）
- nginxでHTMLと画像を配信している
- 2017年からの記事の画像が7,329枚。新しい記事はデプロイで、画像はその都度増える

結果から書くと、画像の容量は426.8 MBから228.0 MBになり（-46.6%）、トップページで転送する画像は3,311 KBから734 KBになりました。新しく置いた画像は約2秒でWebPになります。

<SeriesNav id="imagenext" />

## このサイトで監視サービスを選んだ理由

<SeriesRef url="/2026/12/imagenext-batch-vps-cron.html">前回のバッチ処理</SeriesRef>は、定期的に、またはデプロイのあとに一括変換を実行する形態でした。新しい画像は、次の実行までは元のJPEG・PNGで配信されます。

このブログは記事の数が多く、画像の追加や差し替えもたびたびあります。サービスを常駐できるVPSなので、監視サービスを選びました。変換のタイミングを気にしなくて済みます。cronの設定も、デプロイの手順の変更も要りません。

監視サービスとバッチ処理は、Webサーバーの設定がまったく同じです。違うのは、変換を何が動かすかだけです。方針は `webp` にしました。画像の枚数が多いので、変換の時間がかかるAVIFは作らず、WebPだけにしています。

## 1. リポジトリを追加して、インストールする

RHEL互換のOS（RHEL・Rocky Linux・AlmaLinux・Amazon Linux）では、リポジトリの定義を1つ置いてから、dnfで入れます。

```sh
sudo curl -fsSL -o /etc/yum.repos.d/imagenext.repo https://pkg.imagenext.net/rpm/imagenext.repo
sudo dnf install imagenext-watch
```

置かれる定義は次のとおりです。パッケージとリポジトリの両方に署名があり、dnfがそれを確かめます。

```ini
[imagenext]
name=image/next
baseurl=https://pkg.imagenext.net/rpm/el/$releasever/$basearch
enabled=1
gpgcheck=1
repo_gpgcheck=1
gpgkey=https://pkg.imagenext.net/imagenext.asc
```

初回のインストールでは、署名の鍵を取り込んでよいかを聞かれます。`https://pkg.imagenext.net/imagenext.asc` からの鍵であることを確かめて、進めます。

```text
Key imported successfully
（中略）
Installed:
  imagenext-watch-0.1.1-1.x86_64

Complete!
```

入ったものは、設定ファイル、プログラム、systemdのユニットだけです。

```sh
rpm -ql imagenext-watch
```

```text
/etc/imagenext
/etc/imagenext/watch.toml
/usr/bin/imagenext-watch
/usr/lib/systemd/system/imagenext-watch.service
/usr/share/doc/imagenext-watch/copyright
/var/lib/imagenext
```

サービスは、無効の状態で入ります。設定を書くまでは何も動きません。

## 2. watch.tomlを書く

`/etc/imagenext/watch.toml` は、コメントの付いたひな形で入っています。このブログでは、次の3行を書きました。

```toml
# /etc/imagenext/watch.toml
root = "/var/www/html"
policy = "webp"
exclude = ["*.raw.*"]
```

`root` はドキュメントルートです（AlmaLinuxのnginxの既定は `/usr/share/nginx/html` です。ご自分のサーバーの `root` に合わせてください）。`policy` は `webp`・`avif`・`smallest` から選びます。

3行目の `exclude` は、変換しない画像の指定です。このブログには、画像の形式や画質を比べる記事があります。そこに載せた画像がWebPにすり替わると、読者が受け取る画像と記事の数字が合わなくなります。そこで、**ファイル名に `.raw.` を入れた画像は変換しない**という決まりにしました。`jpeg-q80.raw.jpg` のような名前の画像は、掲載したままのバイトで配信されます。書き手は、設定ファイルを触らずに、ファイル名だけで「この画像は変換しない」を選べます。

すでに公開している比較記事の画像は、名前を変えるとURLが変わってしまいます。こちらは437枚を、`root` からの相対パスで `exclude` に1つずつ並べました。

ほかの項目は、ひな形のコメントのとおり既定値のままです。毎日3:00と起動直後にドキュメントルート全体を確かめる（棚卸し）、ファイルの変化が2秒止まってから変換する、といった設定です。

## 3. サービスのユーザーをnginxにする

監視サービスは、Webサーバーのユーザーで動きます。書き込んだ次世代版を、Webサーバーがそのまま読めるようにするためです。RHEL互換のOSでは、既定は `apache` ユーザーです。

nginxだけで配信しているサーバーでは、`apache` ユーザーがありません。パッケージもこのユーザーは作らないので、そのままではサービスが起動しません。ドロップインでユーザーを `nginx` に変えます（[変換するユーザー](https://imagenext.net/ja/reference/configuration#service-user)）。

```sh
sudo systemctl edit imagenext-watch
```

```ini
[Service]
User=nginx
Group=nginx
```

Apacheで配信しているサーバーなら、この手順は要りません。

## 4. checkで確かめる

`check` は、watch.tomlの検証に加えて、ドキュメントルートのファイルシステムが変更を通知できるか、監視するディレクトリの数がシステムの上限に収まるかまで確かめます。

```sh
sudo imagenext-watch check
```

```text
Checking /etc/imagenext/watch.toml:
  ok    the service runs as apache (imagenext-watch.service)
  ok    /etc/imagenext/watch.toml is valid (policy webp, jobs 1, records auto)
  ok    root /var/www/html is readable
  ok    cache_dir /var/www/html/imagenext is missing; it can be created (local file system 0xef53)
  ok    state_dir /var/lib/imagenext/var-www-html/state is missing; it can be created (local file system 0x794c7630)
  ok    cache layout none yet (this package: 3)
  ok    records: none yet
  ok    free space 17.1 GB (min_free 1GB)
  ok    no run holds the lock
  ok    root is on 0xef53, which sends change notifications (inotify)
  ok    876 directories to watch (limit 29,866, shared by every program of this user)
  ok    inventory "0 3 * * *": next at 2026-12-21 03:00 +00:00 (and right after start); settle 2s
All checks passed.
```

1行目は、サービスを動かすユーザーです。このときの記録は、サービスを既定の `apache` ユーザーで動かしたものです。

下の3行が、監視サービスならではの確認です。

- **inotify**: Linuxのinotifyで、ファイルの変更の通知を受け取れます。ネットワーク越しのファイルシステムなど、通知を送らない場所では、棚卸しだけで補うことになります
- **876 directories to watch (limit 29,866)**: inotifyは、ディレクトリ1つにつき1つの監視を使います。このブログのドキュメントルートには876のディレクトリがあり、上限の29,866に収まっています
- **inventory**: 次の棚卸しの予定です。起動直後にも1回行います

ディレクトリの数が上限を超えるときは、上限を上げます（[監視の上限](https://imagenext.net/ja/watch/operations)）。

```sh
echo 'fs.inotify.max_user_watches = 524288' | sudo tee /etc/sysctl.d/90-imagenext.conf
sudo sysctl --system
```

## 5. nginxで次世代版を返す

nginxの設定は、`imagenext-watch` が出力します。RHEL互換のOSのnginxには `/etc/nginx/snippets` が無いので、既定のserverが読み込む `default.d/` に置きます。

```sh
imagenext-watch gen nginx | sudo tee /etc/nginx/default.d/imagenext.conf
```

```nginx
# Generated by imagenext-watch gen nginx (policy: webp). Do not edit; regenerate.
# Include it in the server { } block, next to root.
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
    try_files /imagenext$uri$imagenext_webp $uri =404;
}

# Variants are reached only through try_files above; direct requests get 404.
location ^~ /imagenext/ {
    internal;
}
```

前回のバッチ処理と同じ形で、方針が `webp` なのでAVIFの行がありません。ブラウザがWebPを受け取れると伝えてきて、WebP版があればWebP版を、なければ元の画像を返します。

自分で書いた `server { }` でサイトを配信しているときは、その中に `include /etc/nginx/default.d/imagenext.conf;` と書きます。`conf.d/` には置かないでください。`conf.d/` は `http { }` で読み込まれ、この断片はそこでは使えません。

```sh
sudo nginx -t && sudo systemctl reload nginx
```

## 6. サービスを起動する

```sh
sudo systemctl enable --now imagenext-watch
journalctl -u imagenext-watch -f
```

起動すると、まず棚卸しで、ドキュメントルートにあるすべての画像を変換します。このブログの7,329枚は、6分23秒で終わりました。終わったところで `status` を見ます。

```sh
imagenext-watch status
```

```text
7,329 originals
  adopted 3,104   not adopted 4,225 (rejected, unsupported or failed; records are off)
  426.8 MB → 228.0 MB (-46.6 %)
free space 16.3 GB (min_free 1GB)
last inventory 2026-12-20 12:50:25 UTC (start, 7329 converted)
the watcher is running (pid 8, since 2026-12-20 12:44:02 UTC)
```

WebP版を採用したのは3,104枚です。残りの4,225枚の内訳は、次のとおりでした。

- **対象外（unsupported）4,158枚**: ほとんどが5 KB以下の小さな画像です。小さな画像は変換しても得るものがわずかなので、既定（`min_size = "5KB"`）では変換しません
- **不採用（rejected）55枚**: WebPにしても十分に小さくならなかった画像です。元の画像より5%以上小さくならなければ、元の画像を返します
- **失敗（failed）12枚**: 変換できなかった画像です。元の画像のまま配信されます

採用されなかった画像も、元のJPEG・PNGで配信されるだけで、表示が崩れることはありません。

## 7. 新しい画像を置いてみる

監視サービスの本領は、ここからです。サービスが動いている状態で、ドキュメントルートに写真を1枚コピーしました。

```sh
date +%T.%N; sudo cp photo.jpg /var/www/html/images/imagenext-watch-demo.jpg
```

```text
12:51:28.579181918
```

ジャーナルには、次の行が出ました。

```text
2026-12-20T12:51:30Z INFO  convert.done  images/imagenext-watch-demo.jpg webp=adopted 133489→43392 (-67.5%) 119ms notes=ExifDropped,XmpDropped
```

12時51分28秒にコピーして、30秒には変換が終わっています。設定の `settle = "2s"` のとおり、ファイルの変化が2秒止まるのを待ってから変換し、変換そのものは119ミリ秒でした。133,489バイトのJPEGが、43,392バイトのWebPになりました（-67.5%）。撮影の情報（EXIF・XMP）は、配信には要らないので次世代版には入れません。

すぐにリクエストすると、WebPが返ります。

```sh
curl -sI -H 'Accept: image/webp' https://blog.ideamans.com/images/imagenext-watch-demo.jpg
```

```text
content-type: image/webp
content-length: 43392
x-content-type-options: nosniff
```

次に、この画像を削除します。

```sh
sudo rm /var/www/html/images/imagenext-watch-demo.jpg
```

直後のリクエストは404でした。nginxの設定は、元の画像が無ければ次世代版が残っていても返さないので、削除した画像はすぐに見えなくなります。次世代版のファイルも、監視サービスが削除します。

## 確かめる: DevToolsで

このブログのトップページを、Chromeで開きました。

![ideaman's Blogのトップページ。見出しの下に最新記事のカードが並ぶ](/images/2026/imagenext-watch-almalinux/site-top.jpg)

DevToolsのネットワークのパネルで画像に絞り、キャッシュを無効にして読み込みます。導入前は、22件で3,311 KBでした。

![導入前のDevTools。記事の画像の種類はpngとjpegで、大きなものは500〜700 KB台。22件で3,311 KBを転送](/images/2026/imagenext-watch-almalinux/devtools-before.png)

導入後は、同じ名前のままWebPで返り、734 KBになりました（-77.8%）。

![導入後のDevTools。名前は同じ.pngや.jpgのまま種類がwebpになった。22件で734 KBを転送](/images/2026/imagenext-watch-almalinux/devtools-after.png)

1枚を選んでヘッダーを見ると、`Content-Type: image/webp` と `Vary: Accept` が付いています。

![導入後の応答ヘッダー。URLは.pngのまま、Content-Typeはimage/webp、VaryはAccept](/images/2026/imagenext-watch-almalinux/headers-after.png)

記事のページでも比べました。「[表示速度ボトルネックの「実例研究」ブログを始めました](https://blog.ideamans.com/2026/04/sitespeed-vigilante-blog.html)」です。

![記事のページ。題の下に、Lighthouseの結果を並べた大きなスクリーンショットがある](/images/2026/imagenext-watch-almalinux/site-post.jpg)

導入前は17件で4,570 KBでした。

![記事のページの導入前のDevTools。ogp.jpgなどのjpegが300〜500 KB台。17件で4,570 KBを転送](/images/2026/imagenext-watch-almalinux/devtools-post-before.png)

導入後は1,358 KBです（-70.3%）。

![記事のページの導入後のDevTools。ほとんどがwebpになり、screenshot.pngだけがpngで692 KBのまま。17件で1,358 KBを転送](/images/2026/imagenext-watch-almalinux/devtools-post-after.png)

`screenshot.png` だけがPNGのまま、692 KBで残っています。これは画像の最適化の診断ツールを紹介した記事のスクリーンショットで、先ほどの「比較記事の画像」として `exclude` に入れた437枚の1つです。設定のとおり、元のまま配信されています。

## つまずきやすい所

- **nginxだけのRHEL互換のサーバーでは、ユーザーを変える。** 既定の `apache` ユーザーがないと、サービスが起動しません。手順3のドロップインで `nginx` にします
- **断片は `conf.d/` に置かない。** `default.d/` に置くか、自分の `server { }` の中で読み込みます。`conf.d/` に置くと、nginxの設定の検査で止まります
- **比べるための画像は変換させない。** 画質や形式を比べる記事の画像は、`exclude` で外します。新しい画像はファイル名の決まり（このブログでは `.raw.`）、公開済みの画像はパスの一覧が便利です
- **デプロイで `imagenext/` を消さない。** `rsync --delete` などでドキュメントルートを丸ごとそろえると、次世代版のディレクトリも消えます。`--exclude=/imagenext/` を付けてください。このブログのデプロイもそうしています。消えた場合は、監視サービスが気づいてすぐに作り直し、それまでは元の画像を返します
- **起動直後はCPUを使う。** 最初の棚卸しはサイト全体を変換するので、数分から、大きなサイトでは数時間かかります。サービスは低い優先度（`Nice=10`、I/Oはidle）で動き、既定では1枚ずつ変換します（`jobs = 1`）。小さなサーバーでは、この既定のままにしてください

## 次の回

次の回は、PHPの形態（`imagenext-php`）です。Apacheと.htaccessとPHPしか使えないレンタルサーバーと同じ条件で、ファイルをアップロードし、ブラウザの設定のページだけで導入します。
