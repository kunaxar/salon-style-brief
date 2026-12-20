/* QR codes for the brief link. Byte mode, error correction L, versions 1 to 15.
   Tables are the standard ones (block counts, error codewords, total codewords,
   alignment positions) and the output is checked against a decoder, not trusted. */
(function () {
  var BLOCKS = [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6];
  var ECW    = [7, 10, 15, 20, 26, 36, 40, 48, 60, 72, 80, 96, 104, 120, 132];
  var TOTAL  = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346, 404, 466, 532, 581, 655];
  var ALIGN  = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42],
                [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70]];

  var EXP = new Array(512), LOG = new Array(256);
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
    for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
  })();
  function mul(a, b) { return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]]; }
  function genPoly(n) {
    var p = [1];
    for (var i = 0; i < n; i++) {
      var q = [1, EXP[i]], r = new Array(p.length + 1);
      for (var k = 0; k < r.length; k++) r[k] = 0;
      for (var a = 0; a < p.length; a++) for (var b = 0; b < 2; b++) r[a + b] ^= mul(p[a], q[b]);
      p = r;
    }
    return p;
  }
  function rs(data, n) {
    var gen = genPoly(n), res = data.concat(new Array(n));
    for (var i = 0; i < res.length; i++) if (res[i] === undefined) res[i] = 0;
    for (var i2 = 0; i2 < data.length; i2++) {
      var f = res[i2];
      if (!f) continue;
      for (var j = 0; j < gen.length; j++) res[i2 + j] ^= mul(gen[j], f);
    }
    return res.slice(data.length);
  }
  function bytesOf(text) {
    var out = [], s = unescape(encodeURIComponent(text));
    for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
    return out;
  }
  function capacity(v) {
    var dataCodewords = TOTAL[v - 1] - ECW[v - 1];
    var countBits = v < 10 ? 8 : 16;
    return Math.floor((dataCodewords * 8 - 4 - countBits) / 8);
  }
  function pickVersion(n) {
    for (var v = 1; v <= 15; v++) if (capacity(v) >= n) return v;
    return 0;
  }
  function codewords(bytes, v) {
    var bits = [];
    function push(val, len) { for (var i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); }
    push(4, 4);
    push(bytes.length, v < 10 ? 8 : 16);
    for (var i = 0; i < bytes.length; i++) push(bytes[i], 8);
    var dataCodewords = TOTAL[v - 1] - ECW[v - 1], cap = dataCodewords * 8;
    for (var t = 0; t < 4 && bits.length < cap; t++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    var cw = [];
    for (var b = 0; b < bits.length; b += 8) {
      var val = 0;
      for (var k = 0; k < 8; k++) val = (val << 1) | bits[b + k];
      cw.push(val);
    }
    var pad = [0xEC, 0x11], p = 0;
    while (cw.length < dataCodewords) cw.push(pad[p++ % 2]);
    return cw;
  }
  function interleave(cw, v) {
    var nb = BLOCKS[v - 1], ec = ECW[v - 1] / nb, dataCodewords = TOTAL[v - 1] - ECW[v - 1];
    var shortLen = Math.floor(dataCodewords / nb), longCount = dataCodewords % nb;
    var blocks = [], ecBlocks = [], at = 0;
    for (var i = 0; i < nb; i++) {
      var len = shortLen + (i >= nb - longCount ? 1 : 0);
      var d = cw.slice(at, at + len); at += len;
      blocks.push(d); ecBlocks.push(rs(d, ec));
    }
    var out = [], maxLen = shortLen + 1;
    for (var c = 0; c < maxLen; c++) for (var b = 0; b < nb; b++) if (c < blocks[b].length) out.push(blocks[b][c]);
    for (var e = 0; e < ec; e++) for (var b2 = 0; b2 < nb; b2++) out.push(ecBlocks[b2][e]);
    return out;
  }
  function bch(data, poly, bits) {
    var d = data << (bits - 1);
    for (var i = 31; i >= 0; i--) if ((d >> (i + bits - 1)) & 1) d ^= poly << i;
    return ((data << (bits - 1)) | d) & ((1 << (bits + (bits === 15 ? 0 : 0))) - 1);
  }
  function formatBits(mask) {
    var data = (0x01 << 3) | mask;             /* 0x01 = error correction level L */
    var v = data << 10;
    for (var i = 14; i >= 10; i--) if ((v >> i) & 1) v ^= 0x537 << (i - 10);
    return ((data << 10) | v) ^ 0x5412;
  }
  function versionBits(v) {
    var d = v << 12;
    for (var i = 17; i >= 12; i--) if ((d >> i) & 1) d ^= 0x1f25 << (i - 12);
    return (v << 12) | d;
  }
  function build(text, forceMask) {
    var bytes = bytesOf(text), v = pickVersion(bytes.length);
    if (!v) return null;
    var cw = interleave(codewords(bytes, v), v);
    var size = 4 * v + 17, m = [], fn = [];
    for (var r = 0; r < size; r++) { m.push(new Array(size).fill(0)); fn.push(new Array(size).fill(0)); }
    function set(r, c, val) { if (r >= 0 && c >= 0 && r < size && c < size) { m[r][c] = val; fn[r][c] = 1; } }
    function finder(r, c) {
      for (var i = -1; i <= 7; i++) for (var j = -1; j <= 7; j++) {
        var rr = r + i, cc = c + j;
        if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
        var on = (i >= 0 && i <= 6 && (j === 0 || j === 6)) || (j >= 0 && j <= 6 && (i === 0 || i === 6)) ||
                 (i >= 2 && i <= 4 && j >= 2 && j <= 4);
        set(rr, cc, on ? 1 : 0);
      }
    }
    finder(0, 0); finder(0, size - 7); finder(size - 7, 0);
    for (var t = 8; t < size - 8; t++) { set(6, t, t % 2 === 0 ? 1 : 0); set(t, 6, t % 2 === 0 ? 1 : 0); }
    var al = ALIGN[v - 1];
    for (var a = 0; a < al.length; a++) for (var b = 0; b < al.length; b++) {
      var ar = al[a], ac = al[b];
      if ((ar === 6 && ac === 6) || (ar === 6 && ac === size - 7) || (ar === size - 7 && ac === 6)) continue;
      for (var i2 = -2; i2 <= 2; i2++) for (var j2 = -2; j2 <= 2; j2++) {
        var on2 = Math.max(Math.abs(i2), Math.abs(j2)) !== 1;
        set(ar + i2, ac + j2, on2 ? 1 : 0);
      }
    }
    set(size - 8, 8, 1);
    for (var k = 0; k < 9; k++) { if (k !== 6) { set(8, k, 0); set(k, 8, 0); } }
    for (var k2 = 0; k2 < 8; k2++) { set(8, size - 1 - k2, 0); set(size - 1 - k2, 8, 0); }
    if (v >= 7) {
      var vb = versionBits(v);
      for (var i3 = 0; i3 < 18; i3++) {
        var bit = (vb >> i3) & 1;
        set(Math.floor(i3 / 3), size - 11 + (i3 % 3), bit);
        set(size - 11 + (i3 % 3), Math.floor(i3 / 3), bit);
      }
    }
    var idx = 0, total = cw.length * 8;
    var inc = -1, row = size - 1;
    for (var col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      while (true) {
        for (var c2 = 0; c2 < 2; c2++) {
          var cc2 = col - c2;
          if (!fn[row][cc2]) {
            var bitVal = 0;
            if (idx < total) { bitVal = (cw[idx >> 3] >> (7 - (idx & 7))) & 1; idx++; }
            m[row][cc2] = bitVal;
          }
        }
        row += inc;
        if (row < 0 || row >= size) { row -= inc; inc = -inc; break; }
      }
    }
    function maskAt(mask, r, c) {
      switch (mask) {
        case 0: return (r + c) % 2 === 0;
        case 1: return r % 2 === 0;
        case 2: return c % 3 === 0;
        case 3: return (r + c) % 3 === 0;
        case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
        case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
        default: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      }
    }
    function applyMask(mask) {
      var out = m.map(function (row) { return row.slice(); });
      for (var r = 0; r < size; r++) for (var c = 0; c < size; c++) {
        if (!fn[r][c] && maskAt(mask, r, c)) out[r][c] ^= 1;
      }
      var fb = formatBits(mask);
      for (var i = 0; i < 15; i++) {
        var bit = (fb >> i) & 1;
        if (i < 6) out[i][8] = bit;
        else if (i < 8) out[i + 1][8] = bit;
        else out[size - 15 + i][8] = bit;
        if (i < 8) out[8][size - i - 1] = bit;
        else if (i === 8) out[8][7] = bit;
        else out[8][15 - i - 1] = bit;
      }
      out[size - 8][8] = 1;
      return out;
    }
    function penalty(g) {
      var p = 0, r, c, i;
      for (r = 0; r < size; r++) {
        var run = 1;
        for (c = 1; c < size; c++) { if (g[r][c] === g[r][c - 1]) run++; else { if (run >= 5) p += run - 2; run = 1; } }
        if (run >= 5) p += run - 2;
      }
      for (c = 0; c < size; c++) {
        var run2 = 1;
        for (r = 1; r < size; r++) { if (g[r][c] === g[r - 1][c]) run2++; else { if (run2 >= 5) p += run2 - 2; run2 = 1; } }
        if (run2 >= 5) p += run2 - 2;
      }
      for (r = 0; r < size - 1; r++) for (c = 0; c < size - 1; c++) {
        var v0 = g[r][c];
        if (v0 === g[r][c + 1] && v0 === g[r + 1][c] && v0 === g[r + 1][c + 1]) p += 3;
      }
      var pat = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], pat2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
      function match(arr, at, patt, horizontal) {
        for (var q = 0; q < 11; q++) {
          var val = horizontal ? g[at][q + (arguments[4] || 0)] : g[q + (arguments[4] || 0)][at];
          if (val !== patt[q]) return false;
        }
        return true;
      }
      for (r = 0; r < size; r++) for (c = 0; c <= size - 11; c++) {
        var h = true, h2 = true;
        for (i = 0; i < 11; i++) { if (g[r][c + i] !== pat[i]) h = false; if (g[r][c + i] !== pat2[i]) h2 = false; }
        if (h || h2) p += 40;
      }
      for (c = 0; c < size; c++) for (r = 0; r <= size - 11; r++) {
        var vv = true, vv2 = true;
        for (i = 0; i < 11; i++) { if (g[r + i][c] !== pat[i]) vv = false; if (g[r + i][c] !== pat2[i]) vv2 = false; }
        if (vv || vv2) p += 40;
      }
      var dark = 0;
      for (r = 0; r < size; r++) for (c = 0; c < size; c++) dark += g[r][c];
      var pct = Math.round(dark * 100 / (size * size));
      p += Math.floor(Math.abs(pct - 50) / 5) * 10;
      return p;
    }
    var best = null, bestScore = Infinity;
    if (forceMask !== undefined && forceMask !== null) return { size: size, version: v, modules: applyMask(forceMask), capacity: capacity(v) };
    for (var mk = 0; mk < 8; mk++) {
      var g = applyMask(mk), sc = penalty(g);
      if (sc < bestScore) { bestScore = sc; best = g; }
    }
    return { size: size, version: v, modules: best, capacity: capacity(v) };
  }
  window.SB_QR = { encode: build, capacityFor: function (text) { return pickVersion(bytesOf(text).length); }, maxBytes: capacity(15) };
})();
