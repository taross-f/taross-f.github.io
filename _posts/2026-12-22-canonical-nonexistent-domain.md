---
tags: SEO Next.js SearchConsole
title: canonicalが存在しないドメインを指していたのでsitemap 1,358URLが全部そっち向きだった
---

[埼玉の補助金ナビ](https://kosodate.taross-f.dev/)（1,358URL）の検索流入がほとんどなかった。

# 原因

実URLは `kosodate.taross-f.dev` なのに、canonical・sitemap.xmlの全URL・robots.txtのSitemap行が、DNSの引けない `kosodate-support.jp` を指していた。存在しない場所を正規URLとして案内していたので、インデックスされるはずがなかった。

# 直した

`lib/site.ts` など5ファイルのベースURLを実URLに置き換えてデプロイ。canonical・sitemap・robots.txtが正しい向きになったことを確認し、Search Consoleにsitemapを再送信した（検出1,358ページ、成功）。

ついでにこのブログもcanonicalが無くog:urlが空だったので直した。

ドメインを変えたらcanonical・sitemap・robots.txtの3点セットを実URLで確認すること。環境変数でベースURLを上書きしている場合はデプロイ後の実物確認までが修正。
