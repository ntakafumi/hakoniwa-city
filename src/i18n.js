// 画面の文言（英語・日本語）。English is the default; Japanese is used when the browser is set to Japanese.
// 言語は ?lang=ja / ?lang=en、画面の切り替え、setLanguage() で変えられる。

export const MESSAGES = {
  en: {
    'panel.place': '1. Place', 'panel.placePlaceholder': 'e.g. Gion-Shijo, Kyoto', 'panel.search': 'Search', 'panel.lat': 'Latitude', 'panel.lon': 'Longitude', 'panel.size': 'Side (m)',
    'panel.globalDem': 'Outside Japan, use Open-Meteo elevation (non-commercial)', 'panel.generate': 'Build the town', 'panel.sample': 'Sample (fictional town)',
    'region.commercial': 'Exclude non-commercial APIs',
    'region.title': 'Japan • Optional layers',
    'region.city': 'PLATEAU height and floors (up to 360 MB)',
    'region.air': 'PLATEAU-Ortho roof colours',
    'region.points': 'Tokyo point cloud (local LAS)',
    'region.load': 'Fetch around centre',
    'region.file': 'Tokyo wards LAS',
    'region.busy': 'Loading optional data…',
    'region.empty': 'No additional matches. The base map remains available.',
    'region.report': 'Building heights {p} (LOD2 roofs {r}) / Roof colours {a} / LAS heights {l}',
    'region.removed': 'Open-Meteo elevation removed. Review imported data separately.',
    'region.keep':'Map unavailable. The previous town is still displayed.', 'region.block':'This scene includes Open-Meteo. Open raw map data instead or disable the filter for non-commercial use.', 'region.sample': 'Map unavailable. Showing the fictional sample.',
    'panel.look': '2. Look and walking', 'panel.preset': 'Preset', 'panel.time': 'Time', 'panel.weather': 'Weather', 'panel.season': 'Season', 'panel.policy': 'Walkable area', 'panel.finish': 'Finish', 'panel.reflect': 'Water and wet road reflections (heavier)', 'mapped.empty':'No building attributes with complete outlines in this file.', 'mapped.count':'OSM building attributes: {n}', 'panel.names': 'Display mapped shop names', 'panel.detail': 'Architecture HD', 'panel.lock': 'Lock high quality (2×, high GPU load)', 'panel.ev': 'GLB brightness (EV)', 'panel.update': 'Update buildings, shops, lots and transport', 'panel.light': 'Run lighter (for slower computers)',
    'avatar.create': 'Make a character with Image2Playable ↗',
    'avatar.guide': 'Use a front view or a four-view sheet in the new tab. Download the GLB, then return here.',
    'avatar.drop': 'or drop a GLB here',
    'avatar.invalid': 'Choose one .glb file.',
    'avatar.active': 'Playing as {name}',
    'panel.outline': 'Outlines (anime finish)', 'panel.backdrop': 'Distant hills beyond the town', 'panel.advanced': 'More settings', 'panel.clouds': 'Clouds', 'panel.fog': 'Haze', 'panel.trains': 'Trains', 'panel.streetTrees': 'Street trees', 'panel.viaduct': 'Viaduct height', 'panel.auto': 'auto', 'panel.play': '3. Play', 'panel.avatar': 'Character GLB', 'panel.height': 'Height', 'panel.turn': 'Turn 180°', 'panel.follow': 'Follow', 'panel.district': 'Above player', 'panel.orbit': 'Overview', 'panel.reset': 'Back to start', 'panel.photo': 'Photo (P)', 'panel.photoMode': 'Photo mode (H)', 'panel.fov': 'Field of view', 'panel.blur': 'Background blur', 'panel.record': 'Record', 'panel.stop': 'Stop',
    'panel.save': '4. Save and refine', 'panel.saveScene': 'Scene JSON', 'panel.saveRaw': 'Raw JSON', 'panel.saveGlb': 'GLB', 'panel.saveKit': 'AI kit (ZIP)', 'panel.openJson': 'Open JSON', 'panel.close': 'Close', 'panel.open': 'Settings', 'panel.language': 'Language',
    'finish.real': 'Realistic', 'finish.crisp': 'Crisp (clear and sharp)', 'finish.takabounce': 'TakaBounce style', 'finish.anime': 'Anime (outlines and flat colour)', 'finish.plain': 'None (light)',
    'preset.japan-city': 'Japanese town', 'preset.kyoto': 'Kyoto streets', 'preset.storybook': 'Storybook',
    'policy.roads': 'Roads only', 'policy.open': 'Roads, parks and riverbanks', 'policy.free': 'Anywhere on foot (not buildings or water)',
    'time.morning': 'Morning', 'time.day': 'Day', 'time.evening': 'Evening', 'time.night': 'Night',
    'weather.clear': 'Clear', 'weather.after': 'After rain', 'weather.cloudy': 'Cloudy', 'weather.rain': 'Rain', 'weather.snow': 'Snow',
    'season.spring': 'Spring', 'season.summer': 'Summer', 'season.autumn': 'Autumn', 'season.winter': 'Winter',
    'panel.motions': 'Assign character animations',
    'motion.idle': 'idle', 'motion.walk': 'walk', 'motion.run': 'run', 'motion.jump': 'jump',
    'status.loading': 'Loading…', 'status.start': 'Search for a place, or press “Sample (fictional town)”.', 'status.building': 'Building the town…',
    'status.play': 'Move with the arrow keys or WASD, hold Shift to run, Space to jump. Click the view first.',
    'status.osmArrived': 'OpenStreetMap answered: lanes or speed limits for {ways} roads are now in the export and in the saved map.',
    'panel.saveSim': 'Export for simulation', 'panel.goto': 'Go there', 'status.went': 'Moved to x {x}, z {z}.', 'status.gotoBad': 'Type a place as two numbers: x, z (for example -118, -186).', 'status.simSaved': 'Saved the town as data for a simulation (.sim.json and .sim.grid.bin).',
    'gpu.software': 'The browser is drawing without a graphics chip (software rendering). Turn on hardware acceleration in the browser settings.', 'gpu.integrated': 'This is the graphics built into the processor. If the computer also has a GeForce or Radeon chip, set the browser to “High performance” in Windows Settings → System → Display → Graphics.',
    'status.autoLight': 'This computer was drawing only {fps} frames a second, so “Run lighter” was switched on (untick it in the panel to go back).',
    'status.autoPlain': 'Still only {fps} frames a second, so the finishing effects were switched off too. A smaller area (300–400 m) will run better.',
    'status.needPlace': 'Type a place name.', 'status.searching': 'Searching for the place…', 'status.pick': 'Pick a result and press “Build the town”.',
    'status.noCandidates': 'No results. Add a city or country, or enter latitude and longitude.', 'status.needLatLon': 'Search for a place, or enter latitude and longitude.',
    'status.sample': 'Loading the sample…', 'status.avatarLoading': 'Loading the character…', 'status.avatarLoaded': 'Character loaded. Motions: {list}', 'status.avatarNone': 'none (no matching animations found)',
    'status.badJson': 'This JSON is neither a scene nor raw data for HakoniwaCity.', 'status.photoSaved': 'Photo saved.', 'status.photoMode': 'Photo mode: the panels are hidden. P takes a photo, H or Esc brings them back.', 'status.kitSaved': 'AI kit saved. Open START_HERE.md in it first.', 'status.glbExporting': 'Exporting GLB…', 'status.glbSaved': 'GLB saved. It does not include the character or collision data.',
    'status.recording': 'Recording. Stops automatically after 3 minutes.', 'status.recordSaved': 'Recording saved.', 'status.failed': 'Something went wrong. {message}', 'status.startFailed': 'Could not start. {message}',
    'status.noSpawn': 'No walkable place found. Set “Walkable area” to “Anywhere”, or choose another place.', 'status.modelFailed': 'Could not load model {url}. {message}',
    'status.noRecorder': 'Recording is not available here. Please use Chrome.', 'status.noHeight': 'Could not measure the model height.',
    'facts': '{size} m square | {buildings} buildings | {roads} km of roads | {bridges} bridges | {trees} trees | {polygons}k polygons | built in {seconds} s',
    'canvas.label': '3D town. Arrow keys or WASD to move, Shift to run, Space to jump',
    'fetch.tile': 'Fetching map tile {z}/{x}/{y}…', 'fetch.tileError': 'Could not fetch the map tile (HTTP {status}).', 'fetch.badLatLon': 'Latitude must be between −85 and 85, longitude between −180 and 180.', 'fetch.badSize': 'The side must be between 100 and 1000 m.',
    'fetch.osmTags': 'Asking OpenStreetMap for lanes, speed limits and signals…', 'fetch.osmTagsMissing': 'Lanes and speed limits were not available just now; rules fill them in.',
    'fetch.gsi': 'Fetching elevation tiles from GSI Japan…', 'fetch.gsiMissing': 'GSI elevation is not available for this area.', 'fetch.gsiError': 'Could not fetch GSI elevation ({message}).',
    'fetch.global': 'Fetching global elevation from Open-Meteo (about 90 m)…', 'fetch.globalError': 'Could not fetch global elevation ({message}).', 'fetch.jsonError': 'Could not load {path} (HTTP {status}).',
  },
  ja: {
    'panel.place': '1. 場所', 'panel.placePlaceholder': '例: 祇園四条, 日本', 'panel.search': '検索', 'panel.lat': '緯度', 'panel.lon': '経度', 'panel.size': '一辺 (m)',
    'panel.globalDem': '国外では Open-Meteo の標高を使う（非商用向け）', 'panel.generate': '箱庭をつくる', 'panel.sample': 'サンプル（架空の町）',
    'region.commercial': '非商用限定のAPIを除外',
    'region.title': '日本国内の追加データ',
    'region.city': 'PLATEAUの高さと階数（最大360MB）',
    'region.air': '航空写真から屋根色を推定',
    'region.points': '東京都区部の点群（ローカルLAS）',
    'region.load': '中心付近の追加データを取得',
    'region.file': '区部LASを開く',
    'region.busy': '追加データを取得中です。',
    'region.empty': '一致する追加データがありません。現在の地図を使います。',
    'region.report': 'PLATEAU {p}棟（LOD2屋根 {r}棟）／ 屋根色 {a}棟 ／ 点群 {l}棟',
    'region.removed': 'Open-Meteoの標高を除外しました。持ち込みデータの条件は別途ご確認ください。',
    'region.keep':'基本地図を取得できないので、前の町を表示しています。','region.block':'このシーンにはOpen-Meteoが含まれます。元地図JSONを開くか、非商用の場合だけ除外設定を解除してください。','region.sample': '基本地図を取得できないため、架空のサンプルを表示しています。',
    'panel.look': '2. 見た目と歩き方', 'panel.preset': 'プリセット', 'panel.time': '時刻', 'panel.weather': '天気', 'panel.season': '季節', 'panel.policy': '歩ける場所', 'panel.finish': '画面の仕上げ', 'panel.reflect': '水面と濡れた路面への映り込み（高負荷）', 'mapped.empty':'輪郭と属性がそろった建物がありません。', 'mapped.count':'OSM建物属性を{n}棟に反映', 'panel.names': '地図の店名を表示', 'panel.detail': '建築の高精細化', 'panel.lock': '高画質固定（縦横2倍・高負荷）', 'panel.ev': 'GLBの明るさ（EV）', 'panel.update': '追加の建物・店舗・敷地・交通情報を反映', 'panel.light': '軽く動かす(遅いパソコン向け)',
    'avatar.create': 'Image2Playable でキャラを作る ↗',
    'avatar.guide': '別タブで正面の全身イラスト1枚か四面図を使って作成し、GLBを保存してここに戻ります。',
    'avatar.drop': 'またはここにGLBをドロップ',
    'avatar.invalid': 'GLBファイルを1つ選んでください。',
    'avatar.active': '使用中　{name}',
    'panel.outline': '輪郭線の濃さ（アニメふう）', 'panel.backdrop': '遠景（町の外の山並み）', 'panel.advanced': '詳しい設定', 'panel.clouds': '雲の量', 'panel.fog': '霧の濃さ', 'panel.trains': '電車の本数', 'panel.streetTrees': '街路樹の量', 'panel.viaduct': '高架の高さ', 'panel.auto': '自動', 'panel.play': '3. 遊ぶ', 'panel.avatar': 'キャラクター GLB', 'panel.height': '身長', 'panel.turn': '180°回す', 'panel.follow': '追従', 'panel.district': '現在地の上空', 'panel.orbit': '俯瞰', 'panel.reset': '開始位置へ', 'panel.photo': '写真を撮る (P)', 'panel.photoMode': '写真モード (H)', 'panel.fov': '画角', 'panel.blur': '背景のぼかし', 'panel.record': '録画', 'panel.stop': '停止',
    'panel.save': '4. 保存と磨き込み', 'panel.saveScene': 'シーン JSON', 'panel.saveRaw': '素材 JSON', 'panel.saveGlb': 'GLB', 'panel.saveKit': 'AI に渡す一式 (ZIP)', 'panel.openJson': 'JSON を開く', 'panel.close': '閉じる', 'panel.open': '設定を開く', 'panel.language': '言語',
    'finish.real': 'リアル', 'finish.crisp': 'くっきり（晴れた日のように）', 'finish.takabounce': 'TakaBounceふう', 'finish.anime': 'アニメふう（輪郭線と色の段）', 'finish.plain': 'なし（軽い）',
    'preset.japan-city': '日本の市街地', 'preset.kyoto': '京都の町並み', 'preset.storybook': '絵本ふう',
    'policy.roads': '道だけ', 'policy.open': '道と公園・河川敷', 'policy.free': '歩けるところ全部（建物と水以外）',
    'time.morning': '朝', 'time.day': '昼', 'time.evening': '夕方', 'time.night': '夜',
    'weather.clear': '晴れ', 'weather.after': '雨上がり', 'weather.cloudy': 'くもり', 'weather.rain': '雨', 'weather.snow': '雪',
    'season.spring': '春', 'season.summer': '夏', 'season.autumn': '秋', 'season.winter': '冬',
    'panel.motions': 'キャラクターの動作を割り当てる',
    'motion.idle': '待機', 'motion.walk': '歩き', 'motion.run': '走り', 'motion.jump': 'ジャンプ',
    'status.loading': '読み込み中…', 'status.start': '地名を検索するか「サンプル（架空の町）」を押してください。', 'status.building': '箱庭を組み立てています…',
    'status.play': '矢印キーか WASD で移動、Shift で走る、Space でジャンプ。画面をクリックしてから操作します。',
    'status.osmArrived': 'OpenStreetMap から返事が届きました。{ways} 本の道の車線数・制限速度が、計算用の書き出しと保存する地図に入ります。',
    'panel.saveSim': '計算用の書き出し', 'panel.goto': 'ここへ移動', 'status.went': 'x {x}, z {z} へ移動しました。', 'status.gotoBad': '場所は数字2つで入れてください: x, z（例 -118, -186）。', 'status.simSaved': '計算用のデータを書き出しました（.sim.json と .sim.grid.bin）。',
    'gpu.software': 'ブラウザがグラフィックス機能なし（ソフトウェア描画）で動いています。ブラウザの設定で「ハードウェア アクセラレーション」をオンにしてください。', 'gpu.integrated': 'CPU内蔵のグラフィックスで動いています。GeForce や Radeon も載っているパソコンなら、Windows の「設定 → システム → ディスプレイ → グラフィック」でブラウザを「高パフォーマンス」にすると速くなります。',
    'status.autoLight': 'このパソコンでは毎秒 {fps} コマしか描けていなかったので、「軽く動かす」を自動でオンにしました（パネルのチェックを外すと元に戻ります）。',
    'status.autoPlain': 'まだ毎秒 {fps} コマなので、仕上げの効果もオフにしました。範囲を 300〜400 m に狭めるとさらに軽くなります。',
    'status.needPlace': '地名を入力してください。', 'status.searching': '地名を検索しています…', 'status.pick': '候補を選んで「箱庭をつくる」を押してください。',
    'status.noCandidates': '候補が見つかりません。国名を足すか、緯度・経度で指定してください。', 'status.needLatLon': '地名を検索するか、緯度と経度を入力してください。',
    'status.sample': 'サンプルを読み込んでいます…', 'status.avatarLoading': 'キャラクターを読み込んでいます…', 'status.avatarLoaded': 'キャラクターを読み込みました。動作: {list}', 'status.avatarNone': 'なし（アニメーションが見つかりません）',
    'status.badJson': 'この JSON は箱庭のシーン仕様でも素材データでもありません。', 'status.photoSaved': '写真を保存しました。', 'status.photoMode': '写真モード: 操作パネルを隠しました。P で撮影、H か Esc で戻ります。', 'status.kitSaved': 'AI に渡す一式を保存しました。中の START_HERE.md から読んでください。', 'status.glbExporting': 'GLB を書き出しています…', 'status.glbSaved': 'GLB を保存しました。キャラクターと当たり判定は含まれません。',
    'status.recording': '録画中。最長3分で自動停止します。', 'status.recordSaved': '録画を保存しました。', 'status.failed': 'うまくいきませんでした。{message}', 'status.startFailed': '開始できませんでした。{message}',
    'status.noSpawn': '歩ける場所が見つかりません。歩ける場所を「どこでも」にするか、場所を変えてください。', 'status.modelFailed': 'モデル {url} を読み込めませんでした。{message}',
    'status.noRecorder': 'この環境では録画できません。Chrome で開いてください。', 'status.noHeight': 'モデルの高さを取得できません。',
    'facts': '{size} m四方 ｜ 建物 {buildings} ｜ 道 {roads} km ｜ 橋 {bridges} ｜ 木 {trees} ｜ {polygons}千ポリゴン ｜ 生成 {seconds} 秒',
    'canvas.label': '3D箱庭。矢印キーかWASDで移動、Shiftで走る、Spaceでジャンプ',
    'fetch.tile': '地図タイル {z}/{x}/{y} を取得しています…', 'fetch.tileError': '地図タイルを取得できませんでした（HTTP {status}）。', 'fetch.badLatLon': '緯度は −85〜85、経度は −180〜180 で指定してください。', 'fetch.badSize': '範囲は一辺100〜1000 mで指定してください。',
    'fetch.osmTags': 'OpenStreetMap に車線・制限速度・信号を問い合わせています…', 'fetch.osmTagsMissing': '建物・店舗・道路の追加情報を取得できませんでした。基本地図から生成します。',
    'fetch.gsi': '国土地理院の標高タイルを取得しています…', 'fetch.gsiMissing': '区画内で国土地理院の標高を取得できませんでした。', 'fetch.gsiError': '国土地理院の標高を取得できませんでした（{message}）。',
    'fetch.global': 'Open-Meteo の全球標高（約90 m）を取得しています…', 'fetch.globalError': '全球標高を取得できませんでした（{message}）。', 'fetch.jsonError': '{path} を読み込めませんでした（HTTP {status}）。',
  },
};

function detect() {
  try {
    const query = new URLSearchParams(globalThis.location?.search || '').get('lang');
    if (query && MESSAGES[query]) return query;
    const saved = globalThis.localStorage?.getItem('hakoniwa-lang');
    if (saved && MESSAGES[saved]) return saved;
  } catch { /* 保存領域が使えない環境（埋め込みなど）では無視する */ }
  return (globalThis.navigator?.language || 'en').toLowerCase().startsWith('ja') ? 'ja' : 'en';
}
let language = detect();

export const LANGUAGES = { en: 'English', ja: '日本語' };
export const getLanguage = () => language;
export function setLanguage(next) {
  if (!MESSAGES[next]) return;
  language = next;
  try { globalThis.localStorage?.setItem('hakoniwa-lang', next); } catch { /* 同上 */ }
}
// t('status.avatarLoaded', { list: 'idle, walk' })。訳がなければ英語、それもなければキーを返す。
export function t(key, values = {}) {
  const text = MESSAGES[language][key] ?? MESSAGES.en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');
}
