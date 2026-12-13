# 権利・第三者の部品・データの出典(NOTICE)

任意で読み込む[建物、航空写真、点群の提供元と利用条件](docs/REGIONAL.ja.md)も確認してください。

[English](NOTICE.md) | **日本語**

このリポジトリにあるのは「**ソフトウェア**」と、少しの「**サンプルデータ**」です。これを使って作った箱庭は3つめの「**あなたの成果物**」で、もとにした地図データの条件がかかります。この文書は3つすべてを扱います。

各提供元の公開ページを 2026年11月24日に確認した内容です。要約であり、法的な助言ではありません。公開や販売の前に、リンク先の最新の条件を確かめてください。

## 1. このプログラムの使い方(できること)

HakoniwaCity は **MIT License** で公開しています([`LICENSE`](LICENSE))。

Copyright © 2026 Takafumi Nakanishi

| できること | 条件 |
|---|---|
| 目的を問わず使う(商用を含む) | なし |
| 複製する、改変する、自分のソフトウェアに組み込む | なし |
| 複製や改変版を公開・配布・再許諾・販売する | 複製または重要な部分に、著作権表示とライセンス文を残す |

- ソフトウェアは現状のまま提供され、**いかなる保証もありません**。利用によって生じた損害について、作者は責任を負いません。
- 改変した部分を公開する義務はなく、自分で足した部分に別のライセンスを付けてもかまいません。
- 「TakaBounce」の名称と『TakaBounce Campus 3D』のキャラクターは、このライセンスの対象外です。キャラクターのモデルは含まれていません。

## 2. このリポジトリに含まれるもの

| 対象 | 権利者・ライセンス |
|---|---|
| `src/` `tools/` `tests/` `index.html` `colab/` `examples/minimal.html` `dist/` のプログラム | © 2026 Takafumi Nakanishi、MIT |
| `src/style/`(画面の仕上げ、空、追従カメラの元コード) | 同じ作者の『TakaBounce Campus 3D』v8 から移したもの。© 2026 Takafumi Nakanishi、MIT |
| `presets/` のプリセット、`docs/` `prompts/` の文書 | 同上(MIT) |
| `examples/demo-town/` | `tools/make-demo.mjs` が作る架空のデータ。実在の地図データを含まない。MIT |
| 建物・屋根・看板・木・車・小物の形状 | Canvas 2D と three.js で生成 |
| 「リアル」の路面と外壁（`src/style/scans.js`、`dist/` に収録） | Poly Haven の [Asphalt 02](https://polyhaven.com/a/asphalt_02) / [Rough Plaster 03](https://polyhaven.com/a/rough_plaster_03)（[CC0](https://polyhaven.com/license)）の色と法線の画像を WebP に圧縮して使用 |
| 看板の文字 | 「地図の店名を表示」がオンのときは、地図データから建物に対応づけた店名を表示します。書体、配色、外観や陳列は自動生成したもので、実店舗の営業状況や商品を示すものではありません。表示をオフにしても、保存する地図データやシーンには店名が残る場合があります。 |
| `docs/logo/` の題字(`tools/brand/make_logo.py` で作成。文字はすべて線で描いており、フォントは使っていない) | © 2026 Takafumi Nakanishi、MIT |
| `docs/media/` の画像・動画(町の眺めとして) | © 2026 Takafumi Nakanishi。このプログラムで作成、MIT。実在の場所の物は 4 章のデータから作っており、その出典表示が付く |
| それらの画像・動画に登場する**キャラクター「たかにゃん」** | © Takafumi Nakanishi、すべての権利を留保。**MIT License の対象外。** HakoniwaCity の紹介のために画像・動画をそのまま共有することはできる。キャラクターを切り抜く、描き直す、なぞる、モデルに起こす、ほかの作品や商品に使う、このキャラクターの学習に使うことはできない |

場所やシンボルの名前は、何を描いたかを示すためのものです。模型は公表された寸法から作った簡略なもので、その所有者・運営者とは関係がなく、公認を受けたものでもありません。

**含まれないもの**: 実在の地図から作ったデータ、キャラクターのモデル・テクスチャ・モーション、three.js 本体。

## 3. 第三者のソフトウェア

| 名前 | ライセンス | 使い方 |
|---|---|---|
| [three.js](https://github.com/mrdoob/three.js) r180(付属の `OrbitControls` `GLTFLoader` `GLTFExporter` を含む) | MIT、© 2010 onwards, three.js authors | 実行時に jsDelivr から読み込む。このリポジトリにも `dist/hakoniwa.html` にも**同梱していない** |
| MurmurHash3 の仕上げ手順(Austin Appleby) | パブリックドメイン | `src/style/stable-hash.mjs` で、シェーダーの再現できる乱数に使っている |
| GitHub Actions の `actions/checkout` `actions/setup-node` | MIT | `.github/` のテストだけで使う。プログラムの一部ではない |

| 看板の字のための 5 つの書体: Yuji Syuku、Dela Gothic One、M PLUS Rounded 1c、Kaisei Decol、Potta One | SIL Open Font License 1.1、© 各プロジェクトの作者(`THIRD_PARTY_FONTS.md` に一覧) | `src/fonts.js` と `dist/hakoniwa.html` に**同梱**。町が書く字だけに切りつめ、名前を変えてあります(HK Brush、HK Heavy、HK Round、HK Retro、HK Pop)。MIT ライセンスの対象ではありません |

ほかに依存しているものはありません。npm のパッケージは入れていません。

## 4. 実行時に使うデータとサービス

「箱庭をつくる」を押すと、利用者のブラウザが次のサービスへ直接アクセスします。出典は画面の右下、録画、GLB のメタデータ、シーン JSON の `credits` に入ります。

| データ | 提供元 | 条件の要点 |
|---|---|---|
| 建物・道路・水域など | [OpenStreetMap](https://www.openstreetmap.org/copyright) | ODbL。「© OpenStreetMap contributors」の表示が必要。データを改変・加工したものを配布する場合は、同じライセンスで配布する |
| ベクトルタイルの配信と形式 | [OpenFreeMap](https://openfreemap.org/tos/) ([source](https://github.com/hyperknot/openfreemap)) / OpenMapTiles | 無保証の無料サービス。自動的な大量取得は不可。表示は「OpenFreeMap © OpenMapTiles」 |
| 地名検索 | [Nominatim](https://operations.osmfoundation.org/policies/nominatim/)(OSMF の公開サーバー) | 利用ポリシーあり(1秒1回まで、一括検索や自動補完に使わない)。授業などで同時に使う場合は座標で指定する |
| 標高(日本国内) | [国土地理院 標高タイル](https://maps.gsi.go.jp/development/ichiran.html) | 出典の明示が必要。加工した場合はその旨も書く。表示は「GSI Japan elevation tiles, processed / 国土地理院 標高タイルを加工」 |
| 標高(国外) | [Open-Meteo](https://open-meteo.com/en/terms) / Copernicus DEM | 無料 API は非商用のみ、データは CC BY 4.0。初期設定では使用しない |

## 5. 実在の場所から作った箱庭を公開するとき

画面、録画、シーン JSON、GLB は利用者の成果物です。このプログラムの MIT License は**かからず**、4 のデータの条件がかかります。

- **画像・動画・スクリーンショット**: OpenStreetMap と(使った場合は)国土地理院・Open-Meteo の出典を、見える場所に表示する。
- **シーン JSON・素材 JSON・GLB**: 地図データを取り出せる形なので、OpenStreetMap の「派生データベース」に当たる可能性がある。その場合は ODbL で公開し、出典を付ける。判断の目安は [Produced Work ガイドライン](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Produced_Work_-_Guideline)。
- **国土地理院の標高を含む地形データ**: 利用形態によっては測量法にもとづく手続(複製・使用の承認申請)が必要になる。[測量成果の利用手続](https://www.gsi.go.jp/LAW/2930-index.html) で確認する。
- **Open-Meteo の標高を使ったもの**: 無料 API は非商用に限られる。
- そのため、このリポジトリのサンプルは架空の町にしてあり、実在の場所のデータは `examples-local/`(`.gitignore` 済み)に置く運用にしている。

## 6. キャラクター

キャラクターの GLB は利用者が自分のブラウザで開くもので、このリポジトリには含みません。モデル・テクスチャ・モーションは、それぞれの権利者の条件に従ってください。GLB のメタデータに動作のライセンス(`asset.extras.motion_license`)が書かれている場合は、その表示を録画に入れます。

## 7. 参考にしたもの

- April Zhu「[Pocket City](https://april-zhu.com/pocketcity)」。骨格は実データ、細部は創作という考え方を参考にした。コードや素材は取り込んでいない。
