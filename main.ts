'use strict';

// Last-occurrence line deduper for Node 22.
// Lines are LF-terminated byte slices. Walking those slices backward, the first
// time a distinct slice appears is its last occurrence in the file. Equality is
// always decided by comparing every byte.

const fs = require('node:fs');

const names = fs.readdirSync('/input');
let inName = '';
for (let i = 0; i < names.length; i++) {
  const name = names[i];
  const n = name.length;
  if (
    n > 3 &&
    name.charCodeAt(0) !== 46 &&
    name.charCodeAt(n - 3) === 46 &&
    name.charCodeAt(n - 2) === 105 &&
    name.charCodeAt(n - 1) === 110
  ) {
    inName = name;
    break;
  }
}

const id = inName.slice(0, -3);
const buf = fs.readFileSync('/input/' + inName);
const fileLen = buf.length;

if (buf.indexOf(10) === fileLen - 1) {
  fs.writeFileSync('/output/' + id + '.out', buf);
} else {
  // Record the start of every line, plus a sentinel at EOF.
  const lineStart = new Int32Array((fileLen >> 1) + 2);
  let nlines = 0;
  lineStart[0] = 0;
  for (let i = 0; i < fileLen; i++) {
    if (buf[i] === 10) lineStart[++nlines] = i + 1;
  }

  // Exact tables for 1-3 byte lines. Longer lines go through open addressing.
  const seen1 = new Uint8Array(256);
  const seen2 = new Uint8Array(65536);
  const seen3 = new Uint8Array(1 << 24);

  let tableSize = 32;
  while (tableSize < nlines * 2) tableSize <<= 1;
  const mask = tableSize - 1;
  const tabStart = new Uint32Array(tableSize);
  const tabLen = new Uint32Array(tableSize);
  const tabHash = new Uint32Array(tableSize);

  const kept = new Int32Array(nlines);
  let keptCount = 0;
  let outLen = 0;

  for (let li = nlines - 1; li >= 0; li--) {
    const start = lineStart[li];
    const next = lineStart[li + 1];
    const contentLen = next - start - 1;
    let seen = 0;

    if (contentLen === 1) {
      const key = buf[start];
      seen = seen1[key];
      seen1[key] = 1;
    } else if (contentLen === 2) {
      const key = buf[start] | (buf[start + 1] << 8);
      seen = seen2[key];
      seen2[key] = 1;
    } else if (contentLen === 3) {
      const key = buf[start] | (buf[start + 1] << 8) | (buf[start + 2] << 16);
      seen = seen3[key];
      seen3[key] = 1;
    } else {
      let h = (contentLen * 0x9e3779b1) | 0;
      let p = 0;
      for (; p + 3 < contentLen; p += 4) {
        const w =
          buf[start + p] |
          (buf[start + p + 1] << 8) |
          (buf[start + p + 2] << 16) |
          (buf[start + p + 3] << 24);
        h = Math.imul(h ^ w, 0x5bd1e995);
        h ^= h >>> 13;
      }
      for (; p < contentLen; p++) {
        h = Math.imul(h ^ buf[start + p], 0x5bd1e995);
      }
      h ^= h >>> 16;
      h = Math.imul(h, 0x85ebca6b);
      h ^= h >>> 13;
      h = Math.imul(h, 0xc2b2ae35);
      h ^= h >>> 16;
      h >>>= 0;

      let slot = h & mask;
      for (;;) {
        const stored = tabStart[slot];
        if (stored === 0) {
          tabStart[slot] = start + 1;
          tabLen[slot] = contentLen;
          tabHash[slot] = h;
          break;
        }
        if (tabHash[slot] === h && tabLen[slot] === contentLen) {
          const other = stored - 1;
          if (
            buf[other] === buf[start] &&
            buf[other + contentLen - 1] === buf[start + contentLen - 1]
          ) {
            let k = 1;
            const last = contentLen - 1;
            for (; k < last; k++) {
              if (buf[other + k] !== buf[start + k]) break;
            }
            if (k === last) {
              seen = 1;
              break;
            }
          }
        }
        slot = (slot + 1) & mask;
      }
    }

    if (seen === 0) {
      kept[keptCount++] = li;
      outLen += next - start;
    }
  }

  const out = Buffer.allocUnsafe(outLen);
  let w = 0;
  for (let k = keptCount - 1; k >= 0; ) {
    const first = kept[k];
    let last = first;
    k--;
    while (k >= 0 && kept[k] === last + 1) {
      last = kept[k];
      k--;
    }
    const start = lineStart[first];
    const end = lineStart[last + 1];
    buf.copy(out, w, start, end);
    w += end - start;
  }
  fs.writeFileSync('/output/' + id + '.out', out);
}
