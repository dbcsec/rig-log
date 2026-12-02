/* Compact QR Code generator (byte mode, versions 1–10). No dependencies. */
(function (global) {
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();
  const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

  function rsGenerator(nsym) {
    let g = [1];
    for (let i = 0; i < nsym; i++) {
      const next = new Array(g.length + 1).fill(0);
      for (let j = 0; j < g.length; j++) {
        next[j] ^= g[j];
        next[j + 1] ^= mul(g[j], EXP[i]);
      }
      g = next;
    }
    return g;
  }

  function rsEncode(data, nsym) {
    const gen = rsGenerator(nsym);
    const res = new Array(data.length + nsym).fill(0);
    for (let i = 0; i < data.length; i++) res[i] = data[i];
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (!coef) continue;
      for (let j = 0; j < gen.length; j++) res[i + j] ^= mul(gen[j], coef);
    }
    return res.slice(data.length);
  }

  // [ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data] for L,M,Q,H of versions 1–10
  const RS_BLOCKS = [
    [7, 1, 19, 0, 0], [10, 1, 16, 0, 0], [13, 1, 13, 0, 0], [17, 1, 9, 0, 0],
    [10, 1, 34, 0, 0], [16, 1, 28, 0, 0], [22, 1, 22, 0, 0], [28, 1, 16, 0, 0],
    [15, 1, 55, 0, 0], [26, 1, 44, 0, 0], [18, 2, 17, 0, 0], [22, 2, 13, 0, 0],
    [20, 1, 80, 0, 0], [18, 2, 32, 0, 0], [26, 2, 24, 0, 0], [16, 4, 9, 0, 0],
    [26, 1, 108, 0, 0], [24, 2, 43, 0, 0], [18, 2, 15, 2, 16], [22, 2, 11, 2, 12],
    [18, 2, 68, 0, 0], [16, 4, 27, 0, 0], [24, 4, 19, 0, 0], [28, 4, 15, 0, 0],
    [20, 2, 78, 0, 0], [18, 4, 31, 0, 0], [18, 2, 14, 4, 15], [26, 4, 13, 1, 14],
    [24, 2, 97, 0, 0], [22, 2, 38, 2, 39], [22, 4, 18, 2, 19], [26, 4, 14, 2, 15],
    [30, 2, 116, 0, 0], [22, 3, 36, 2, 37], [20, 4, 16, 4, 17], [24, 4, 12, 4, 13],
    [18, 2, 68, 2, 69], [26, 4, 43, 1, 44], [24, 6, 19, 2, 20], [28, 6, 15, 2, 16],
  ];

  const ALIGN_POS = {
    2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34],
    7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50],
  };

  const ECC_INDEX = { L: 0, M: 1, Q: 2, H: 3 };
  const ECC_BITS = { L: 1, M: 0, Q: 3, H: 2 };
  const REMAINDER = [0, 0, 7, 7, 7, 7, 7, 0, 0, 0, 0];

  function bitBuffer() {
    const bytes = [];
    let acc = 0, bits = 0;
    return {
      push(val, len) {
        for (let i = len - 1; i >= 0; i--) {
          acc = (acc << 1) | ((val >> i) & 1);
          bits++;
          if (bits === 8) { bytes.push(acc); acc = 0; bits = 0; }
        }
      },
      padTo(totalBytes) {
        if (bits) { acc <<= (8 - bits); bytes.push(acc); acc = 0; bits = 0; }
        let pad = 0xec;
        while (bytes.length < totalBytes) {
          bytes.push(pad);
          pad = pad === 0xec ? 0x11 : 0xec;
        }
        return bytes;
      },
      length() { return bytes.length * 8 + bits; },
    };
  }

  function encodeData(text, version, ecc) {
    const data = new TextEncoder().encode(text);
    const info = RS_BLOCKS[(version - 1) * 4 + ECC_INDEX[ecc]];
    const totalData = info[1] * info[2] + info[3] * info[4];
    const ccBits = version < 10 ? 8 : 16;
    const buf = bitBuffer();
    buf.push(0b0100, 4);
    buf.push(data.length, ccBits);
    for (const b of data) buf.push(b, 8);
    const remaining = totalData * 8 - buf.length();
    buf.push(0, Math.min(4, Math.max(0, remaining)));
    return buf.padTo(totalData);
  }

  function makeBlocks(dataBytes, version, ecc) {
    const [ecPer, g1, d1, g2, d2] = RS_BLOCKS[(version - 1) * 4 + ECC_INDEX[ecc]];
    const blocks = [];
    let offset = 0;
    for (let i = 0; i < g1; i++) {
      const d = dataBytes.slice(offset, offset + d1);
      offset += d1;
      blocks.push({ data: d, ec: rsEncode(d, ecPer) });
    }
    for (let i = 0; i < g2; i++) {
      const d = dataBytes.slice(offset, offset + d2);
      offset += d2;
      blocks.push({ data: d, ec: rsEncode(d, ecPer) });
    }
    const maxD = Math.max(d1, d2);
    const out = [];
    for (let i = 0; i < maxD; i++) {
      for (const b of blocks) if (i < b.data.length) out.push(b.data[i]);
    }
    for (let i = 0; i < ecPer; i++) {
      for (const b of blocks) out.push(b.ec[i]);
    }
    return out;
  }

  function capacity(version, ecc) {
    const info = RS_BLOCKS[(version - 1) * 4 + ECC_INDEX[ecc]];
    const totalData = info[1] * info[2] + info[3] * info[4];
    const ccBits = version < 10 ? 8 : 16;
    return Math.floor((totalData * 8 - 4 - ccBits) / 8);
  }

  function pickVersion(text, ecc) {
    const len = new TextEncoder().encode(text).length;
    for (let v = 1; v <= 10; v++) if (len <= capacity(v, ecc)) return v;
    return null;
  }

  function sizeOf(version) { return 17 + 4 * version; }

  function reservedMatrix(version) {
    const n = sizeOf(version);
    const reserved = Array.from({ length: n }, () => new Array(n).fill(false));
    const mark = (r, c) => { if (r >= 0 && r < n && c >= 0 && c < n) reserved[r][c] = true; };
    function finder(r, c) {
      for (let i = -1; i <= 7; i++)
        for (let j = -1; j <= 7; j++) mark(r + i, c + j);
    }
    finder(0, 0); finder(0, n - 7); finder(n - 7, 0);
    for (let i = 0; i < n; i++) { mark(6, i); mark(i, 6); }
    const ap = ALIGN_POS[version] || [];
    for (const r of ap) for (const c of ap) {
      if ((r < 8 && c < 8) || (r < 8 && c > n - 9) || (r > n - 9 && c < 8)) continue;
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) mark(r + i, c + j);
    }
    for (let i = 0; i < 9; i++) { mark(8, i); mark(i, 8); }
    for (let i = 0; i < 8; i++) { mark(8, n - 1 - i); mark(n - 1 - i, 8); }
    mark(8, 8);
    if (version >= 7) {
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 3; j++) {
          mark(i, n - 11 + j);
          mark(n - 11 + j, i);
        }
    }
    return reserved;
  }

  function placeFixed(mod, version) {
    const n = mod.length;
    function finder(r, c) {
      for (let i = 0; i < 7; i++)
        for (let j = 0; j < 7; j++) {
          const edge = i === 0 || i === 6 || j === 0 || j === 6;
          const core = i >= 2 && i <= 4 && j >= 2 && j <= 4;
          mod[r + i][c + j] = edge || core;
        }
    }
    finder(0, 0); finder(0, n - 7); finder(n - 7, 0);
    // Timing lines run only between the finder patterns (they used to overwrite the finders' edges).
    for (let i = 8; i < n - 8; i++) mod[6][i] = mod[i][6] = i % 2 === 0;
    const ap = ALIGN_POS[version] || [];
    for (const r of ap) for (const c of ap) {
      if ((r < 8 && c < 8) || (r < 8 && c > n - 9) || (r > n - 9 && c < 8)) continue;
      for (let i = -2; i <= 2; i++)
        for (let j = -2; j <= 2; j++)
          mod[r + i][c + j] = Math.max(Math.abs(i), Math.abs(j)) !== 1;
    }
    mod[n - 8][8] = true; // dark module
  }

  const MASKS = [
    (r, c) => (r + c) % 2 === 0,
    (r, c) => r % 2 === 0,
    (r, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ];

  function BCH15(data) {
    let d = data << 10;
    const gen = 0b10100110111;
    for (let i = 14; i >= 10; i--) if (d >>> i & 1) d ^= gen << (i - 10);
    return (data << 10 | d) ^ 0x5412;
  }

  function BCH18(data) {
    let d = data << 12;
    const gen = 0b1111100100101;
    for (let i = 17; i >= 12; i--) if (d >>> i & 1) d ^= gen << (i - 12);
    return data << 12 | d;
  }

  function placeFormat(mod, ecc, mask) {
    const bits = BCH15((ECC_BITS[ecc] << 3) | mask);
    const n = mod.length;
    const bit = (i) => ((bits >>> i) & 1) === 1;
    // Copy 1, around the top-left finder (row, column).
    for (let i = 0; i <= 5; i++) mod[i][8] = bit(i);
    mod[7][8] = bit(6);
    mod[8][8] = bit(7);
    mod[8][7] = bit(8);
    for (let i = 9; i < 15; i++) mod[8][14 - i] = bit(i);
    // Copy 2, split between the top-right and bottom-left finders.
    for (let i = 0; i < 8; i++) mod[8][n - 1 - i] = bit(i);
    for (let i = 8; i < 15; i++) mod[n - 15 + i][8] = bit(i);
    mod[n - 8][8] = true; // the always-dark module
  }

  function placeVersion(mod, version) {
    if (version < 7) return;
    const bits = BCH18(version);
    const n = mod.length;
    for (let i = 0; i < 18; i++) {
      const bit = (bits >> i) & 1;
      const r = Math.floor(i / 3);
      const c = n - 11 + (i % 3);
      mod[r][c] = bit;
      mod[c][r] = bit;
    }
  }

  function placeData(mod, reserved, bytes, remBits, maskFn) {
    const n = mod.length;
    let bitIdx = 0;
    const totalBits = bytes.length * 8 + remBits;
    let upward = true;
    for (let c = n - 1; c > 0; c -= 2) {
      if (c === 6) c = 5;
      for (let k = 0; k < n; k++) {
        const r = upward ? n - 1 - k : k;
        for (const col of [c, c - 1]) {
          if (reserved[r][col]) continue;
          let bit = 0;
          if (bitIdx < bytes.length * 8) {
            bit = (bytes[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
          }
          bitIdx++;
          if (maskFn(r, col)) bit ^= 1;
          mod[r][col] = bit === 1;
          if (bitIdx >= totalBits && bitIdx > bytes.length * 8) {
            /* leftover remainder bits already 0 */
          }
        }
      }
      upward = !upward;
    }
  }

  function score(mod) {
    const n = mod.length;
    let s = 0;
    const runPenalty = (run) => (run >= 5 ? run - 2 : 0);
    for (let r = 0; r < n; r++) {
      let run = 1;
      for (let c = 1; c < n; c++) {
        if (mod[r][c] === mod[r][c - 1]) run++;
        else { s += runPenalty(run); run = 1; }
      }
      s += runPenalty(run);
    }
    for (let c = 0; c < n; c++) {
      let run = 1;
      for (let r = 1; r < n; r++) {
        if (mod[r][c] === mod[r - 1][c]) run++;
        else { s += runPenalty(run); run = 1; }
      }
      s += runPenalty(run);
    }
    for (let r = 0; r < n - 1; r++)
      for (let c = 0; c < n - 1; c++)
        if (mod[r][c] === mod[r][c + 1] && mod[r][c] === mod[r + 1][c] && mod[r][c] === mod[r + 1][c + 1])
          s += 3;
    const pattern = (arr, i) => {
      const p = [1, 0, 1, 1, 1, 0, 1];
      for (let k = 0; k < 7; k++) if (arr[i + k] !== p[k]) return false;
      return true;
    };
    const darkAround = (arr, i) => {
      const left = i >= 4 && arr.slice(i - 4, i).every((x) => x === 0);
      const right = i + 11 <= arr.length && arr.slice(i + 7, i + 11).every((x) => x === 0);
      return left || right;
    };
    for (let r = 0; r < n; r++) {
      const row = mod[r].map(Number);
      for (let c = 0; c <= n - 7; c++) if (pattern(row, c) && darkAround(row, c)) s += 40;
    }
    for (let c = 0; c < n; c++) {
      const col = mod.map((row) => Number(row[c]));
      for (let r = 0; r <= n - 7; r++) if (pattern(col, r) && darkAround(col, r)) s += 40;
    }
    let dark = 0;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (mod[r][c]) dark++;
    s += Math.abs((dark * 100) / (n * n) - 50) / 5 * 10;
    return s;
  }

  function build(text, ecc) {
    ecc = ecc || "M";
    const version = pickVersion(text, ecc);
    if (!version) throw new Error("Text too long for QR versions 1–10");
    const data = encodeData(text, version, ecc);
    const bytes = makeBlocks(data, version, ecc);
    const n = sizeOf(version);
    const reserved = reservedMatrix(version);
    let best = null, bestScore = Infinity, bestMask = 0;
    for (let mask = 0; mask < 8; mask++) {
      const mod = Array.from({ length: n }, () => new Array(n).fill(false));
      placeFixed(mod, version);
      placeFormat(mod, ecc, mask);
      placeVersion(mod, version);
      placeData(mod, reserved, bytes, REMAINDER[version], MASKS[mask]);
      placeFormat(mod, ecc, mask);
      const s = score(mod);
      if (s < bestScore) { bestScore = s; best = mod; bestMask = mask; }
    }
    return { modules: best, version, mask: bestMask, size: n };
  }

  function drawCanvas(text, opts) {
    opts = opts || {};
    const qr = build(text, opts.ecc || "M");
    const scale = opts.scale || 6;
    const margin = opts.margin == null ? 3 : opts.margin;
    const n = qr.size;
    const px = (n + margin * 2) * scale;
    const canvas = opts.canvas || document.createElement("canvas");
    canvas.width = px;
    canvas.height = px;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = opts.light || "#ffffff";
    ctx.fillRect(0, 0, px, px);
    ctx.fillStyle = opts.dark || "#111111";
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++)
        if (qr.modules[r][c])
          ctx.fillRect((c + margin) * scale, (r + margin) * scale, scale, scale);
    return canvas;
  }

  global.RigQR = { build, drawCanvas, pickVersion };
})(typeof window !== "undefined" ? window : globalThis);
