---
title: mtbを試す (1) インストールして、いまのMovable Typeにつないでみた
excerpt: 'いま動いているMovable Typeを、Claude CodeなどのAIエージェントに日本語で頼んで操作できるようになります。使うのは無料のオープンソース「mtb」で、MT 6系などの古い版にもつながります。導入から最初の依頼までを、5つの手順と画面で追えます。'
authorId: miyanaga
publishedAt: 2026-12-16 08:00:00
categories: ['mt-plugins', 'tech']
recommended: false
image: /ogp/2026/mtb-install-and-connect-2.jpg
---

Movable Type（以下、MT）のサイト構築と日々の更新をAIエージェントに任せるためのツール「mtb」を公開しました。この記事では、何も入っていない環境にmtbを入れて、いま動いているMTにつなぎ、Claude Codeに最初の依頼をするところまでを試します。

試した環境はDebian 12のコンテナです。Claude Codeは入っていて、mtbはまだ入っていない状態から始めました。つなぐ先のMTはMT 9.3.1で、サイトが4つ入っています。

<SeriesNav id="mtb" />

## mtbとは

mtbは、MTの機能をAIエージェントが扱えるコマンドとして提供するコマンドラインツールです。人がClaude CodeやCodexといったAIエージェントに依頼すると、AIエージェントがmtbを使い、MT公式のData APIを通じてMTを操作します。オープンソース（MITライセンス）で、無料で使えます。

![人がAIエージェントに依頼し、AIエージェントがmtbを使ってData API経由でMTを操作する関係図](/images/2026/mtb-install/fig-relation.webp)

## 用意するもの

- Data APIを有効にしたMT。MT 6系などの古いバージョンにもつなげます
- MTのユーザー。管理者でなくても構いません
- AIエージェント。この記事ではClaude Codeを使います

つなぐまでの手順は、次の5つです。この記事も、この順に進めます。

![mtbのインストール、Claude Codeのプラグインの導入、Webサービスパスワードの発行、接続先の登録、Claude Codeへの依頼の5つの手順](/images/2026/mtb-install/fig-steps.webp)

## インストールする

macOSとLinuxは、次のコマンドでインストールします。今回はホームディレクトリの下に置きました。

```bash
curl -fsSL https://bin.ideamans.com/install/mtb.sh | bash -s -- --install-dir ~/.local/bin
```

![インストールスクリプトが、環境に合ったmtbをダウンロードし、チェックサムを確かめて置いたところ](/images/2026/mtb-install/01-install.webp)

OSとCPUを判定して、合うファイルを落とし、チェックサムを確かめてから置きます。最後に「PATHに入っていない」と出たら、`~/.local/bin` をPATHに足します。

```bash
export PATH="$HOME/.local/bin:$PATH"
mtb --version
```

WindowsはPowerShellで `irm https://bin.ideamans.com/install/mtb.ps1 | iex` を実行します。

## Claude Codeのプラグインを入れる

mtbの使い方と、MTでサイトを構築するための知識をまとめたプラグインを、作業フォルダに入れます。プラグインがあると、Claude Codeはmtbのコマンドを探り当てる手間なく、最初から正しい使い方で作業します。

```bash
mkdir my-mt && cd my-mt
claude plugin marketplace add ideamans/mtb-extensions --scope project
claude plugin install mtb@mtbcli --scope project
```

![プラグインの配布元を登録し、mtbのプラグインをこのフォルダに入れたところ](/images/2026/mtb-install/03-plugin.webp)

`--scope project` を付けると、このフォルダの `.claude/settings.json` に記録され、このフォルダでClaude Codeを起動したときだけ読み込まれます。

## MTのWebサービスパスワードを発行する

mtbはData APIでMTにサインインします。そのとき使うのは、ログインのパスワードとは別の「Webサービスパスワード」です。MTの管理画面で、ユーザー情報の編集画面を開き、右の「Webサービスパスワード」から発行します。

![MTの管理画面で、Webサービスパスワードの発行ダイアログを開いたところ](/images/2026/mtb-install/mt-webservice-password.webp)

発行したパスワードが表示されるのは、この1回だけです。控えておきます。

## 接続先を登録する

接続先に名前を付けて登録します。指定するのは、MTのData APIのURLです。

```bash
mtb profile add my-mt --base-url https://example.com/mt/mt-data-api.cgi
```

![接続先を登録すると、MTのData APIの版を調べ、そのままサインインまで進んだところ](/images/2026/mtb-install/04-login.webp)

mtbはMTに問い合わせて、使えるData APIの版を自動で判定します。続けてサインインするかを聞かれるので、ユーザー名とWebサービスパスワードを入力します。入力したパスワードは画面に出ず、保存もされません。保存するのはサインインしたあとのセッションで、期限切れのときはmtbが取り直します。

この手順は人が行います。AIエージェントへパスワードを渡さないためです。

## つながったかを確かめる

```bash
mtb auth status
mtb sites list --fields id,name
```

![サインインの状態と、MTにあるサイトの一覧を表示したところ](/images/2026/mtb-install/05-status.webp)

MTにある4つのサイトが返ってきました。`--fields` で、取り出す項目を名前とIDだけに絞っています。

## Claude Codeに最初の依頼をしてみる

作業フォルダでClaude Codeを起動します。初めてのフォルダでは、このフォルダを信頼するかを聞かれます。信頼すると、入れたプラグインが読み込まれます。

```bash
claude
```

![作業フォルダを信頼するかの確認](/images/2026/mtb-install/06-trust.webp)

試しに「MTにあるサイトと、それぞれの記事の数を教えて」と頼みました。

![Claude Codeがmtbを使ってMTに問い合わせ、サイトと記事の数を答えたところ](/images/2026/mtb-install/07-first-question.webp)

Claude Codeはプラグインのスキルを読み込み、mtbでMTに問い合わせて、サイトごとの記事とウェブページの数を表にまとめました。読み取りだけの操作なので、確認なしで実行しています。ここまで来れば、準備は完了です。

## つまずいたところ

- インストール先がPATHに入っていませんでした。インストールの最後に出る案内のとおり、PATHに足せば解決します
- 接続先のURLは、管理画面のURLではなくData APIのURLです。`mt.cgi` ではなく `mt-data-api.cgi` を指定します

## 次にやること

次の記事では、mtbのチュートリアルに沿って、静的なHTMLで作られた48ページのWebサイトを、AIエージェントにMTのサイトにしてもらいます。チュートリアルは[mtbの公式サイト](https://www.mtbcli.com/tutorial/)で公開しています。
