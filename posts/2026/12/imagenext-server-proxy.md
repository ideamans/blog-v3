---
title: image/next 導入記 (7) Webサーバーを、今のWebサーバーに手を入れずに前に置く
excerpt: 今のWebサーバーに手を入れられない、PHPもモジュールも使えない。そんなサイトのために、image/nextのWebサーバー（imagenext-server）をプロキシのモードで前に置きました。AlmaLinuxのVPSにdnfで入れ、設定は4行です。連載の最後に、6つの形態の選び方も振り返ります。
authorId: miyanaga
publishedAt: 2026-12-29 08:00:00
categories: ['webp', 'web-imaging']
recommended: false
image: /ogp/2026/imagenext-server-proxy.jpg
draft: true
---

image/nextを自社のサイトに入れていく連載の最終回です。今回は **Webサーバー（imagenext-server）** を、**プロキシのモード**で使います。

これまでの回は、どれも今のWebサーバーの設定に手を入れるか、ドキュメントルートにファイルを置くものでした。ところが、サイトによってはそれができません。Webサーバーの設定は別の担当が管理している、作り込んだ設定に触りたくない、PHPとモジュールが使えない、といった場合です。

プロキシのモードのimagenext-serverは、今のWebサーバーには何も足しません。前に立って画像のリクエストだけを受け取り、今のWebサーバーからHTTPでオリジナルを取ってきて変換し、次世代版を返します。

入れたのは、社内向けの解説サイト（instructions.ideamans.com）です。製品の仕組みを説明するアニメーションの静止画など、PNGが1,694枚あります。ログインが要るサイトなので画面はお見せできませんが、curlの出力で動きを確かめます。1枚の例では、76,273バイトのPNGが34,080バイトのWebPになりました。

<SeriesNav id="imagenext" />

## 試した環境

- AlmaLinux 9のVPS
- 今のWebサーバー（nginx）は、そのまま同じマシンの `127.0.0.1:8080` で動かす。設定とドキュメントルートは変えない
- その前に置いたnginxがHTTPSを受けている。今回の作業でこのnginxに足すのは、画像のパスをimagenext-serverへ回す `location` だけ
- image/nextは公開中の1.0.1。変換の方針は既定の `webp`

## しくみ

```text
画像　　：ブラウザ → 前に置いた nginx → imagenext-server（:8090）→ 今までの Web サーバー（:8080）
画像以外：ブラウザ → 前に置いた nginx → 今までの Web サーバー（:8080）
```

1. 前に置いたnginxが、画像のリクエストだけをimagenext-serverに回します。HTMLなどは今までどおり、今のWebサーバーへ送ります
2. imagenext-serverは、画像への最初のリクエストで、今のWebサーバーからオリジナルを取得して手元に写します
3. 最初の応答はオリジナルのまま返し、そのあとでWebP版を作ります
4. 次のリクエストからは、ブラウザに合わせてWebP版かオリジナルを返します
5. 写しは既定で1時間は新しいものとして扱い、それを過ぎると、応答する前に今のWebサーバーへ更新を確かめます。差し替えた画像に古いWebP版を返すことはありません

オリジンが返す404や403もそのまま通すので、消した画像や見せてはいけない画像を、写しから配信してしまうこともありません。

## 1. リポジトリを登録して入れる

pkg.imagenext.netのdnfリポジトリを登録し、`imagenext-server` を入れます。RHEL・Rocky Linux・AlmaLinuxの8・9・10で同じ手順です。

```sh
sudo curl -fsSL -o /etc/yum.repos.d/imagenext.repo https://pkg.imagenext.net/rpm/imagenext.repo
sudo dnf install imagenext-server
```

初めてのときは、リポジトリの署名鍵を取り込むかを聞かれるので、`y` で進めます。

パッケージはサービスを無効の状態で入れ、起動はしません。設定を書いてから起動します。

## 2. server.tomlを書く

`/etc/imagenext/server.toml` を、次の4行にします。

```toml
listen = "127.0.0.1:8090"
origin = "http://127.0.0.1:8080"
origin_host = "instructions.ideamans.com"
policy = "webp"
```

| キー | 意味 |
|---|---|
| `listen` | imagenext-serverが待ち受けるアドレス。前に置いたnginxからだけ届けばよいので `127.0.0.1` |
| `origin` | オリジナルを取りに行く先。今のWebサーバー。**これを書くとプロキシのモードになる** |
| `origin_host` | オリジンに送る `Host` ヘッダー。今のWebサーバーがバーチャルホストでサイトを分けているときに要る |
| `policy` | 変換の方針。`webp`・`avif`・`smallest` |

取得したオリジナルの写し、次世代版、記録は、既定で `/var/lib/imagenext/<オリジンのホスト名>/` の下に置かれます。今のWebサーバーのドキュメントルートには何も書きません。

## 3. サービスを起動する

RHEL互換のOSでは、サービスはApacheのユーザー（`apache`）で動く設定になっています。**Apacheを入れていない、nginxだけのマシンには `apache` ユーザーがありません。** そのままでは起動できないので、マニュアルのとおりnginxのユーザーで動かします。

```sh
sudo systemctl edit imagenext-server
```

```ini
[Service]
User=nginx
Group=nginx
```

保存したら、起動して、起動時にも立ち上がるようにします。

```sh
sudo systemctl enable --now imagenext-server
```

## 4. 前に置いたnginxで画像のパスだけを回す

前に置いたnginxの `server { }` に、画像のパスの `location` を足します。

```nginx
server {
    listen 443 ssl;
    server_name instructions.ideamans.com;
    # （証明書などの設定は今までどおり）

    # 画像だけを imagenext-server へ
    location ~* \.(?:jpe?g|png|gif)$ {
        proxy_pass http://127.0.0.1:8090;
        proxy_set_header Host $host;
        proxy_redirect off;
    }

    # それ以外は今までどおり、今の Web サーバーへ
    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_redirect off;
    }
}
```

```sh
sudo nginx -t && sudo systemctl reload nginx
```

プロキシには画像のパスだけを回してください。imagenext-serverは、画像でないパスへのリクエストを404にして、オリジンへは送りません。オリジンは手前のプロキシをインターネットより信頼していることが多く、すべてのパスを中継すると、誰でもその信頼を使えてしまうためです。

## 5. 確かめる

imagenext-serverに直接、WebPを受け付けるブラウザと同じ `Accept` で、同じ画像を3回リクエストしました。

```sh
curl -sI -H 'Accept: image/webp' http://127.0.0.1:8090/animations/lightfile-proxy/frames/01-overview/1-01.png
```

1回目は、今のWebサーバーから取ってきたオリジナルのPNGがそのまま返ります。

```text
HTTP/1.1 200 OK
vary: Accept
content-length: 76273
content-type: image/png
x-content-type-options: nosniff
```

2回目からはWebPです。3回目も同じものが返りました。

```text
HTTP/1.1 200 OK
vary: Accept
content-length: 34080
content-type: image/webp
x-content-type-options: nosniff
```

76,273バイトのPNGが34,080バイトのWebPになりました。ブラウザで確かめるときは、DevToolsのネットワークのパネルで画像のタイプがwebpになっていることと、レスポンスのヘッダーに `Vary: Accept` が付いていることを見ます。前に置いたnginxを通した `https://` のURLでも、同じ結果になります。

プロキシのモードでは、画像は見られたものから順に変換されます。まだ一度も見られていない画像はオリジンから取得してもいないので、ほかの回のようなサイト全体の削減量は、今回は出していません。

## つまずきやすい所

### アクセス制御は、画像のlocationにも書く

このサイトはログインが要るので、前に置いたnginxの `location /` で認証を確かめています。画像の `location` を足したら、そこにも同じ認証を書きます。書き忘れると、画像だけがログインなしで見えてしまいます。imagenext-serverはオリジンへブラウザのCookieや認証のヘッダーを送らないので、オリジン側の認証には頼れません。

### imagenext-serverが止まったときのこと

上の設定では、imagenext-serverが止まっていると、画像のリクエストが502になります。止まっている間はオリジンから直接返すように、代わりの経路を足しておくと安心です（今回のサイトでは入れていません）。

```nginx
location ~* \.(?:jpe?g|png|gif)$ {
    proxy_pass http://127.0.0.1:8090;
    proxy_set_header Host $host;
    proxy_intercept_errors on;
    error_page 502 504 = @origin;
}
location @origin {
    proxy_pass http://127.0.0.1:8080;
    proxy_set_header Host $host;
}
```

### クエリ文字列の付いたURLは別の画像として扱う

プロキシのモードでは、`/a.jpg?w=300` と `/a.jpg?w=600` を別のオリジナルとして写します。オリジンがクエリで中身を変えることがあるためです。そのぶん、誰かが `/a.jpg?1`、`/a.jpg?2`… と付けると、写しが増えていきます。ディスクの空きを見張り、サイトが使わないクエリは前段で取り除いてください。

## ローカルのモードもある

imagenext-serverには、もう1つ**ローカルのモード**があります。オリジナルをHTTPで取得せず、同じマシンのドキュメントルートを直接読みます。`server.toml` には、`origin` の代わりに `root` を書きます。

```toml
root = "/var/www/html"
listen = "127.0.0.1:8090"
```

Webサーバーの設定に、画像のパスをimagenext-serverへ回す `location` を足すのは同じです。モジュールを入れられないWebサーバーでも、常駐プログラムを動かせるなら使えます。リクエストのたびにオリジナルを照合するので、差し替えた画像にもすぐ追いつきます。

プロキシのモードは、オリジンの中身に手が届かないときのためのものです。今回のように、同じマシンの別のWebサーバーにも、別のマシンのサイトにも、CDNとオリジンの間にも置けます。手順はマニュアルの[はじめかた（ローカルのモード）](https://imagenext.net/ja/server/get-started)と[プロキシとして使う](https://imagenext.net/ja/server/proxy)にあります。

## 連載のまとめ: 6つの形態の選び方

7回にわたって、自社のサイトにimage/nextの6つの形態を1つずつ入れてきました。最後に、結果と選び方を振り返ります。

| 形態 | 入れたサイトと環境 | 画像 | 結果 |
|---|---|---:|---|
| バッチ処理（imagenext-batch） | 表示速度ボトルネックの実例研究。UbuntuのVPSのnginx、タイマーで定期実行 | 1,138枚 | 141.6 MB → 21.3 MB（-84.9%） |
| 監視サービス（imagenext-watch） | ideaman's Blog。AlmaLinuxのVPSのnginx | 7,329枚 | 426.8 MB → 228.0 MB（-46.6%） |
| PHP（imagenext-php） | B2Bトップページ研究。ApacheとPHPのレンタルサーバー | 431枚 | 70.2 MB → 21.8 MB（-68.9%） |
| nginxモジュール | 実例に学ぶ通販「添え言葉」。DebianのVPSのnginx | 1,586枚 | 280.3 MB → 57.2 MB（-79.6%） |
| Apacheモジュール | ideaman's Notes。UbuntuのVPSのApache | 415枚 | 111.3 MB → 17.6 MB（-84.1%） |
| Webサーバー（imagenext-server） | 社内向けの解説サイト。AlmaLinuxのVPS、今のWebサーバーの前に置いた | 1,694枚 | 1枚の例で76,273 → 34,080バイト |

削減率の違いは、形態の違いではなく画像の違いです。どの形態も、変換するコアは同じです。ブログは小さな画像が多く、変換の対象にならないもの（既定で5 KB以下）が半分以上あったので、全体の率が低く出ています。

選び方は、サーバーで何ができるかを、上から順に確かめていくのが早道です。

1. **ディストリビューションのnginxやApacheに、パッケージとモジュールを入れられる** → nginxモジュール・Apacheモジュール。設定は1〜2行で、リクエストのたびに照合する
2. **モジュールは入れられないが、常駐プログラムは動かせる** → Webサーバー（imagenext-server）。今のWebサーバーに手を入れられないならプロキシのモード
3. **Webサーバーの設定を変えられ、サービスを動かせる** → 監視サービス。画像を置いて数秒でWebPになる
4. **ApacheとPHPのレンタルサーバー** → PHP。FTPとブラウザだけで入る
5. **Webサーバーの設定は変えられ、cronやデプロイの処理でプログラムを動かせる** → バッチ処理

どれを選んでも、設定の書き方とキャッシュの構成は共通です。たとえばバッチ処理で始めて、あとで監視サービスやモジュールに乗り換えても、作った次世代版は変換し直さずにそのまま使えます。まずは今の環境で入れられるものから始めて、困ったら乗り換える、で構いません。

形態ごとの違いは、マニュアルの[導入形態の選び方](https://imagenext.net/ja/guide/choose-a-form)に図と表でまとめています。image/nextはMITライセンスのオープンソースで、商用のサイトでも無料で使えます。[image/nextのドキュメント](https://imagenext.net/ja/)から、お使いの環境に合う形態を試してみてください。
