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
| 「リアル」の路面、外壁、草地（`src/style/scans.js`、`dist/` に収録） | Poly Haven の [Asphalt 02](https://polyhaven.com/a/asphalt_02) / [Rough Plaster 03](https://polyhaven.com/a/rough_plaster_03)（[CC0](https://polyhaven.com/license)）の色と法線の画像を WebP に圧縮して使用。草地には同じく [CC0](https://polyhaven.com/license) の [Leafy Grass](https://polyhaven.com/a/leafy_grass) の色画像を 768 px に縮小し、WebP に圧縮して使用。 |
| 看板の文字 | 「地図の店名を表示」がオンのときは、地図データから建物に対応づけた店名を表示します。書体、配色、外観や陳列は自動生成したもので、実店舗の営業状況や商品を示すものではありません。表示をオフにしても、保存する地図データやシーンには店名が残る場合があります。 |
| `docs/logo/` の題字(`tools/brand/make_logo.py` で作成。文字はすべて線で描いており、フォントは使っていない) | © 2026 Takafumi Nakanishi、MIT |
| `docs/media/` の画像・動画(町の眺めとして) | © 2026 Takafumi Nakanishi。このプログラムで作成、MIT。実在の場所の物は 4 章のデータから作っており、その出典表示が付く |
| Takanyan | たかにゃん © Takafumi Nakanishi はプレイ・テスト・研究に利用できます。素材や、たかにゃんを含むZIP・単体HTMLの再配布は禁止です。共有には[公式ページ](https://takafumina.itch.io/hakoniwacity)のURLをお使いください。公式の紹介画像・動画はそのまま、ご自身のプレイ画像・動画も出典付きで共有できます。詳しくは[たかにゃん利用条件](TAKANYAN-LICENSE.md)をご覧ください。 |

場所やシンボルの名前は、何を描いたかを示すためのものです。模型は公表された寸法から作った簡略なもので、その所有者・運営者とは関係がなく、公認を受けたものでもありません。

**共通プレイ配布物**: 収録地図・タイトル画像は MAP-SOURCES.txt、three.js と fflate は各 MIT、たかにゃんは [個別利用条件](TAKANYAN-LICENSE.md) の対象です。ソフトウェアの MIT License はそれらの個別条件を上書きしません。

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
| 3D都市モデルの建物と植生 | [国土交通省 Project PLATEAU](https://www.mlit.go.jp/plateau/faq/) | 加工元の自治体と年度、加工した旨、[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)を表示。専用モデルの一部には台東区と京都市の2025年度のデータを加工した寸法と位置を含む。 |
| 都道の街路樹の位置・樹種・樹高・枝張・幹周 | [東京都建設局](https://spec.api.metro.tokyo.lg.jp/spec/t000014d2000000029-d9778d0a279f60640ad6ce0f800855b4-0) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。23区の令和2～5年度調査。表示範囲を切り出し、ローカル座標へ変換し、既存測定値と照合した加工データ。樹木モデルは手続き生成による近似。未調査範囲は樹木なしを意味しない。 |
| 航空写真から推定した屋根色と植生 | [PLATEAU-Ortho](https://docs.plateauview.mlit.go.jp/datasets/ortho/) | 利用したデータの出典と加工内容、ライセンスを表示。航空写真そのものは同梱しない。 |
| 標高(国外) | [Open-Meteo](https://open-meteo.com/en/terms) / Copernicus DEM | 無料 API は非商用のみ、データは CC BY 4.0。初期設定では使用しない |

## 5. 実在の場所から作った箱庭を公開するとき

画面、録画、シーン JSON、GLB は利用者の成果物です。このプログラムの MIT License は**かからず**、4 のデータの条件がかかります。

- **画像・動画・スクリーンショット**: OpenStreetMap と、使用したPLATEAU、航空写真、国土地理院、Open-Meteo の出典を、見える場所に表示する。
- **シーン JSON・素材 JSON・GLB**: 地図データを取り出せる形なので、OpenStreetMap の「派生データベース」に当たる可能性がある。その場合は ODbL で公開し、出典を付ける。判断の目安は [Produced Work ガイドライン](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Produced_Work_-_Guideline)。
- **国土地理院の標高を含む地形データ**: 利用形態によっては測量法にもとづく手続(複製・使用の承認申請)が必要になる。[測量成果の利用手続](https://www.gsi.go.jp/LAW/2930-index.html) で確認する。
- **Open-Meteo の標高を使ったもの**: 無料 API は非商用に限られる。
- そのため、このリポジトリのサンプルは架空の町にしてあり、実在の場所のデータは `examples-local/`(`.gitignore` 済み)に置く運用にしている。

## 6. キャラクター

キャラクターの GLB は利用者が自分のブラウザで開くもので、このリポジトリには含みません。モデル・テクスチャ・モーションは、それぞれの権利者の条件に従ってください。GLB のメタデータに動作のライセンス(`asset.extras.motion_license`)が書かれている場合は、その表示を録画に入れます。

## 7. 参考にしたもの

- April Zhu「[Pocket City](https://april-zhu.com/pocketcity)」。骨格は実データ、細部は創作という考え方を参考にした。コードや素材は取り込んでいない。


### 0.4.0 共通配布物
GitHub Releases と itch.io は同じZIPを使用します。たかにゃん固有のキャラクター素材は [個別利用条件](TAKANYAN-LICENSE.md) の対象。GLBの独立したモーション参照は Taka tuned game-motion reference by Takafumi Nakanishi, adapted for the Takanyan rig, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) を保持します。地図は配布物内 MAP-SOURCES.txt に出典を記載し、three.js と fflate のライセンスを同梱します。

### 2026-12-26 開発用材質・データの出典
- 樹皮: [Matsynth](https://github.com/xirtus/Matsynth)（MPL-2.0、43de6b6ff9ce85756360b4a750c2d28e41ec39f0）を開発時に使用。[Chinese Hackberry Bark](https://polyhaven.com/a/chinese_hackberry_bark)（Poly Haven、[CC0](https://polyhaven.com/license)）に適合したプリセットからの加工済みスカラー値のみ。本体・シェーダー・元写真は同梱しない。
- 台東区樹冠・舗装ヒント: [Project PLATEAU 台東区2025年度 UC25-16-01](https://www.geospatial.jp/ckan/dataset/plateau-13106-taito-ku-2025)（作成：フォーラムエイト）を加工。樹冠中心や材質分類はモデルからの推定で、現地測量ではない。元のテクスチャ画像は収録しない。[PLATEAU利用条件](https://www.mlit.go.jp/plateau/faq/)を参照し、公開前には個別データの例外条件を確認する。
