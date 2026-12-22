---
tags: SEO Next.js SearchConsole
title: canonicalが存在しないドメインを指していたのでsitemap 1,358URLが全部そっち向きだった
---

埼玉の補助金・助成金を市町村別に検索できる[埼玉の補助金ナビ](https://kosodate.taross-f.dev/)というサイトを作っています。市町村ページと制度ページで1,358URLくらいあるんですが、検索流入がほとんどない。コンテンツが弱いのかなと思って調べていったら、原因はもっと初歩的なところにありました。

# canonicalもsitemapも存在しないドメインを指していた

サイトの実URLは `kosodate.taross-f.dev` なのに、HTMLのcanonical、sitemap.xml内の全URL、robots.txtのSitemap行が、すべて `kosodate-support.jp` を指していました。このドメインはDNSが引けません。

つまり検索エンジンに対して「正規URLはあっちです」と、存在しない場所を1,358ページ分案内し続けていたことになります。これではインデックスされるはずがないですね。

厄介なのは、ページ自体は200で返っていて、タイトルもdescriptionもJSON-LDも入っていたことです。表面だけ見ると「SEO対策はできている」ように見える。自分でもそう思ってました。

# 直した

ベースURLを定数化していた `lib/site.ts` など5ファイルのドメインを実URLに置き換えてデプロイ。反映後にcanonical・sitemap・robots.txtがすべて `kosodate.taross-f.dev` を指すことを確認して、Search Console（ドメインプロパティ `taross-f.dev`）にsitemapを再送信しました。検出ページ数は1,358でステータスは成功。あとはインデックスが増えるのを待つだけです。

ついでにこのブログ側も点検したら、canonicalが無くてog:urlが空で出力されていました。こちらも直したので、登録済み30件／未登録47件がどう動くか見ているところです。

# 教訓

- ドメインやベースURLを変えたら、canonical・sitemap・robots.txtの3点セットを実URLで確認する。トップページが表示されることと、検索エンジンへの案内が正しいことは別問題でした
- 「インデックスされない」ときはコンテンツの質を疑う前に、Search Consoleのsitemap検出数とcanonicalの向き先を見る。原因が1行の定数ということがあります
- 環境変数（`NEXT_PUBLIC_SITE_URL` など）でベースURLを上書きしている場合、コードを直しても本番に反映されないことがあるので、デプロイ後の実物確認までが修正です

同じ轍を踏んでいる個人開発のサイト、意外と多いんじゃないかと思います。
