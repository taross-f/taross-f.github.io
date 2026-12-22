---
layout: post
title: "canonicalが存在しないドメインを指していた話 — sitemap 1,358URLが全部そっち向きだった"
date: 2026-12-22
categories: [開発]
tags: [SEO, Next.js, Search Console]
---

埼玉の補助金・助成金を市町村別に検索できるサイト [埼玉の補助金ナビ](https://kosodate.taross-f.dev/) を作っている。ページ数は市町村ページと制度ページで1,358URLある。ところが、検索流入がほとんどない。調べてみたら、原因はコンテンツでも被リンクでもなく、もっと初歩的なところにあった。

## canonicalもsitemapも、存在しないドメインを指していた

サイトの実URLは `kosodate.taross-f.dev` なのに、HTMLのcanonical、sitemap.xml内の全URL、robots.txtのSitemap行が、すべて `kosodate-support.jp` を指していた。このドメインはDNSが引けない。つまり検索エンジンに対して「正規URLはあっちです」と、存在しない場所を1,358ページ分案内し続けていたことになる。

これではインデックスされるはずがない。ページ自体は200で返っていて、タイトルもdescriptionもJSON-LDも入っていたので、表面だけ見ると「SEO対策はできている」ように見えるのが厄介だった。

## 直し方

ベースURLを定数化していた `lib/site.ts` など5ファイルのドメインを実URLに置き換えてデプロイ。反映後にcanonical・sitemap・robots.txtがすべて `kosodate.taross-f.dev` を指すことを確認し、Search Console（ドメインプロパティ `taross-f.dev`）にsitemapを再送信した。検出ページ数は1,358で、ステータスは成功。あとはインデックスが増えるのを待つだけになった。

ついでにこのブログ側も点検したら、canonicalが無く、og:urlが空で出力されていた。こちらも修正済みで、登録済み30件／未登録47件がどう動くか見ているところ。

## 教訓

- ドメインやベースURLを変えたら、canonical・sitemap・robots.txtの3点セットを必ず実URLで確認する。トップページが表示されることと、検索エンジンへの案内が正しいことは別問題。
- 「インデックスされない」ときは、コンテンツの質を疑う前に、Search Consoleのsitemap検出数とcanonicalの向き先を見る。今回のように、原因が1行の定数ということがある。
- 環境変数（`NEXT_PUBLIC_SITE_URL` など）でベースURLを上書きしている場合は、コードを直しても本番に反映されないことがある。デプロイ後の実物確認までが修正。

同じ轍を踏んでいる個人開発のサイトは、意外と多いんじゃないかと思う。
