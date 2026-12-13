// What each shop sells, and how it says so. One row per picture in the shop atlas (textures.js, shopAtlasTexture): the room seen through the
// glass, the words on the sign, the lettering those words are written in, the colours of the board, and what else such a shop has at its front.
// A building picks one row and everything at its front follows it: sign, side sign, board on the pavement, noren, the goods behind the glass.
//   face: 'brush' (written with a brush: food, drink, the old trades), 'heavy' (thick block letters), 'round' (soft round letters),
//         'retro' (an old-fashioned serif), 'pop' (written by hand with a marker)
export const TRADES = [
  { cell: 0, words: ['青果', '八百屋', 'やさい'], face: 'pop', boards: [['#2f6a3a', '#fff6d8'], ['#f4e9c4', '#b23a32'], ['#e8b53a', '#2b2622']] },
  { cell: 1, words: ['生花', '花', 'フラワー'], face: 'round', boards: [['#f6f1e8', '#3d6b4f'], ['#e9a0b4', '#ffffff'], ['#3d6b4f', '#f6f1e8']] },
  { cell: 2, words: ['書店', '古書', '本'], face: 'retro', boards: [['#2f4a3d', '#efe6c8'], ['#efe6cf', '#3a2b22'], ['#5a2f2a', '#f1e6c8']] },
  { cell: 3, words: ['喫茶', '珈琲', 'カフェ'], face: 'retro', boards: [['#4a3222', '#f1e3c0'], ['#efe6cf', '#5a3a26'], ['#2b2b2b', '#e9c98a']], cooks: true },
  { cell: 4, words: ['酒場', '居酒屋', 'やきとり', '食堂'], face: 'brush', boards: [['#f1ead8', '#2b2622'], ['#b23a32', '#fff6e0'], ['#3a2f25', '#f1ead8']], noren: true, cooks: true },
  { cell: 5, words: ['おもちゃ', '玩具'], face: 'round', boards: [['#e2b93b', '#c0392b'], ['#3d7fd9', '#ffffff'], ['#f4f1e6', '#d1432f']] },
  { cell: 6, words: ['パン', 'ベーカリー'], face: 'round', boards: [['#7a4a2f', '#f6e9c9'], ['#f0e3c8', '#7a4a2f'], ['#c98a4b', '#ffffff']], cooks: true },
  { cell: 8, words: ['薬局', 'くすり', '薬'], face: 'heavy', boards: [['#ffffff', '#1f8a4c'], ['#1f8a4c', '#ffffff'], ['#f4f4f1', '#d1332b']] },
  { cell: 9, words: ['寿司', '鮨', 'すし'], face: 'brush', boards: [['#f3ecd9', '#1f1c19'], ['#1f2a3a', '#f3ecd9'], ['#e9dcc0', '#7a2a22']], noren: true, cooks: true },
  { cell: 10, words: ['そば', 'うどん', '蕎麦'], face: 'brush', boards: [['#f1ead8', '#2b2622'], ['#1f3f6e', '#f4f1e6'], ['#3a2f25', '#efe7d4']], noren: true, cooks: true },
  { cell: 11, words: ['お茶', '茶舗', '銘茶'], face: 'brush', boards: [['#2f5a44', '#f3efe2'], ['#efe7d4', '#2f5a44'], ['#3a2f25', '#d9c98a']], noren: true },
  { cell: 12, words: ['酒店', '酒', '地酒'], face: 'brush', boards: [['#f1ead8', '#2b2622'], ['#27406b', '#f4f1e6'], ['#e8b53a', '#2b2622']], noren: true },
  { cell: 13, words: ['呉服', '洋品', '洋服'], face: 'retro', boards: [['#efe6cf', '#3a2b22'], ['#5a3a5a', '#f3ecdf'], ['#2b3a52', '#efe6cf']], noren: true },
  { cell: 14, words: ['クリーニング'], face: 'round', boards: [['#ffffff', '#2f6fb0'], ['#2f6fb0', '#ffffff'], ['#eaf4fb', '#d1432f']] },
  { cell: 15, words: ['理容', '床屋', '美容室'], face: 'heavy', boards: [['#ffffff', '#27406b'], ['#27406b', '#ffffff'], ['#f4f1e6', '#b23a32']] },
  { cell: 16, words: ['鮮魚', '魚', 'さかな'], face: 'pop', boards: [['#ffffff', '#1f5fa8'], ['#1f5fa8', '#ffffff'], ['#f4e9c4', '#b23a32']] },
  { cell: 17, words: ['精肉', '肉', 'お肉'], face: 'heavy', boards: [['#ffffff', '#c0392b'], ['#c0392b', '#ffffff'], ['#f6ecd0', '#7a2a22']] },
  { cell: 18, words: ['文具', '文房具'], face: 'retro', boards: [['#e8b53a', '#2b2622'], ['#f4f1e6', '#27406b'], ['#2f4a3d', '#efe6c8']] },
  { cell: 19, words: ['甘味', '和菓子', 'だんご'], face: 'brush', boards: [['#f3ecd9', '#7a2a22'], ['#7a2a22', '#f6efe0'], ['#e9a0b4', '#5a2f2a']], noren: true },
];
// Trades with no room behind glass of their own (a town house with its lattice front, an inn): the same kind of row, without a cell.
export const OLD_TRADES = [
  { words: ['旅館', '宿'], face: 'brush', boards: [['#2f5a44', '#f3efe2'], ['#f1ead8', '#2b2622']] },
  { words: ['米穀', '米'], face: 'brush', boards: [['#f1ead8', '#2b2622'], ['#3a2f25', '#efe7d4']] },
  { words: ['豆腐', 'とうふ'], face: 'brush', boards: [['#f4f1e6', '#27406b'], ['#27406b', '#f4f1e6']] },
  { words: ['金物', '時計', '写真', '自転車', 'たばこ', '畳', '表具'], face: 'retro', boards: [['#efe6cf', '#3a2b22'], ['#e8b53a', '#2b2622'], ['#2b3a52', '#efe6cf']] },
];
// What an office building's board says.
export const OFFICE_TRADES = [
  { words: ['歯科', '医院', '内科', '眼科', '接骨院'], face: 'heavy', boards: [['#ffffff', '#1f6fa8'], ['#eaf4fb', '#1f8a4c']] },
  { words: ['不動産', '会計', '法律', '設計', '印刷'], face: 'heavy', boards: [['#f4f4f1', '#2b2b2b'], ['#27406b', '#ffffff']] },
  { words: ['学習塾', '英会話', '書道', 'そろばん', 'ピアノ'], face: 'round', boards: [['#e8b53a', '#2b2622'], ['#ffffff', '#d1432f'], ['#2f6fb0', '#ffffff']] },
];
export const FACES = { brush: 'HK Brush', heavy: 'HK Heavy', round: 'HK Round', retro: 'HK Retro', pop: 'HK Pop' };
// Other words written somewhere in the town in these faces (plaques, boards, price cards): 営業中 準備中 本日 定休日 大売出し 特売 新入荷 円 〒 0123456789 月火水木金土日 年中無休 ようこそ

// The map label and its visual approximation are kept separate. Generic shop=yes
// has no trade. Never feed untrusted map strings into material keys.
const TRADE_CELLS = {
  greengrocer:0, florist:1, books:2, cafe:3, bar:4, pub:4, toys:5, bakery:6,
  pharmacy:8, chemist:8, sushi:9, soba:10, udon:10, tea:11, alcohol:12, wine:12,
  clothes:13, clothing_store:13, dry_cleaning:14, hairdresser:15, seafood:16,
  butcher:17, stationery:18, confectionery:19
};
const extra = {
  convenience:[18,'コンビニ','#087763'], supermarket:[18,'スーパー','#a82f29'],
  grocery:[18,'食品','#548434'], restaurant:[4,'食堂','#634230'], fast_food:[3,'軽食','#be4a31'],
  noodle:[10,'麺料理','#772e2a'], noodles:[10,'麺料理','#772e2a'],
  ramen:[10,'ラーメン','#8f2722'], bank:[7,'銀行','#255682'], post_office:[7,'郵便局','#b83623'],
  clinic:[7,'医院','#307288'], dentist:[7,'歯科','#307288'], estate_agent:[7,'不動産','#374862']
};
export function mappedTrade(key) {
  if (Object.hasOwn(extra,key)) {
    const [cell,label,color]=extra[key];
    return {cell,words:[label],face:cell===4?'brush':'heavy',boards:[[color,'#ffffff']],noren:cell===4,cooks:[3,4,10].includes(cell)};
  }
  return Object.hasOwn(TRADE_CELLS,key) ? TRADES.find(t=>t.cell===TRADE_CELLS[key]) : null;
}
