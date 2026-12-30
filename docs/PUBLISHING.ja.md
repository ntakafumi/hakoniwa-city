# GitHub に上げる手順

[English](PUBLISHING.md) | **日本語**

このフォルダーは、そのまま1つのリポジトリになるように作ってあります。
README・Colab ノートブック・`package.json` の中のリンクは、次の名前を前提にしています。

- アカウント: `ntakafumi`
- リポジトリ名: `hakoniwa-city`
- ブランチ: `main`

違う名前にするときは、最後の「名前を変えるとき」を見てください。

## 1. 上げる前の確認

ターミナルでこのフォルダーに入り、次を実行します。

```
npm install --ignore-scripts
npm test
npm run check
```

Node.js 22 で実行します。
ソース配布用の圧縮だけに Terser を使います。
圧縮済みの HTML を開くときに Node.js は不要です。
金閣の実地図がない環境では、テストが合成した池と建物を使います。
実地図を使う試験では `HAKONIWA_REQUIRE_LOCAL=1 npm test` と指定してください。

`npm run check` はソースの検査です。
キャラクターの配布条件、実機の描画性能、配布先の動作は別に確認します。
共通ZIPと高精細キャラクターを内蔵した単体HTMLは、ソースの履歴に含めません。

## 2. 既存のリポジトリを更新する

変更を作業用のブランチにプッシュし、`main` 宛てのプルリクエストを作ります。
テスト結果と公開するファイルを確認してからマージします。
リリースを作るときは、更新後の `main` のコミットを選びます。
タグと `package.json` のバージョンを照合し、タグの先頭には `v` を付けます。

### 新しいリポジトリを作る場合

GitHub で `hakoniwa-city` という名前の空のリポジトリを作ります(README やライセンスは追加しない。Public)。
そのあと、このフォルダーで次を実行します。

```
git init -b main
git add .
git commit -m "HakoniwaCity 0.4.0"
git remote add origin https://github.com/ntakafumi/hakoniwa-city.git
git push -u origin main
```

- `examples-local/`(祇園四条など、実在の地図から作ったデータ)は `.gitignore` で外してあるので、上がりません。
- ブラウザの「ファイルをアップロード」でも上げられますが、`.github` と `.gitignore` のような名前がドットで始まるものが漏れやすいので、上のコマンドか GitHub Desktop をおすすめします。

## 3. 公開後に確認する項目

| すること | 場所 | できること |
|---|---|---|
| ブラウザ版の動作確認 | このブランチの ZIP を展開し、`dist/hakoniwa.html` を開く | 公開中の GitHub Pages は変更しない |
| Actions の結果を見る | Actions タブ | push のたびにテストと1ファイル版の作成が走る |
| 説明を入れる | リポジトリ右上の About | 例:「地図から歩ける3D箱庭をつくる three.js ライブラリ」。Website に Pages の URL |

## 4. 上げたあとの動作確認

| 確認 | やり方 | こうなれば正しい |
|---|---|---|
| ブラウザ版 | Pages の URL を開き「サンプル(架空の町)」を押す | 町が出て、矢印キーで歩ける |
| 実在の場所 | 地名を検索して「箱庭をつくる」 | 数十秒で街が出る。右下に出典が出る |
| Colab | README の「Open in Colab」を押し、セルを実行 | ノートブックの中に同じ画面が出る |
| ライブラリ | `examples/minimal.html` を Pages で開く(`…/examples/minimal.html`) | 秋の夕方の町が出て歩ける |

Colab は GitHub 上の `dist/hakoniwa.html` を読みます。プログラムを直したら `node tools/build-single.mjs` で作り直してから push してください(`publish-check` が代わりにやります)。

## 5. 公開してよいもの・気をつけるもの

- プログラム、プリセット、架空の町、文書はすべて MIT で公開できます。
- 実在の場所のシーン JSON・素材 JSON・GLB・画像を載せるときは、`NOTICE.ja.md` の「実在の場所から作った箱庭を公開するとき」を読んでください。
- キャラクターの GLB は入れません(利用者がブラウザで開く作りです)。

## 名前を変えるとき

アカウント名やリポジトリ名が違う場合は、次のファイルの `ntakafumi/hakoniwa-city` を書き換えます。

- `README.md` と `README.ja.md`(Colab のバッジ、Pages の URL、jsDelivr の URL)
- `colab/HakoniwaCity_Colab.ipynb`(バッジと、セルの `repository`)
- `package.json`(`repository` `homepage` `bugs`)
- `docs/PUBLISHING.md` と `docs/PUBLISHING.ja.md`
