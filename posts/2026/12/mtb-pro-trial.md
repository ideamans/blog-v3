---
title: mtbを試す (4) mtb Proを7日間の無料試用で使ってみた
excerpt: mtbの商用の拡張「mtb Pro」を、7日間の無料試用で試しました。拡張を入れてライセンスを有効にし、Data APIではできない「記事の作成者の変更」をClaude Codeに依頼するまでの手順と画面を紹介します。
authorId: miyanaga
publishedAt: 2026-12-22 08:00:00
categories: ['mt-plugins', 'tech']
recommended: false
draft: true
image: /ogp/2026/mtb-pro-trial.jpg
---

mtbは、Movable Type（以下、MT）の公式のData APIを通じて、AIエージェントにMTを操作させるツールです。Data APIは機能が充実していますが、管理画面でしかできない操作もいくつか残っています。記事の作成者の変更、テーマの導入、カスタムブロックの作成などです。

![サイトの構築に必要な操作106種のうち、Data APIでできるのは92%。mtb Proを加えるとすべてできる](/images/2026/mtb-pro-trial/fig-coverage.webp)

こうした操作を補うのが、商用の拡張「mtb Pro」です。この記事では、7日間の無料試用でmtb Proを有効にし、Claude Codeに記事の作成者を変えてもらうところまでを試します。

<SeriesNav id="mtb" />

## mtb Proの構成

mtb Proは、次の2つを組み合わせて使います。どちらも無料で配布しています。

- **MtbPro**: MTに入れるプラグインです。管理画面でしかできなかった操作を、Data APIのエンドポイントとして追加します
- **mtb-pro**: 手元のmtbに入れる拡張です。追加されたエンドポイントを使うコマンドと、Claude Code向けのスキルが入っています

![mtb Proの構成。mtbに入れる拡張がコマンドを追加し、MTに入れるプラグインがAPIを追加する](/images/2026/mtb-pro-trial/fig-structure.webp)

コマンドを使うにはライセンスが必要です。料金は1ユーザーあたり月額$10（税込み・日割り）で、初めての人は7日間の無料試用ができます。試用にクレジットカードは要りません。

今回は、mtbのチュートリアルで構築した架空の企業サイト「Five United」のMTを使いました。MT 9.3.1にMtbPro 0.8.2を入れてあります。手元はmtbとClaude Codeを入れたDebian 12のコンテナです。mtbのインストールと接続は[こちらの記事](/2026/12/mtb-install-and-connect.html)で紹介しています。

## MTにプラグインを入れる

MtbProは、ほかのMTのプラグインと同じく、`plugins` フォルダに置いて導入します。置いたあとに管理画面を開くとアップグレードの画面が表示されるので、アップグレードを実行します。

MtbProは、導入しただけでは何も使えません。使う機能を、管理画面のプラグイン設定か `mt-config.cgi` で個別に有効にします。Data APIからは有効にできないので、AIエージェントが自分で機能を広げることはできません。手順は[mtb Proのインストール](https://www.mtbcli.com/pro/install)にまとめています。

## 手元のmtbに拡張を入れる

拡張は、mtbの公式カタログから入れます。

```bash
mtb extensions search
mtb extensions install mtb-pro
```

![公式カタログからmtb-proを探して入れたところ](/images/2026/mtb-pro-trial/01-ext-install.webp)

入れると、mtb-proが追加するコマンドの一覧が表示されます。続いて、MTの側に必要なエンドポイントがそろっているかを確認します。

```bash
mtb extensions check mtb-pro
mtb pro status
```

![MTにMtbProのエンドポイントがそろっていることを確認したところ。ライセンスはまだ有効になっていない](/images/2026/mtb-pro-trial/02-ext-check.webp)

MT側の準備はできていますが、ライセンスはまだ有効になっていません。

## ライセンスを有効にする

`mtb pro activate` を実行すると、ブラウザでmtbのアカウントの画面が開きます。今回はコンテナの中なので、`--no-browser` を付けてURLを表示させ、手元のブラウザで開きました。

```bash
mtb pro activate --no-browser
```

ブラウザでサインインすると、ライセンスを選ぶ画面になります。まだライセンスを持っていないので「7日間無料で試す」を選び、［試用を始めて有効にする］を押しました。

![mtbのアカウントで、7日間の無料試用を選ぶ画面](/images/2026/mtb-pro-trial/id-trial.webp)

画面に表示されたアクティベーションキーをコピーし、ターミナルに貼り付けると有効化が完了します。ブラウザとターミナルに同じ確認コードが表示されるので、自分の端末であることを確かめてから貼り付けます。

![アクティベーションキーを貼り付けて、試用が有効になったところ](/images/2026/mtb-pro-trial/03-activate.webp)

状態は `mtb pro status` で確認できます。

![ライセンスの状態。試用中で、期限が表示されている](/images/2026/mtb-pro-trial/04-status.webp)

ライセンスはユーザー（メールアドレス）ごとです。サイト、MT、端末の数は問いません。

## Claude Codeに作成者の変更を依頼する

記事の作成者の変更は、Data APIではできない操作の1つです。作業フォルダでClaude Codeを起動し、次のように依頼しました。

> FIVE マガジンの記事の作成者を、すべて相沢さんに変えて

![Claude Codeが、相沢さんにはこのサイトで記事を作成する権限がないことに気づき、ロールの付与について確認を求めたところ](/images/2026/mtb-pro-trial/05-ask.webp)

Claude Codeはmtb Proのスキルを読み込み、対象の記事5件を特定しました。ところが、相沢さんにはFIVE マガジンで記事を作成する権限がなく、このままでは作成者にできないことが分かりました。ロールの付与は権限を変える操作なので、Claude Codeは実行する前に確認を求めてきました。

付与してよいと答えると、作業が完了しました。

![ロールを付与したうえで、記事5件の作成者を相沢さんに変更したところ](/images/2026/mtb-pro-trial/06-done.webp)

「作成者」という名前のロールはなかったため、MT標準の「ライター」を付与しています。変更後に記事の一覧を取得し直して、結果も確認しました。管理画面で同じ作業をする場合は、ロールの付与と、記事ごとの作成者の変更を1件ずつ行うことになります。

ここまでの流れをまとめると、次のとおりです。

![依頼から監査ログへの記録までの5つの段階。権限を変える前は、人の確認を求めた](/images/2026/mtb-pro-trial/fig-author-flow.webp)

## 監査ログで操作を確認する

MtbProは、Data APIを通じた書き込みを監査ログに記録します。mtbは、操作ごとに作業の説明（作業メモ）を添えられます。Claude Codeも、今回の変更に作業メモを付けていました。何のための変更だったかも、あわせて記録されます。

```bash
mtb audit-logs list --limit 5
```

![監査ログ。作成者の変更が5件、作業メモ付きで記録されている](/images/2026/mtb-pro-trial/07-audit.webp)

AIエージェントに任せた作業を、あとから人が確認できます。

## 試してみて

- 手元での作業は、拡張を入れるコマンドと、ライセンスの有効化だけでした
- Claude Codeは、権限の不足に気づいて確認を求めてきました。ユーザーの権限を変える操作を黙って実行しないのは安心できます
- ライセンスが要るのはmtb-proのコマンドだけです。mtb本体はオープンソースで、ライセンスなしで使えます

mtb Proで使えるコマンドの一覧は、[mtbの公式サイト](https://www.mtbcli.com/pro/commands)で公開しています。
