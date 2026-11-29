const fs = require('node:fs');
const zlib = require('node:zlib');
const assert = require('node:assert/strict');

const size = 64;
const green = 0x00ff00;
const toRGB = (color) => [color >> 16, (color >> 8) & 255, color & 255];
const fromRGB = (r, g, b) => (r << 16) | (g << 8) | b;
const indexOf = (x, y) => y * size + x;
const inside = (x, y) => x >= 0 && y >= 0 && x < size && y < size;

function readPng(path) {
  const data = fs.readFileSync(path);
  const width = data.readUInt32BE(16);
  const height = data.readUInt32BE(20);
  const colorType = data[25];
  const stride = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[colorType];
  assert(data[24] === 8 && stride && data[28] === 0, 'Expected standard 8-bit PNG');
  const payloads = [];
  let palette;
  let alpha;
  for (let offset = 8; offset + 12 <= data.length;) {
    const length = data.readUInt32BE(offset);
    const type = data.toString('ascii', offset + 4, offset + 8);
    const bytes = data.subarray(offset + 8, offset + 8 + length);
    if (type === 'IDAT') payloads.push(bytes);
    if (type === 'PLTE') palette = bytes;
    if (type === 'tRNS') alpha = bytes;
    offset += length + 12;
  }
  const src = zlib.inflateSync(Buffer.concat(payloads));
  const rowSize = width * stride;
  const raw = Buffer.alloc(rowSize * height);
  for (let y = 0; y < height; y++) {
    const filter = src[y * (rowSize + 1)];
    for (let x = 0; x < rowSize; x++) {
      const i = y * rowSize + x;
      const a = x < stride ? 0 : raw[i - stride];
      const b = y === 0 ? 0 : raw[i - rowSize];
      const c = x < stride || y === 0 ? 0 : raw[i - rowSize - stride];
      const diffs = [Math.abs(b - c), Math.abs(a - c), Math.abs(a + b - 2 * c)];
      const paeth = [a, b, c][diffs.indexOf(Math.min(...diffs))];
      raw[i] = src[i + y + 1] + [0, a, b, (a + b) >> 1, paeth][filter];
    }
  }
  const pixels = new Uint32Array(width * height);
  for (let i = 0; i < pixels.length; i++) {
    const p = i * stride;
    if (colorType === 2 || colorType === 6) {
      pixels[i] = colorType === 6 && raw[p + 3] < 128
        ? green : fromRGB(raw[p], raw[p + 1], raw[p + 2]);
    } else if (colorType === 3) {
      const k = raw[p];
      pixels[i] = alpha?.[k] === 0 ? green
        : fromRGB(palette[k * 3], palette[k * 3 + 1], palette[k * 3 + 2]);
    } else {
      pixels[i] = colorType === 4 && raw[p + 1] < 128 ? green
        : fromRGB(raw[p], raw[p], raw[p]);
    }
  }
  return { width, height, pixels };
}

const crcTable = Uint32Array.from({ length: 256 }, (_, k) => {
  for (let i = 0; i < 8; i++) k = (k >>> 1) ^ (k & 1 ? 0xedb88320 : 0);
  return k >>> 0;
});

function pngChunk(type, bytes) {
  const chunk = Buffer.alloc(bytes.length + 12);
  chunk.writeUInt32BE(bytes.length);
  chunk.write(type, 4, 4, 'ascii');
  bytes.copy(chunk, 8);
  let crc = 0xffffffff;
  for (let i = 4; i < chunk.length - 4; i++) {
    crc = (crc >>> 8) ^ crcTable[(crc ^ chunk[i]) & 255];
  }
  chunk.writeUInt32BE((crc ^ 0xffffffff) >>> 0, chunk.length - 4);
  return chunk;
}

function writePng(path, pixels, width, height) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  const rows = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const k = y * (width * 3 + 1) + x * 3 + 1;
      const color = pixels[y * width + x];
      rows[k] = color >> 16;
      rows[k + 1] = color >> 8;
      rows[k + 2] = color;
    }
  }
  fs.writeFileSync(path, Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', zlib.deflateSync(rows, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]));
}

function writeGif(path, frames) {
  const palette = [...new Set([green, ...frames.flatMap((frame) => [...frame])])];
  assert(palette.length <= 256);
  const lookup = new Map(palette.map((color, index) => [color, index]));
  const table = Buffer.alloc(768);
  palette.forEach((color, i) => table.set(toRGB(color), i * 3));
  const records = [
    Buffer.from('GIF89a'), Buffer.from([64, 0, 64, 0, 0xf7, 0, 0]),
    table, Buffer.from([33, 255, 11]), Buffer.from('NETSCAPE2.0'),
    Buffer.from([3, 1, 0, 0, 0]),
  ];
  for (const frame of frames) {
    records.push(Buffer.from([
      33, 249, 4, 4, 9, 0, 0, 0, 44, 0, 0, 0, 0, 64, 0, 64, 0, 0, 8,
    ]));
    const bytes = [];
    let pending = 0;
    let bits = 0;
    function emit(code) {
      pending |= code << bits;
      bits += 9;
      while (bits >= 8) {
        bytes.push(pending & 255);
        pending >>>= 8;
        bits -= 8;
      }
    }
    for (let i = 0; i < frame.length; i++) {
      if (i % 240 === 0) emit(256);
      emit(lookup.get(frame[i]));
    }
    emit(257);
    if (bits) bytes.push(pending & 255);
    for (let start = 0; start < bytes.length; start += 255) {
      const block = bytes.slice(start, start + 255);
      records.push(Buffer.from([block.length, ...block]));
    }
    records.push(Buffer.from([0]));
  }
  records.push(Buffer.from([59]));
  fs.writeFileSync(path, Buffer.concat(records));
}

function isKey(color) {
  const [r, g, b] = toRGB(color);
  return g > 55 && g > r * 1.43 + 15 && g > b * 1.30 + 15;
}

function boundsOf(pixels, width, left = 0, right = width) {
  const height = pixels.length / width;
  let x1 = right, y1 = height, x2 = left - 1, y2 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = left; x < right; x++) {
      if (pixels[y * width + x] === green) continue;
      x1 = Math.min(x1, x);
      y1 = Math.min(y1, y);
      x2 = Math.max(x2, x);
      y2 = Math.max(y2, y);
    }
  }
  return [x1, y1, x2, y2];
}

function pose(source, box, target) {
  const [x1, y1, x2, y2] = box;
  const [left, top, width, height] = target;
  const frame = empty();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const px = Math.floor(x1 + (x + 0.5) * (x2 - x1 + 1) / width);
      const py = Math.floor(y1 + (y + 0.5) * (y2 - y1 + 1) / height);
      frame[indexOf(left + x, top + y)] = source.pixels[py * source.width + px];
    }
  }
  return frame;
}

function extractPoses(name, placements, cropRanges) {
  const source = readPng(`.sprite-${name}-source.png`);
  source.pixels = source.pixels.map((color) => isKey(color) ? green : color);
  const poses = placements.map((target, i) => {
    const [left, right] = cropRanges?.[i] ?? [
      Math.floor(i * source.width / placements.length),
      Math.floor((i + 1) * source.width / placements.length),
    ];
    const bbox = boundsOf(source.pixels, source.width, left, right);
    console.log(i + 1, bbox, target);
    return pose(source, bbox, target);
  });
  return quantize(poses);
}

function quantize(poses) {
  const shades = new Map();
  for (const frame of poses) {
    for (const color of frame) {
      if (color === green) continue;
      const [r, g, b] = toRGB(color);
      const key = fromRGB(r & 248, g & 248, b & 248);
      shades.set(key, (shades.get(key) ?? 0) + 1);
    }
  }
  const samples = Array.from(shades, ([key, count]) => {
    return { rgb: toRGB(key).map((channel) => channel + 4), weight: Math.sqrt(count) };
  });
  function bucketInfo(bucket) {
    const lows = [255, 255, 255], highs = [0, 0, 0];
    let total = 0;
    for (const { rgb, weight } of bucket) {
      total += weight;
      for (let c = 0; c < 3; c++) {
        lows[c] = Math.min(lows[c], rgb[c]);
        highs[c] = Math.max(highs[c], rgb[c]);
      }
    }
    const ranges = highs.map((high, c) => (high - lows[c]) * [1.0, 1.15, 0.9][c]);
    const widest = Math.max(...ranges);
    return { bucket, total, axis: ranges.indexOf(widest), priority: widest * Math.sqrt(total) };
  }
  const boxes = [bucketInfo(samples)];
  while (boxes.length < 48) {
    boxes.sort((a, b) => b.priority - a.priority);
    const { bucket, total, axis } = boxes.shift();
    if (bucket.length < 2) {
      boxes.push(bucketInfo(bucket));
      break;
    }
    bucket.sort((a, b) => a.rgb[axis] - b.rgb[axis]);
    let weight = 0;
    let i = 0;
    do {
      weight += bucket[i].weight;
      i++;
    } while (weight < total * 0.5 && i < bucket.length - 1);
    boxes.push(bucketInfo(bucket.slice(0, i)), bucketInfo(bucket.slice(i)));
  }
  const palette = boxes.map(({ bucket, total }) => [0, 1, 2].map((channel) =>
    Math.round(bucket.reduce((sum, point) => sum + point.rgb[channel] * point.weight, 0) / total),
  ));
  const nearlyBlack = 0x15131e;
  const cache = new Map([[green, green]]);
  function pick(color) {
    if (cache.has(color)) return cache.get(color);
    const rgb = toRGB(color);
    let chosen = nearlyBlack;
    if (rgb[0] * 0.25 + rgb[1] * 0.55 + rgb[2] * 0.2 >= 31) {
      let distance = Infinity;
      for (const shade of palette) {
        const diff = rgb.reduce((sum, value, i) => sum + (value - shade[i]) ** 2 * [1, 1.2, 0.95][i], 0);
        if (diff < distance) {
          distance = diff;
          chosen = fromRGB(...shade);
        }
      }
    }
    cache.set(color, chosen);
    return chosen;
  }
  return poses.map((frame) => frame.map(pick));
}

function empty() {
  return new Uint32Array(size * size).fill(green);
}

function put(frame, x, y, color) {
  if (inside(x, y)) frame[indexOf(x, y)] = color;
}

function layer(background, foreground) {
  for (let i = 0; i < foreground.length; i++) {
    if (foreground[i] !== green) background[i] = foreground[i];
  }
  return background;
}

function warp(source, dx, dy, lean = 0, spread = 0) {
  const dest = empty();
  for (let y = 0; y < size; y++) {
    const h = Math.max(0, (59 - y) / 48);
    for (let x = 0; x < size; x++) {
      const sx = Math.round(x - dx - lean * h - spread * h * (x - 32) / 25);
      const sy = Math.round(y - dy * h);
      if (inside(sx, sy)) dest[indexOf(x, y)] = source[indexOf(sx, sy)];
    }
  }
  return dest;
}

function pinFloor(frame) {
  const [, , , bottom] = boundsOf(frame, size);
  if (bottom === 59) return frame;
  const anchored = empty();
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      put(anchored, x, y + 59 - bottom, frame[indexOf(x, y)]);
    }
  }
  return anchored;
}

function line(frame, x0, y0, x1, y1, color) {
  x0 = Math.round(x0); x1 = Math.round(x1);
  y0 = Math.round(y0); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let error = dx + dy;
  for (;;) {
    put(frame, x0, y0, color);
    if (x0 === x1 && y0 === y1) break;
    const step = 2 * error;
    if (step >= dy) { error += dy; x0 += sx; }
    if (step <= dx) { error += dx; y0 += sy; }
  }
}

function path(frame, points, color) {
  for (let i = 1; i < points.length; i++) {
    line(frame, ...points[i - 1], ...points[i], color);
  }
}

function ellipseSegment(frame, cx, cy, rx, ry, start, end, color) {
  const points = [];
  for (let degrees = start; degrees <= end; degrees += 4) {
    const angle = degrees * Math.PI / 180;
    points.push([cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry]);
  }
  path(frame, points, color);
}

function dust(body, t) {
  const back = empty();
  const front = empty();
  const [rx, ry] = [[16, 3], [23, 4], [28, 4], [28, 3]][t];
  const light = [0xffe69c, 0xffe8ab, 0xe0b579, 0xc39964][t];
  const dark = [0x8e563b, 0x8e563b, 0x9d6747, 0xa1704e][t];
  ellipseSegment(back, 33, 57.5, rx, ry + 1, 171, 367, dark);
  ellipseSegment(back, 33, 57.5, rx, ry, 190, 355, light);
  for (const [from, to] of [[8, 72], [87, 119], [130, 173]]) {
    ellipseSegment(front, 33, 57, rx, ry + 1, from, to, dark);
    ellipseSegment(front, 33, 57, rx, ry, from, to, light);
  }
  const motes = [
    [[-1, -3, 3], [-6, -7, 2], [7, -5, 3], [2, -9, 2]],
    [[-1, -6, 4], [-6, -11, 3], [6, -8, 3], [0, -13, 2], [3, -4, 2]],
    [[-1, -10, 3], [-4, -14, 2], [3, -12, 2], [0, -5, 2]],
    [[-3, -13, 2], [0, -15, 1], [0, -7, 1]],
  ][t];
  for (const [i, [offset, rise, length]] of motes.entries()) {
    const sign = i % 2 === 0 ? -1 : 1;
    const x = 33 + sign * (rx - 4 + offset);
    const y = 58 + rise;
    line(front, x, y, x - sign * length, y + Math.ceil(length / 2), dark);
    line(front, x, y - 1, x - sign * Math.max(0, length - 1), y, light);
  }
  return layer(layer(back, body), front);
}

function makeElephant() {
  const [idle, rear, hit] = extractPoses('elephant', [
    [9, 12, 40, 48], [6, 10, 47, 50], [12, 17, 43, 43],
  ]);
  const motions = [
    [idle, 0, 0, 0], [idle, 0, 1, 0], [idle, 0, 0, -1],
    [idle, -1, -2, -3, 1], [rear, -1, -2, -3, -1],
    [rear, -1, -3, -2], [rear, -1, -1, -2], [rear, 0, 1, 4],
    [hit, 1, -2, 3, 1], [hit, 1, 0, 2, 0],
    [hit, 0, -1, 0], [hit, -1, -4, -2],
    [idle, 0, -5, 3], [idle, 0, -2, 1], [idle, 0, 1, 0, 1],
    [idle, 0, 0, 0],
  ];
  return motions.map(([base, dx, dy, lean, spread], i) => {
    const body = pinFloor(warp(base, dx, dy, lean, spread));
    return i >= 8 && i <= 11 ? dust(body, i - 8) : body;
  });
}

function deliver(name, frames) {
  assert.equal(frames.length, 16);
  assert.deepEqual(frames[0], frames[15]);
  const sheet = new Uint32Array(256 * 256);
  frames.forEach((frame, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const [left, top, right, bottom] = boundsOf(frame, 64);
    assert(left > 0 && top > 0 && right < 63 && bottom < 63, `Frame ${i + 1} spills`);
    assert(bottom >= 59);
    for (let y = 0; y < 64; y++) {
      sheet.set(frame.subarray(y * 64, y * 64 + 64), (row * 64 + y) * 256 + col * 64);
    }
    console.log(`Frame ${i + 1}: [${left},${top}] to [${right},${bottom}]`);
  });
  writePng(`${name}_attack.png`, sheet, 256, 256);
  writeGif(`${name}_attack.gif`, frames);
  assert.deepEqual(readPng(`${name}_attack.png`).pixels, sheet);
}

const name = process.argv[2];
const maker = { elephant: makeElephant }[name];
if (maker) deliver(name, maker());
