# Changelog / 変更の記録

## 0.4.0

Walk through a town with Takanyan, a built-in figure or your own GLB.
The same playable ZIP targets GitHub Releases and itch.io.
Inspect building heights and their sources, filter estimates, and overlay CSV or GeoJSON.
The real finish adds wet pavement reflections, shop lighting, more detailed trees and improved station approaches in Shibuya and Chofu.

好きなGLBやたかにゃんで街を歩き、建物の高さと出典を調べられるようになりました。
推定した高さを除いて検索したり、CSVやGeoJSONを街に重ねたりできます。
雨上がりの路面と店内の光、樹木、渋谷の交差点、調布のバス乗り場を改良しました。

## 0.3.0 (2026-12-14)

Where several boarding points form a station plaza, the real finish uses mapped paths and bus lanes to place tactile paving, planted seating and waiting shelters.
A stationary bus requires a mapped bus-only lane with a known direction and sufficient clearance.
The placements are estimates. Urban facades use the building material, age and bay spacing when available.
The real finish adds street-level facade wear and foliage shading.
Shop windows, service doors and pavement lighting vary by building and business.
Nearby roads can extend beyond the original square using existing tiles.
GLB animation clips can be assigned manually.
For dense opaque skinned characters, the shadow pass can use a reduced triangle set.
The visible mesh retains its original triangles.
Rebuilding a town now releases the previous shadow map, close-up pavement textures, shoreline mask and instance buffers.

「リアル」では、複数のバス乗り場が集まる駅前で、歩道や車線の位置から誘導ブロック、植栽、腰掛け、待合屋根の配置を推定します。
停車中のバスは、地図で進行方向を確認できるバス専用車線のうち、十分な空間がある場所に限って配置します。
誘導ブロックやバスの位置はゲーム用の推定で、現地の経路や運行状況を示すものではありません。
ビルの外壁は窓の間隔に合わせて柱や庇の形を変え、外壁材や建築年代が分かる場合はその情報を使います。
地面に近い外壁の汚れや葉の陰影を調整しました。
道路との位置関係をもとに窓を配置し、建物や店の種類に応じて勝手口の設備や店先の照明を変えます。
取得済みの地図を使って、一部の道路では元の範囲を越えて歩けます。
GLB の動作を自動で判別できないときは、手動で割り当てられます。
頂点数が多い一部のキャラクターでは、影を描くときだけ三角形の数を減らします。
画面に表示するキャラクターには、元の三角形をすべて使います。
街を再生成するときに、影、足元の舗装、水際の描画と繰り返し配置した物体に使ったメモリを解放します。

PLATEAU CityGML can supply roof polygons, storeys and heights across adjacent meshes.
PLATEAU-Ortho supplies roof colour and ground cover estimates.
Local Tokyo LAS files supplement missing heights.
High quality mode reflects the facing street in nearby glazing.

PLATEAUの複数区画から高さと階数、LOD2の屋根を取り込みます。
航空写真から屋根の色と地表の状態を推定し、東京都区部のLAS点群で高さを補えます。
高画質固定では、近くの窓に向かいの街並みが映ります。

Small buildings near stations use mapped businesses, nearby shops, station entrances and land use to infer a suitable frontage.
Where map data is incomplete, the result may differ from the actual tenant.

Architecture HD adds recessed entrances and slatted balconies to selected two-storey homes.
In the Real finish, wheel tracks, wet asphalt and puddles reflect different amounts of light.
On mapped beaches, surf follows the sand and water boundaries.
In light mode, the wet-road shader uses the sky and local lighting in place of a second view of the street.
Turn reflections off to reduce rendering cost.
After loading a character, adjust GLB brightness independently of the town lighting.

Landmark builders add structural details and optional surface finishes.

駅前の小さな建物は、店の位置や業種、近くの駅出入口、沿道の店の並び、土地利用から用途を判定します。
地図に店舗情報がない場合の推定結果は、実際のテナントと異なることがあります。

「建築の高精細化」をオンにすると、一部の二階建て住宅に奥行きのある玄関や木格子のバルコニーが現れます。
「リアル」では、轍や水たまりと乾きかけた舗装で、空や街灯の映り方が変わります。
地図に海と砂浜がある場所では、岸に近づく波の白い泡を描きます。
軽量化すると、路面に映る街並みの代わりに、空と周囲の明かりから反射を近似します。
動作が重い場合は映り込みをオフにしてください。
キャラクターを読み込むと、街の照明を変えずにGLBの明るさを調整できます。
専用建造物の立体部材を増やし、定義ファイルから表面の仕上げを選べるようにしました。

## 0.2.0 — 2026-12-08

The town at eye level. The program that turns a map into ground you can walk on is the same; what stands on that ground was rebuilt so that a street looks like a street from where a resident stands.

**Buildings**
- Shop fronts are open: behind the glass or the open shutter there is a room with shelves, counters, goods, tables and lights — a greengrocer, a florist, a bookshop, a café, an izakaya, a bakery, a barber and twelve other trades. Timber shops have a sliding door left ajar; office blocks have a lobby with lifts, a reception desk and a directory.
- Houses and flats: recessed front doors, bay windows with real glass and curtains, balconies with washing, outside stairs with treads and rails, letterboxes, downpipes, air conditioners, awnings.
- Flat roofs are no longer a lid: stair heads, water tanks, aerials, parapets with spouts, washing lines.
- Walls weather: rain streaks under sills and copings, grime at the foot of a wall.
- Signs are lettered in five typefaces carried inside the program (SIL Open Font License; see `THIRD_PARTY_FONTS.md`), so they look the same on every computer.

**Streets and green**
- Pots in several shapes, troughs and small trees at doors; conifers with drooping boughs; shopping-street lamps that light the pavement; postboxes, recycling corners, transmission towers and pylons.

**Sky**
- Summer and after-rain thunderheads were redrawn. A clear day is clear: the cloud cover of "clear" weather was lowered.

**For programs**
- `face(dx, dz)`, building attributes and road ends in the simulation export (added in the unreleased 0.1.1) are included. The export keeps the same 25 keys.

**Weight**
- The sample town is about 1.5 times as many polygons as in 0.1.0 (5.2 → 7.8 million as counted on the page). On a slower computer choose a smaller square or the plain finish.

**Checked before release**
- 51 saved real places and 25 combinations of preset, finish, season, weather and hour build without errors; walking, running, jumping, collisions with buildings, loading a GLB character and the simulation export behave as in 0.1.0.

## 0.1.0 — 2026-11-24

First public version.

---

## 0.2.0(2026-12-08)

目の高さから見た町。地図を歩ける地面にする仕組みは同じで、その上に建つものを、住んでいる人の位置から見て町に見えるように作り直しました。

- **建物**: 店の正面が開き、ガラスや開いたシャッターの奥に、棚・カウンター・品物・机・灯りのある部屋があります(八百屋、花屋、本屋、喫茶、居酒屋、パン屋、理髪店など 19 の業種)。木造の店は引き戸が少し開き、オフィスビルにはエレベーター・受付・案内板のあるロビーがあります。住宅には奥まった玄関、ガラスとカーテンのある出窓、洗濯物の干してあるベランダ、段と手すりのある外階段、郵便受け、雨どい。陸屋根には塔屋・高置水槽・アンテナ・物干し。壁には雨だれと足元の汚れ。
- **看板の字**: 5 つの書体をプログラムの中に持つようにしました(SIL Open Font License。`THIRD_PARTY_FONTS.md`)。どのパソコンでも同じに見えます。
- **通りと緑**: いろいろな形の鉢・プランター・鉢植えの木、枝の垂れた針葉樹、歩道を照らす商店街の街灯、ポスト、資源ごみ置き場、鉄塔。
- **空**: 夏と雨上がりの入道雲を描き直しました。「晴れ」の雲の量を減らし、晴れが晴れに見えるようにしました。
- **プログラム向け**: 未公開だった 0.1.1 の `face(dx, dz)`、建物の属性、道の端を含みます。シミュレーション用の書き出しのキーは 25 個のままです。
- **重さ**: サンプルの町のポリゴン数は 0.1.0 の約 1.5 倍です(画面の表示で 520 万 → 780 万)。遅いパソコンでは範囲を小さくするか、仕上げを「なし」にしてください。
- **公開前に確かめたこと**: 保存してある実在の 51 か所と、プリセット・仕上げ・季節・天気・時刻の 25 通りがエラーなく作れること。歩く・走る・跳ぶ・建物との当たり・GLB のキャラクター読み込み・書き出しが 0.1.0 と同じに動くこと。

## 0.1.0(2026-11-24)

最初の公開版。
