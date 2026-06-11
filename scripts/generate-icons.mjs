/**
 * `npm run generate-icons` — renders the PWA icons (a torch flame on indigo)
 * as PNGs with zero image dependencies (hand-rolled PNG encoder + zlib).
 * Outputs: public/icons/icon-192.png, icon-512.png, apple-touch-icon.png (180).
 */
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const OUT = path.join(process.cwd(), 'public', 'icons');
fs.mkdirSync(OUT, { recursive: true });

// --- minimal PNG encoder ---------------------------------------------------

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(width, height, rgb) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolor
  const raw = Buffer.alloc(height * (1 + width * 3));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 3)] = 0; // filter: none
    rgb.copy(raw, y * (1 + width * 3) + 1, y * width * 3, (y + 1) * width * 3);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// --- draw the torch icon ---------------------------------------------------

function drawIcon(size) {
  const rgb = Buffer.alloc(size * size * 3);
  const cx = size / 2;
  const put = (x, y, r, g, b) => {
    const i = (y * size + x) * 3;
    rgb[i] = r;
    rgb[i + 1] = g;
    rgb[i + 2] = b;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // indigo night, vignetted
      const d = Math.hypot(x - cx, y - size * 0.62) / size;
      let r = 26 - d * 14;
      let g = 20 - d * 10;
      let b = 40 - d * 16;

      // flame: teardrop centred above middle
      const fy = (y - size * 0.56) / (size * 0.30); // -1 top .. +1 bottom of flame
      const width = fy < 0 ? 0.42 * (1 + fy) ** 1.6 : 0.42 * Math.cos((fy * Math.PI) / 2.4);
      const fx = Math.abs(x - cx) / (size * 0.30);
      if (fy > -1 && fy < 1 && width > 0 && fx < width) {
        const core = 1 - fx / width;
        r = 224 + core * 26;
        g = 123 + core * 90;
        b = 57 + core * 30;
      }
      // handle
      if (
        Math.abs(x - cx) < size * 0.035 &&
        y > size * 0.74 &&
        y < size * 0.92
      ) {
        r = 138;
        g = 106;
        b = 59;
      }
      put(x, y, Math.max(0, Math.min(255, r | 0)), Math.max(0, Math.min(255, g | 0)), Math.max(0, Math.min(255, b | 0)));
    }
  }
  return encodePng(size, size, rgb);
}

for (const [name, size] of [
  ['icon-192.png', 192],
  ['icon-512.png', 512],
  ['apple-touch-icon.png', 180],
]) {
  fs.writeFileSync(path.join(OUT, name), drawIcon(size));
  console.log(`✓ ${name}`);
}
