// Landmarks of Japan. Plain data: where each stands, which kind it is, and the numbers everybody can look up (overall height, the heights of the decks).
// To add one: copy an entry, change the numbers. To add another country: make a file like this one and register it (see landmarks.js).
// lat/lon need only be within a few tens of metres: the landmark is placed on the map building found there.
export const JAPAN = [
  { id: 'tokyo-tower', name: '東京タワー', lat: 35.65858, lon: 139.74543, kind: 'lattice-tower', replace: { radius: 45 },
    forecourt: { hall: 'FOOT TOWN', directory: ['RF   OPEN-AIR STAIR', '3F   TOWER GALLERY', '2F   FOOD COURT', '1F   TICKETS'] },
    night: ['#ff8a2a', '#ffb25e'], nightPower: 1.35,   // after dark the whole tower is floodlit orange (the "Landmark Light")
    fromMap: true,                          // its width at each height comes from the map (a nest of squares)
    taper: [[250, 12]],                     // above the top of the mapped parts it goes on narrowing to the top deck
    decks: [[145, 155, 36], [246, 252, 17]], // the main deck and the top deck: [from, to, width]
    mast: [252, 333, 7, 1.2],               // the antenna: from, to, width at its foot, width at its tip (333 m in all)
    colours: ['#e2531f', '#f1efe9'] },      // aviation orange and white
  { id: 'tokyo-skytree', name: '東京スカイツリー', lat: 35.71006, lon: 139.81070, kind: 'round-tower', replace: { radius: 45, above: 200 },
    night: '#6fc4ff', nightCore: '#cfeeff', nightPower: 1.25,   // after dark: the pale blue lighting ("Iki"), the core glowing through the lattice
    profile: [[0, 34], [60, 27], [150, 20], [300, 15], [350, 13.5], [450, 10], [495, 7]],   // [height, radius]: wide at the foot, a slim tube above
    decks: [[340, 360, 21], [445, 455, 14]], // Tembo Deck (350 m) and Tembo Galleria (450 m)
    core: 4, mast: [495, 634, 3.2, 1.4],    // the gain tower (antenna) to 634 m
    colour: '#dfe6ee', strands: 18 },       // "Skytree white", a white with a breath of blue
  { id: 'kyoto-tower', name: '京都タワー', lat: 34.98753, lon: 135.75930, kind: 'candle-tower', replace: { radius: 30 },
    shaft: [[31, 5.2], [60, 3.6], [96, 3.1]], // a white tube from the roof of the building below, slimmer towards the deck
    deck: [96, 107, 10.5],                  // the saucer: observation room at 100 m
    spire: [107, 131, 2.4, 0.5],            // to 131 m
    colours: ['#f3f1ec', '#d8472b'] },
  { id: 'tsutenkaku', name: '通天閣', lat: 34.65250, lon: 135.50630, kind: 'lattice-tower', replace: { radius: 22, above: 60 },
    nodes: [[0, 24], [22, 16], [55, 11], [80, 9]], // four legs straddling the street, drawn in to a slim shaft
    decks: [[80, 93, 15, true]],            // the round two-storey observation room (84–91 m)
    mast: [93, 108, 3, 0.8], core: [2.6, '#cfd3d6'],
    colours: ['#d6dadd', '#c3c8cc'] },      // bare steel, painted silver-grey
  { id: 'sapporo-tv-tower', name: 'さっぽろテレビ塔', lat: 43.0611, lon: 141.3564, kind: 'lattice-tower', replace: { radius: 14, above: 60 },
    nodes: [[0, 30], [25, 20], [60, 12.5], [90, 9], [110, 6]], decks: [[86, 96, 14]], mast: [110, 147, 4, 0.8],   // 147 m; the observation room at 90 m
    colours: ['#c8372d', '#c2342b'] },      // red all the way up
  { id: 'nagoya-tv-tower', name: '名古屋テレビ塔(中部電力 MIRAI TOWER)', lat: 35.1722, lon: 136.9083, kind: 'lattice-tower', replace: { radius: 22, above: 80 },
    nodes: [[0, 36], [30, 23], [60, 15], [90, 11], [135, 6]], decks: [[88, 102, 21]], mast: [135, 180, 4, 0.8],   // 180 m; Sky Deck at 90 m, Sky Balcony at 100 m
    colours: ['#cfd4d8', '#c2c8cd'] },      // silver
  { id: 'fukuoka-tower', name: '福岡タワー', lat: 33.5933, lon: 130.3515, kind: 'prism-tower', replace: { radius: 14, above: 100 },
    sides: 3, radius: 14, body: [0, 152], taper: 0.82,                 // a three-sided shaft clad in mirror glass
    deck: [116, 124],                                                  // the observation floors (123 m)
    mast: [152, 234, 5, 1], colour: '#8fb4d2', frame: '#e8eef3' },     // 234 m in all
  { id: 'yokohama-marine-tower', name: '横浜マリンタワー', lat: 35.4439, lon: 139.6509, kind: 'round-tower', replace: { radius: 10, above: 60 },
    profile: [[0, 7.2], [40, 5], [80, 4.2]], decks: [[80, 92, 7.6]], mast: [92, 106, 1.6, 0.5], core: 2, colour: '#d5d8da', strands: 10 },   // a ten-sided lattice lighthouse, 106 m
  { id: 'kobe-port-tower', name: '神戸ポートタワー', lat: 34.6826, lon: 135.1867, kind: 'round-tower', replace: { radius: 16, above: 60 },
    profile: [[0, 13], [25, 8.2], [50, 5.8], [65, 6.2], [78, 8]],      // waisted like a hand drum (tsuzumi)
    decks: [[76, 94, 10.5]], mast: [94, 108, 2.6, 0.7], core: 4.2, colour: '#c8372d', strands: 16 },   // red steel tube round a white core, 108 m
  // --- castles. Storeys are [width, depth, wall height] in metres, from the bottom; `base` is the height of the stone base. ---
  { id: 'himeji-castle', name: '姫路城 大天守', lat: 34.83945, lon: 134.69400, kind: 'castle-keep', replace: { radius: 30, all: true }, precinct: 150,
    base: 14.85, height: 31.5,              // a 14.85 m stone base and 31.5 m of keep: five roofs outside, six floors inside
    tiers: [[26, 20, 5.4], [24.4, 18.4, 4.6], [20.4, 14.8, 4.8], [16.4, 11.4, 4.8], [13.4, 9.4, 4.4]],
    gables: [[1, 'long', 'kara', 6.4, [0]], [1, 'short', 'irimoya', 11.5, [0]],      // second roof: a cusped gable to the south and north, great gables east and west
      [2, 'long', 'chidori', 5.2, [-3.9, 3.9]], [2, 'short', 'chidori', 7.2, [0]],   // third roof: twin gables on the long sides, one large on the short
      [3, 'long', 'chidori', 4.8, [0]], [3, 'short', 'kara', 4.4, [0]]],             // fourth roof
    walls: 'white', wallColour: '#f6f4ee', roofColour: '#96958f', roofJoints: true, stoneColour: '#a39c8c', shachi: '#7b8085',
    // The three small keeps and the four connecting turrets that make the famous outline. Where they stand is read off the map's outline of
    // the compound; their sizes and heights are ESTIMATES, except where a line says 'published'.
    // Published: the small keeps have three roofs and the connecting turrets two; 乾 and 西 have bell-shaped windows.
    annexes: [
      { name: '西小天守', at: [-28, 5], long: 'ns', base: 11, spread: 0.3, height: 13, katomado: true, tiers: [[10.5, 9, 4], [8.4, 7, 3.4], [6.4, 5.2, 3.4]], gables: [[0, 'long', 'kara', 3.2, [0]], [1, 'short', 'chidori', 3, [0]]] },
      { name: '乾小天守', at: [-30, 24], long: 'ns', base: 11, spread: 0.3, height: 14.5, katomado: true, tiers: [[10.5, 10, 4.2], [8.6, 8, 3.6], [6.6, 6, 3.6]], gables: [[0, 'short', 'chidori', 3.4, [0]], [1, 'long', 'kara', 3, [0]]] },
      { name: '東小天守', at: [8, 17.5], long: 'ew', base: 11.5, spread: 0.3, height: 10.5, tiers: [[8, 7, 3.4], [6.4, 5.4, 3], [5, 4, 3]], gables: [] },
      { name: 'ロの渡櫓', at: [-11, 25], long: 'ew', base: 11, spread: 0.3, height: 8.6, tiers: [[28.8, 5.9, 3.3], [28.2, 5.3, 2.7]], gables: [], shachi: false },   // published: about 28.8 m east-west by 5.9 m, two roofs
      { name: 'ハの渡櫓', at: [-28.5, 14.5], long: 'ns', base: 11, spread: 0.3, height: 8.6, tiers: [[9, 5.9, 3.3], [8.4, 5.3, 2.7]], gables: [], shachi: false },
      { name: 'ニの渡櫓', at: [-18.5, 5.5], long: 'ew', base: 11, spread: 0.3, height: 8.6, tiers: [[9, 6.4, 3.3], [8.4, 5.8, 2.7]], gables: [], shachi: false },
      { name: 'イの渡櫓', at: [-3, 18], long: 'ew', base: 11.5, spread: 0.3, height: 8.2, tiers: [[14, 5.9, 3.2], [13.4, 5.3, 2.6]], gables: [], shachi: false }] },   // the White Heron: all plaster, even the joints of the tiles
  { id: 'osaka-castle', name: '大阪城 天守閣', lat: 34.68734, lon: 135.52594, kind: 'castle-keep', replace: { radius: 14, all: true },
    base: 13.4, height: 41.5,               // the 1931 keep: five roofs, 54.8 m from the ground to the ridge
    tiers: [[30, 26, 6.4], [27, 23, 6], [22, 18, 6], [17.5, 14, 6], [14, 11.5, 6.4]],
    gables: [[0, 'long', 'chidori', 6.5, [-7, 7]], [0, 'short', 'irimoya', 12, [0]],
      [1, 'long', 'irimoya', 12, [0]], [1, 'short', 'chidori', 6, [0]],
      [2, 'long', 'kara', 5.5, [0]], [2, 'short', 'chidori', 6.5, [0]], [3, 'long', 'chidori', 5, [0]]],
    walls: 'white', topWalls: 'black-gold',  // white plaster below; the top storey is black lacquer with gilt, and has a balcony all round
    balcony: true, roofColour: '#5f9080', roofCopper: true, stoneColour: '#9a9488', shachi: '#d9b23c', trimColour: '#d9b23c' },
  { id: 'nagoya-castle', name: '名古屋城 天守', lat: 35.18560, lon: 136.89920, kind: 'castle-keep', replace: { radius: 16, all: true }, precinct: 90,
    base: 19.5, height: 36.1,               // the tallest stone base of any keep; 55.6 m to the ridge
    tiers: [[37, 33, 6.2], [32, 28, 5.8], [26, 22, 5.8], [20, 16, 5.6], [15, 12, 5.6]],
    gables: [[0, 'long', 'chidori', 7, [-8, 8]], [0, 'short', 'chidori', 7, [-6.5, 6.5]],
      [1, 'long', 'irimoya', 13, [0]], [1, 'short', 'kara', 6, [0]],
      [2, 'long', 'kara', 6, [0]], [2, 'short', 'chidori', 8, [0]], [3, 'long', 'chidori', 5.5, [0]], [3, 'short', 'kara', 4.5, [0]]],
    walls: 'white', roofColour: '#5f9080', roofCopper: true, stoneColour: '#8f8a80', shachi: '#d9b23c',   // copper roofs gone green, and the golden shachi
    // the small keep to the south (the map draws it); its size is an ESTIMATE. The walled bridge between the two is not built yet.
    annexes: [{ name: '小天守', at: [18, -50], long: 'ew', clear: 14, base: 7, height: 15, roofColour: '#727374', shachi: '#6f7478', tiers: [[26, 19, 6.5], [18.5, 12.5, 5.5]], gables: [[0, 'long', 'chidori', 6, [0]]] }] },
  // 宇土櫓: the one five-storey turret of Kumamoto Castle that survives from the 17th century (three roofs outside, five floors inside, about 19 m above
  // its stone wall), with a railed gallery round the top storey, straight-sided gables on all four faces, and a single-storey connecting turret to its south.
  { id: 'kumamoto-uto-yagura', name: '熊本城 宇土櫓', lat: 32.80640, lon: 130.70484, kind: 'castle-keep', replace: { radius: 16 },
    base: 5, height: 19, tiers: [[16, 14, 7.2], [11.5, 9.8, 6.4], [7.2, 6.2, 5.4]],
    gables: [[0, 'long', 'chidori', 6.5, [0]], [0, 'short', 'irimoya', 8, [0]], [1, 'long', 'irimoya', 6, [0]], [1, 'short', 'chidori', 4, [0]]],
    walls: 'black', balcony: true, boards: 0.78, windowRows: 2, spread: 0.6, roofJoints: 'fine', roofColour: '#4b4c4e', stoneColour: '#6f6b63', shachi: '#6f7478', long: 'ns', straightGables: true,
    annexes: [{ name: '続櫓', at: [0, -17.5], long: 'ns', base: 5, height: 4, balcony: false, boards: 0.78, tiers: [[20, 5.6, 4]], roofRise: 0.55 }] },
  { id: 'kumamoto-castle', name: '熊本城 大天守', lat: 32.80620, lon: 130.70585, kind: 'castle-keep', replace: { radius: 14 }, precinct: 110,
    base: 12, height: 30.3,                 // three roofs outside, six floors inside
    tiers: [[26, 21, 8.6], [20.5, 16, 8], [13.5, 10.5, 6.6]],
    gables: [[0, 'long', 'chidori', 9.5, [0]], [0, 'short', 'chidori', 9, [0]], [1, 'long', 'chidori', 7.6, [0]], [1, 'short', 'chidori', 7.2, [0]], [2, 'short', 'kara', 6.2, [0]]], pent: true,   // a gable on every face, two high and much of a size (千鳥破風 on all four sides), the cusped gables of the top roof north and south, and an eave round the middle of the two lower storeys
    walls: 'black', balcony: false, boards: 0.78, windowRows: 2, overhang: 0.75, roofJoints: 'fine', spread: 0.6, roofColour: '#4b4c4e', stoneColour: '#6f6b63', shachi: '#6f7478', at: [2, -14],   // black boards to three quarters of each storey under a strip of white plaster; the first storey rides out over the stone base on white beam ends; tile joints pointed white; no open balcony (the gallery is inside)
    // the small keep to the north and the link between them: placed from the map's outline; sizes are ESTIMATES
    annexes: [
      { name: '小天守', at: [-3, 19.5], long: 'ew', base: 8.5, height: 17, balcony: false, boards: 0.78, windowRows: 2, overhang: 0.75, spikes: true, spread: 0.6, tiers: [[17.5, 14, 7.4], [11.5, 8.5, 5.6]], gables: [[0, 'long', 'chidori', 6, [0]], [0, 'short', 'chidori', 5, [0]]] },
      { name: '続櫓', at: [0, 4.5], long: 'ew', base: 9.5, height: 7.5, balcony: false, boards: 0.78, tiers: [[14, 11, 5]], shachi: false }] },   // black boards and white plaster on a dark stone base with a strong curve
  { id: 'matsumoto-castle', name: '松本城 天守', lat: 36.23865, lon: 137.96890, kind: 'castle-keep', replace: { radius: 14 }, precinct: 90,
    base: 4.4, height: 25,                  // 29.4 m in all: five roofs, six floors
    tiers: [[16.5, 15, 4.8], [15, 13.5, 4.2], [12.5, 11, 4.2], [10, 8.5, 4.2], [8, 6.8, 4.4]],
    gables: [[1, 'long', 'chidori', 5, [0]], [2, 'short', 'kara', 4, [0]], [3, 'long', 'kara', 3.6, [0]]],
    walls: 'black', roofColour: '#5a5b5c', stoneColour: '#8a867c', shachi: '#6f7478', at: [-2, -2.5], long: 'ew',
    // 乾小天守 and its connecting turret to the north-west, 辰巳附櫓 and the moon-viewing turret to the south-east: placed from the map's
    // outline; sizes are ESTIMATES
    annexes: [
      { name: '渡櫓', at: [-5, 8.5], long: 'ew', base: 3.8, height: 8, tiers: [[8, 6.5, 5.2]], shachi: false },
      { name: '乾小天守', at: [-5, 16.5], long: 'ew', base: 4, height: 12.8, tiers: [[9.4, 9, 4], [7.6, 7.2, 3.4], [5.8, 5.4, 3.6]], gables: [[1, 'long', 'kara', 2.6, [0]]] },
      { name: '辰巳附櫓', at: [10, -12.5], long: 'ew', base: 3.8, height: 10, tiers: [[7.6, 7, 4.2], [6, 5.4, 3.8]], gables: [], shachi: false },
      { name: '月見櫓', at: [17, -12.5], long: 'ew', base: 3.2, height: 6.6, tiers: [[6.6, 6, 3.4]], balcony: true, railColour: '#b23a2c', shachi: false }] },   // the Crow Castle: black lacquered boards
  { id: 'hirosaki-castle', name: '弘前城 天守', lat: 40.607935, lon: 140.463657, kind: 'castle-keep', replace: { radius: 12, all: true },
    base: 3, height: 14.4,                  // a small three-roofed keep
    tiers: [[11, 9.5, 3.8], [8.8, 7.6, 3.4], [6.6, 5.6, 3.4]],
    gables: [[0, 'long', 'chidori', 3.6, [0]], [1, 'long', 'chidori', 2.8, [0]]],
    walls: 'white', roofColour: '#5f9080', roofCopper: true, stoneColour: '#8f8b82', shachi: '#5f9080' },   // copper roofs, for the snow
  // Tokyo Station, Marunouchi building (1914, Tatsuno Kingo; restored to its first form 2012).
  // Published (JR East, 2002, "as first built"): frontage 335.0 m, depth of the general part 22.0 m, domes 37.6 m, highest point 46.1 m, three storeys.
  // Estimated here: floor heights, the eaves (16.8 m), the width of a bay, the size of the pavilions; where the domes stand comes from the map.
  { id: 'tokyo-station-marunouchi', name: '東京駅 丸の内駅舎', lat: 35.68125, lon: 139.76600, kind: 'brick-station', replace: { radius: 60 },
    length: 335, depth: 22, domeTip: 37.6, domeHeight: 34.8, brick: '#a04a36', slate: '#4a515a' },
  // The Imperial Palace, Tokyo: the Main Gate Stone Bridge (Nijubashi), the Iron Bridge behind it, Fushimi turret with its long wings, the gates,
  // and the halls of the palace. Everything stands where the map draws it. Published: the stone bridge is 35.3 m long and 12.8 m wide.
  // ESTIMATES: the turret's sizes, the bridge's arch proportions, the iron bridge's width.
  { id: 'imperial-palace', name: '皇居 正門・二重橋・伏見櫓', lat: 35.68040, lon: 139.75380, kind: 'castle-grounds', replace: { radius: 1 }, precinct: 300,
    wallColour: '#f5f3ed', roofColour: '#6f7376', stoneColour: '#8d897f', palaceRoof: '#6f9a88', palaceCopper: true,
    turrets: [{ name: '伏見櫓', lat: 35.68061, lon: 139.75296, wings: true }],
    bridges: [{ name: '正門石橋', lat: 35.67999, lon: 139.75470, style: 'stone-arch', width: 12.8 }, { name: '正門鉄橋', lat: 35.68022, lon: 139.75360, style: 'iron', width: 10 }] },
  // Named towers. Each stands on the outline the map draws and to the map's height; the wall is the town's own tower wall.
  // ESTIMATES: how each narrows and steps (the profiles), storey heights, colours. The heights are the map's (they agree with the well-known figures).
  { id: 'roppongi-hills-mori-tower', name: '六本木ヒルズ森タワー', lat: 35.66047, lon: 139.72931, kind: 'skyscraper', replace: { radius: 40 }, wall: '#8d99a2', finish: 'bands',
    profile: [[0, 1], [0.89, 1], [0.89, 0.9], [1, 0.9]], bands: [0.44, 0.86], ribs: 8, crown: 'helipad' },
  { id: 'azabudai-hills-mori-jp-tower', name: '麻布台ヒルズ森JPタワー', lat: 35.66084, lon: 139.74071, kind: 'skyscraper', replace: { radius: 40 }, wall: '#9db2c0', finish: 'glass',
    profile: [[0, 0.95], [0.25, 1], [0.6, 0.99], [0.78, 0.94], [0.9, 0.85], [0.97, 0.74], [1, 0.66]], crown: 'none' },
  // Tokyo Metropolitan Government Building No. 1 (Tange Kenzo, 1991). Published: 243 m, 48 storeys; twin towers above 150 m; observatories at 202 m.
  // The two towers are the map's two outlines; the slab that joins them below 150 m is built between them.
  // ESTIMATES: the upper steps (at 202 m, the top set diagonally), the piers, colours.
  { id: 'tocho-south', name: '東京都庁 第一本庁舎(南)', lat: 35.68921, lon: 139.69178, kind: 'skyscraper', replace: { radius: 20 }, wall: '#b3aea4', finish: 'granite', floor: 5, piers: 2, finColour: '#d9d4c8',
    profile: [[0, 1], [0.617, 1], [0.617, 0.8], [0.83, 0.8], [0.83, 0.58, 45], [1, 0.58, 45]], crown: 'plant', masts: 1, mast: 22, join: { toward: [-12, 63], top: 0.617 } },
  { id: 'tocho-north', name: '東京都庁 第一本庁舎(北)', lat: 35.68978, lon: 139.69164, kind: 'skyscraper', replace: { radius: 20 }, wall: '#b3aea4', finish: 'granite', floor: 5, piers: 2, finColour: '#d9d4c8',
    profile: [[0, 1], [0.617, 1], [0.617, 0.8], [0.83, 0.8], [0.83, 0.58, 45], [1, 0.58, 45]], crown: 'plant', masts: 1, mast: 22 },
  // Rainbow Bridge (1993). Published: 798 m long, the main span 570 m, the towers 126 m, 52 m clear over the water; a road on top and a road
  // and the Yurikamome line on the deck below. The towers stand where the map draws them (their distance apart on the map is 569 m).
  // ESTIMATES: the depth of the truss (9 m), the width (29 m), the sag of the cables, the shape of the towers' legs and beams, the anchorages.
  { id: 'rainbow-bridge', name: 'レインボーブリッジ', lat: 35.6365, lon: 139.7634, kind: 'suspension-bridge', replace: { radius: 460 }, towers: [[35.63751, 139.76023], [35.63564, 139.76609]], towerHeight: 126, clearance: 52, truss: 9, width: 29, side: 114, colour: '#eceeee' },
  // The National Diet Building (1936). Published: 206.36 m long, 88.63 m deep, the central tower 65.45 m; faced in granite.
  // Every part is the map's own outline and height; the central tower is the map's highest part, carried up to the published height under
  // a stepped pyramid. ESTIMATES: where the pyramid begins, the number of its steps, the windows and pilasters, colours.
  { id: 'national-diet', name: '国会議事堂', lat: 35.67590, lon: 139.74500, kind: 'stone-palace', replace: { radius: 135 }, facing: 100, height: 65.45, shaft: 0.74, steps: 9, wall: '#cdc5b4' },
  // Umeda Sky Building (Hara Hiroshi, 1993). Published: 173 m, 40 storeys; two towers joined at the top by the Floating Garden, with a round opening in it.
  // The towers and the deck are the map's own outlines. ESTIMATES: the radius of the opening, the height at which the deck begins (the map's),
  // the line of the two moving stairs, the bridge, the lift shafts, colours.
  { id: 'umeda-sky-building', name: '梅田スカイビル', lat: 34.70530, lon: 135.49015, kind: 'sky-ring', replace: { radius: 80 }, height: 173, wall: '#b4c8d5' },
  // Toranomon Hills Mori Tower (2014). Published: 255.5 m, 52 storeys; a tower of glass whose top is cut on a slope.
  // The map draws the whole block at 247 m beside the tower's own outline (191 m): the tower is built on its own outline to the published height
  // and the block as its low buildings. ESTIMATES: the slope of the top and its direction, the height of the low buildings (28 m), colours.
  { id: 'toranomon-hills-mori-tower', name: '虎ノ門ヒルズ 森タワー', lat: 35.66679, lon: 139.74952, kind: 'skyscraper', pick: 'nearest', podium: 28, replace: { radius: 50 }, height: 255.5, wall: '#a9c0cf', finish: 'mirror',
    profile: [[0, 1], [0.5, 0.99], [1, 0.95]], slice: { toward: [1, -0.4], drop: 34 }, crown: 'none' },
  // Toranomon Hills Station Tower (2023). Published: about 266 m, 49 storeys. ESTIMATES: its form (a plain shaft of glass), colours.
  { id: 'toranomon-hills-station-tower', name: '虎ノ門ヒルズ ステーションタワー', lat: 35.66741, lon: 139.74724, kind: 'skyscraper', replace: { radius: 30 }, height: 266, wall: '#b4c6d2', finish: 'mirror', profile: [[0, 1], [0.48, 1], [0.48, 0.96], [0.56, 0.96], [0.56, 1], [1, 1]], crown: 'none' },
  { id: 'abeno-harukas', name: 'あべのハルカス', lat: 34.64596, lon: 135.51341, kind: 'skyscraper', replace: { radius: 40 }, wall: '#a7bbc7', finish: 'glass',
    profile: [[0, 1], [0.3, 1], [0.3, 0.84], [0.62, 0.84], [0.62, 0.7], [1, 0.7]], bands: [0.3, 0.62] },
  { id: 'yokohama-landmark-tower', name: '横浜ランドマークタワー', lat: 35.45460, lon: 139.63148, kind: 'skyscraper', replace: { radius: 40 }, wall: '#c7c2b7', finish: 'stone',
    profile: [[0, 1], [0.08, 0.88], [0.22, 0.8], [0.9, 0.74], [0.9, 0.68], [1, 0.66]], ribs: 4, crown: 'plant' },  // The Golden Pavilion (Kinkaku, the reliquary hall of Rokuon-ji, Kyoto; rebuilt 1955). Published: three storeys, 12.5 m high; the upper two
  // storeys gilded; a pyramid roof of shingles with a phoenix on it; the first storey in the palace manner, the second in the manner of a
  // warrior's house, the third a Zen chapel; it stands at the edge of the pond Kyoko-chi and looks south over it.
  // ESTIMATES: the plan (10.9 x 8.2 m; top storey 5.5 m square), storey heights, the reach of the eaves, the small deck on the west side, colours.
  { id: 'kinkaku', name: '金閣(鹿苑寺 舎利殿)', lat: 35.03951, lon: 135.72845, kind: 'tiered-pavilion', replace: { radius: 13 }, height: 12.5, width: 10.9, depth: 8.2, top: 5.5, facing: 180,
    walls: ['#e7e1d2', '#d6a52a', '#d9aa2e'], gilt: [false, true, true], roof: '#4b4037', finial: 'phoenix', deck: { side: 'west', width: 3.2, reach: 3.4 } },  // The five-storey pagoda of Horyu-ji (Ikaruga, Nara; about 700 AD, the oldest wooden tower standing). Published: about 32.5 m to the tip of the
  // finial (the map gives 32 m); the first storey three bays, 6.4 m square; the top storey about half as wide.
  // ESTIMATES: storey heights, the reach of the eaves, colours. (The lean-to round the first storey is not made.)
  { id: 'horyuji-pagoda', name: '法隆寺 五重塔', lat: 34.61422, lon: 135.73411, kind: 'pagoda', replace: { radius: 12 }, height: 32.5, storeys: 5, width: 6.4, taper: 0.5, wood: '#6b4634', plaster: '#ebe5d6', roof: '#585b5f' },
  // The great torii of Itsukushima Shrine (Miyajima; the present gate 1875). Published: 16.6 m high, the lintel 24.2 m long, main pillars of camphor
  // wood about 9.9 m round at the foot; it stands in the sea on its own weight; the tablet reads 嚴嶋神社 to the sea and 伊都岐嶋神社 to the shrine. ESTIMATES: the way it faces, the spacing of the legs, colours.
  { id: 'itsukushima-torii', name: '厳島神社 大鳥居', lat: 34.29729, lon: 132.31815, kind: 'great-torii', replace: { radius: 16 }, height: 16.6, span: 24.2, pillar: 3.1, facing: 135, tablet: '嚴嶋神社', tabletBack: '伊都岐嶋神社' },  // The Great Buddha Hall of Todai-ji (Nara; the present hall 1709). Published: 57.5 m wide, 50.5 m deep, 49.1 m high; a hipped roof with a lower
  // skirt of roof, gilded fins at the ends of the ridge. ESTIMATES: storey heights, the reach of the eaves, the length of the ridge, colours.
  // (The curved gable over the middle of the front is not made.)
  { id: 'todaiji-daibutsuden', name: '東大寺 大仏殿', lat: 34.68899, lon: 135.83988, kind: 'temple-hall', replace: { radius: 30 }, width: 57.5, depth: 50.5, height: 49.1, tiers: 2, ridge: 0.42, facing: 180, karahafu: { width: 13, rise: 3.6 }, figure: { height: 15 }, wood: '#6a4030', plaster: '#ece6d8', roof: '#575b5f', shibi: true },
  // The main hall of Kiyomizu-dera (Kyoto; 1633), with its stage built out over the hillside on a lattice of zelkova posts. Published: the stage
  // stands about 13 m above the ground and is about 190 square metres; the roof is of cypress bark. ESTIMATES: the plan (36 x 30 m), the
  // height (18 m), the reach of the stage, colours. (The two wings that flank the stage are not made.)
  { id: 'kiyomizu-hondo', name: '清水寺 本堂', lat: 34.99477, lon: 135.78493, kind: 'temple-hall', replace: { radius: 24 }, width: 34, depth: 26, height: 18, tiers: 1, ridge: 0.5, facing: 180, wood: '#5a3c2c', plaster: '#e6e0d2', roofStyle: 'bark', roof: '#4b4037', stage: { reach: 10, width: 19 } },
  // The main hall of Senso-ji (Asakusa, Tokyo; rebuilt 1958). Published: 34.5 m wide, 32.7 m deep, 29.4 m high; a steep tiled roof; vermilion.
  // ESTIMATES: storey height, the reach of the eaves, colours. (Its roof is hip-and-gable; it is made hipped.)
  { id: 'sensoji-hondo', name: '浅草寺 本堂', lat: 35.71474, lon: 139.79676, kind: 'temple-hall', replace: { radius: 26 }, width: 34.5, depth: 32.7, height: 29.4, tiers: 1, ridge: 0.5, paint: true, openFront: true, facing: 180, lantern: { height: 4.5, width: 4.5, colour: '#c2311f', text: '志ん橋' }, wood: '#b5432b', plaster: '#efe9da', roof: '#5e6367' },  // The five-storey pagoda of Senso-ji (rebuilt 1973). Published: 53.32 m to the tip of the finial; vermilion. ESTIMATES: the width of the first
  // storey (10 m), how much it narrows, colours. (It stands on the building of its precinct, which the map draws round it.)
  { id: 'sensoji-pagoda', name: '浅草寺 五重塔', lat: 35.71410, lon: 139.79604, kind: 'pagoda', replace: { radius: 30 }, height: 53.3, storeys: 5, width: 10, taper: 0.62, finial: 0.24, paint: true, wood: '#b5432b', plaster: '#efe9da', roof: '#5e6367' },
  // Hozomon, the inner gate of Senso-ji (rebuilt 1964). Published: 22.7 m high, 21 m wide, 8 m deep; two storeys; great lanterns hang in it.
  // ESTIMATES: storey heights, the reach of the eaves, the lantern's size (3.75 m high), colours.
  { id: 'sensoji-hozomon', name: '浅草寺 宝蔵門', lat: 35.71394, lon: 139.79666, kind: 'temple-gate', replace: { radius: 14 }, width: 21, depth: 8, height: 22.7, bays: 5, sideLanterns: { height: 2.75 }, facing: 180, wood: '#b5432b', plaster: '#efe9da', roof: '#5e6367', lantern: { height: 3.75, width: 2.7, colour: '#c2311f', text: '小舟町' } },
  // Kaminarimon, the outer gate of Senso-ji (rebuilt 1960). Published: 11.7 m high, 11.4 m wide; the great lantern 3.9 m high, 3.3 m across, written 雷門 on the front and 風雷神門 on the back.
  // ESTIMATES: the depth (6 m), the reach of the eaves, colours. The lettering is in whatever heavy face the
  // viewer's machine has, not the brush hand of the real one; the carved dragon under it is a simplified figure. The place is the map's own.
  { id: 'sensoji-kaminarimon', name: '浅草寺 雷門', lat: 35.71113, lon: 139.79637, kind: 'temple-gate', storeys: 1, roofForm: 'gable', replace: { radius: 12 }, width: 11.4, depth: 6, height: 11.7, facing: 185, wood: '#b5432b', plaster: '#efe9da', roof: '#5e6367', lantern: { height: 3.9, width: 3.3, colour: '#c2311f', text: '雷門', back: '風雷神門' }, quiet: 30 },
  // The thousand gates of Fushimi Inari (Kyoto): the two parallel paths behind the main shrine, walled and roofed by vermilion gates given by
  // worshippers. ESTIMATES: all of it but the place: the size and spacing of the gates, and which paths are lined (those the map draws there).
  { id: 'fushimi-inari-senbon-torii', name: '伏見稲荷大社 千本鳥居', lat: 34.96724, lon: 135.77434, kind: 'torii-path', radius: 75, spacing: 0.75, height: 2.8 },
  // The Atomic Bomb Dome (the former Hiroshima Prefectural Industrial Promotion Hall, 1915; ruined 6 August 1945; preserved as it stood).
  // Published: about 25 m high; brick, faced with stone and mortar; three storeys, the middle part five, under an oval dome of which the steel
  // frame remains. ESTIMATES: the size of the tower, the heights at which the walls are broken, colours.
  { id: 'genbaku-dome', name: '原爆ドーム', lat: 34.39547, lon: 132.45352, kind: 'ruin-dome', replace: { radius: 26 }, height: 25, drum: 17, radius: [5.6, 4.6] },
  // The main hall (Seiden) of Shuri Castle (Naha; burnt in 2019, under reconstruction). Published: about 29 m wide, 17 m deep, 18 m high; red
  // lacquer, red tiles; it looks west over the forecourt. ESTIMATES: storey heights, the roof (it is made hipped, without its curved gable), colours.
  { id: 'shuri-seiden', name: '首里城 正殿', lat: 26.21702, lon: 127.71942, kind: 'temple-hall', replace: { radius: 22 }, width: 29, depth: 17, height: 18, tiers: 2, ridge: 0.5, paint: true, facing: 270, lanterns: false, court: { width: 38, depth: 40, stripe: 2, way: 2.6, gap: 4, colours: ['#874236', '#bdb4a2'] }, karahafu: { width: 9, rise: 2.6, porch: true, reach: 2.2, gilt: true }, wood: '#a8382a', plaster: '#b9402e', roof: '#a8563f' },
];
