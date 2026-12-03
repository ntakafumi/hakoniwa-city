// A minimal Mapbox Vector Tile (MVT) decoder. No external library.
// decodeTile(bytes) -> { layerName: { extent, features: [{ type, props, geom }] } }
//  type 1: points    geom = [[x,y], ...]
//  type 2: lines     geom = [[[x,y], ...], ...]
//  type 3: polygons  geom = [[outer, hole, ...], ...]   (tile coordinates, y points down)

class Reader {
  constructor(bytes, pos = 0, end = bytes.length) { this.b = bytes; this.p = pos; this.end = end; }
  varint() {
    let result = 0, shift = 0, byte;
    do { byte = this.b[this.p++]; result += (byte & 0x7f) * 2 ** shift; shift += 7; } while (byte & 0x80);
    return result;
  }
  // Reads the fields in order and hands (number, wire type) to the callback. Whatever the callback does not read is skipped.
  fields(handler) {
    while (this.p < this.end) {
      const key = this.varint(), field = key >>> 3, wire = key & 7, before = this.p;
      handler(field, wire);
      if (this.p === before) this.skip(wire);
    }
  }
  skip(wire) {
    if (wire === 0) this.varint();
    else if (wire === 1) this.p += 8;
    else if (wire === 2) this.p += this.varint();
    else if (wire === 5) this.p += 4;
    else throw new Error('MVT: unsupported wire type ' + wire);
  }
  sub() { const length = this.varint(), r = new Reader(this.b, this.p, this.p + length); this.p += length; return r; }
  string() { const r = this.sub(); return new TextDecoder().decode(this.b.subarray(r.p, r.end)); }
  packed() { const r = this.sub(), out = []; while (r.p < r.end) out.push(r.varint()); return out; }
  float() { const v = new DataView(this.b.buffer, this.b.byteOffset + this.p, 4).getFloat32(0, true); this.p += 4; return v; }
  double() { const v = new DataView(this.b.buffer, this.b.byteOffset + this.p, 8).getFloat64(0, true); this.p += 8; return v; }
}

const zigzag = n => (n % 2 ? -(n + 1) / 2 : n / 2);

function readValue(r) {
  let value = null;
  r.fields((field, wire) => {
    if (field === 1) value = r.string();
    else if (field === 2) value = r.float();
    else if (field === 3) value = r.double();
    else if (field === 4 || field === 5) value = r.varint();
    else if (field === 6) value = zigzag(r.varint());
    else if (field === 7) value = Boolean(r.varint());
  });
  return value;
}

function ringArea(ring) {
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) sum += (ring[j][0] - ring[i][0]) * (ring[j][1] + ring[i][1]);
  return sum / 2;
}

function readGeometry(commands, type) {
  const paths = [];
  let x = 0, y = 0, path = null;
  for (let i = 0; i < commands.length;) {
    const command = commands[i] & 7, count = commands[i] >>> 3;
    i++;
    if (command === 7) { continue; }                     // ClosePath (a ring does not repeat its closing point)
    for (let k = 0; k < count; k++) {
      x += zigzag(commands[i++]); y += zigzag(commands[i++]);
      if (command === 1) { path = [[x, y]]; paths.push(path); }
      else path.push([x, y]);
    }
  }
  if (type === 1) return paths.map(p => p[0]);
  if (type === 2) return paths.filter(p => p.length >= 2);
  // Polygons: outer rings and holes are told apart by signed area (the first ring's winding counts as outer)
  const polygons = [];
  let outerSign = 0;
  for (const ring of paths) {
    if (ring.length < 3) continue;
    const area = ringArea(ring);
    if (!area) continue;
    if (!outerSign) outerSign = Math.sign(area);
    if (Math.sign(area) === outerSign) polygons.push([ring]);
    else if (polygons.length) polygons.at(-1).push(ring);
  }
  return polygons;
}

function readLayer(r, wanted) {
  const layer = { name: '', extent: 4096, features: [] };
  const keys = [], values = [], raw = [];
  r.fields((field, wire) => {
    if (field === 1) layer.name = r.string();
    else if (field === 2) raw.push(r.sub());
    else if (field === 3) keys.push(r.string());
    else if (field === 4) values.push(readValue(r.sub()));
    else if (field === 5) layer.extent = r.varint();
  });
  if (wanted && !wanted.has(layer.name)) return layer;
  for (const fr of raw) {
    let id = null, type = 0, tags = [], commands = [];
    fr.fields((field, wire) => {
      if (field === 1) id = fr.varint();
      else if (field === 2) tags = fr.packed();
      else if (field === 3) type = fr.varint();
      else if (field === 4) commands = fr.packed();
    });
    const props = {};
    for (let i = 0; i + 1 < tags.length; i += 2) props[keys[tags[i]]] = values[tags[i + 1]];
    layer.features.push({ id, type, props, geom: readGeometry(commands, type) });
  }
  return layer;
}

export async function gunzipIfNeeded(bytes) {
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export function decodeTile(bytes, layerNames) {
  const wanted = layerNames ? new Set(layerNames) : null;
  const layers = {};
  const reader = new Reader(bytes);
  reader.fields(field => {
    if (field !== 3) return;
    const layer = readLayer(reader.sub(), wanted);
    if (!wanted || wanted.has(layer.name)) layers[layer.name] = layer;
  });
  return layers;
}
