/* Hair application: finds the customer's hair in the photo and paints the
   chosen style's colour and strand texture inside it, so the result keeps
   their own hairline and edges instead of a pasted shape. */
(function () {
  const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
  const MODEL = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/hair_segmenter/float32/1/hair_segmenter.tflite';
  let segPromise = null;
  let segFailed = false;

  function getSegmenter() {
    if (segPromise) return segPromise;
    segPromise = (async function () {
      const vision = await import(CDN);
      const fileset = await vision.FilesetResolver.forVisionTasks(CDN + '/wasm');
      const make = function (delegate) {
        return vision.ImageSegmenter.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL, delegate: delegate },
          runningMode: 'IMAGE',
          outputCategoryMask: true,
          outputConfidenceMasks: false
        });
      };
      try { return await make('GPU'); } catch (e) { return await make('CPU'); }
    })();
    return segPromise;
  }

  /* Deterministic strand texture in the given colour. */
  function strands(w, h, color, seed) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    let s = seed || 7;
    const rnd = function () { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
    for (let i = 0; i < 420; i++) {
      const x = rnd() * w;
      const len = h * (0.35 + rnd() * 0.75);
      const bend = (rnd() - 0.5) * w * 0.09;
      const light = rnd();
      g.strokeStyle = light > 0.72 ? 'rgba(255,255,255,' + (0.04 + rnd() * 0.07).toFixed(3) + ')'
        : 'rgba(0,0,0,' + (0.04 + rnd() * 0.10).toFixed(3) + ')';
      g.lineWidth = 0.6 + rnd() * 1.7;
      g.beginPath();
      g.moveTo(x, -h * 0.05);
      g.quadraticCurveTo(x + bend, h * 0.45, x + bend * 1.6, len);
      g.stroke();
    }
    return c;
  }

  const cutCache = {};
  function loadCut(styleId) {
    if (cutCache[styleId]) return cutCache[styleId];
    cutCache[styleId] = new Promise(function (res, rej) {
      const i = new Image();
      i.onload = function () { res(i); };
      i.onerror = rej;
      i.src = 'img/cut-' + styleId + '.png';
    });
    return cutCache[styleId];
  }

  /* The style's own hair shape, warped onto this face: scaled by eye distance,
     turned by head roll, anchored so the two eye lines sit on top of each other. */
  async function styleMask(styleId, face, size, blurPx) {
    const cuts = window.SB_CUTS || {};
    const cut = cuts[styleId];
    if (!cut || !face || !face.eL || !face.eR) return null;
    const img = await loadCut(styleId);
    const cw = cut.eR[0] - cut.eL[0], ch = cut.eR[1] - cut.eL[1];
    const cutIpd = Math.hypot(cw, ch);
    const tw = face.eR.x - face.eL.x, th = face.eR.y - face.eL.y;
    const ipd = Math.hypot(tw, th);
    if (!cutIpd || !ipd) return null;
    const k = ipd / cutIpd;
    const cutRoll = Math.atan2(ch, cw);
    const roll = Math.atan2(th, tw);
    const cutMid = { x: (cut.eL[0] + cut.eR[0]) / 2, y: (cut.eL[1] + cut.eR[1]) / 2 };
    const mid = { x: (face.eL.x + face.eR.x) / 2, y: (face.eL.y + face.eR.y) / 2 };
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const g = c.getContext('2d');
    g.save();
    g.translate(mid.x, mid.y);
    g.rotate(roll - cutRoll);
    g.scale(k, k);
    g.translate(-cutMid.x, -cutMid.y);
    if (blurPx) g.filter = 'blur(' + blurPx + 'px)';
    g.drawImage(img, 0, 0);
    g.restore();
    return c;
  }

  /* Soft, feathered mask of the customer's hair, scaled to size. */
  async function maskFor(img, size) {
    const seg = await getSegmenter();
    const res = seg.segment(img);
    const raw = res.categoryMask;
    const mw = raw.width, mh = raw.height;
    const data = raw.getAsUint8Array();
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const g = c.getContext('2d');
    const tmp = document.createElement('canvas');
    tmp.width = mw; tmp.height = mh;
    const tg = tmp.getContext('2d');
    const id = tg.createImageData(mw, mh);
    let count = 0;
    for (let i = 0; i < data.length; i++) {
      const v = data[i] === 1 ? 255 : 0;   // category 1 = hair
      if (v) count++;
      id.data[i * 4] = 255; id.data[i * 4 + 1] = 255; id.data[i * 4 + 2] = 255;
      id.data[i * 4 + 3] = v;
    }
    tg.putImageData(id, 0, 0);
    if (raw.close) { try { raw.close(); } catch (e) {} }
    // cover-fit the mask over the square canvas, same as the photo
    const sc = Math.max(size / mw, size / mh);
    const dw = mw * sc, dh = mh * sc;
    g.filter = 'blur(' + Math.max(1, Math.round(size / 500)) + 'px)';
    g.drawImage(tmp, (size - dw) / 2, (size - dh) / 2, dw, dh);
    g.filter = 'none';
    return { canvas: c, coverage: count / (mw * mh) };
  }

  /* Paints the style's colour and texture into the customer's hair. */

  /* Trace a mask's boundary as one smooth path: boundary edges, chained into loops,
     simplified, then drawn as a curve. Diffing blurred copies of a blocky mask gives a
     staircase; a traced path follows the head. */
  function outlinePaths(maskCanvas, size, thr, eps) {
    const d = maskCanvas.getContext('2d').getImageData(0, 0, size, size).data;
    const step = Math.max(2, Math.round(size / 260));
    const w = Math.floor(size / step);
    const g = new Uint8Array(w * w);
    for (let y = 0; y < w; y++) {
      for (let x = 0; x < w; x++) {
        const i = ((y * step) * size + x * step) * 4 + 3;
        g[y * w + x] = d[i] > thr ? 1 : 0;
      }
    }
    const at = function (x, y) { return (x >= 0 && y >= 0 && x < w && y < w) ? g[y * w + x] : 0; };
    const key = function (x, y) { return x + ',' + y; };
    const segs = new Map();
    for (let y = 0; y < w; y++) {
      for (let x = 0; x < w; x++) {
        if (!at(x, y)) continue;
        if (!at(x, y - 1)) segs.set(key(x, y), [x + 1, y]);
        if (!at(x + 1, y)) segs.set(key(x + 1, y), [x + 1, y + 1]);
        if (!at(x, y + 1)) segs.set(key(x + 1, y + 1), [x, y + 1]);
        if (!at(x - 1, y)) segs.set(key(x, y + 1), [x, y]);
      }
    }
    const loops = [];
    const used = new Set();
    segs.forEach(function (v, k) {
      if (used.has(k)) return;
      const loop = [];
      let cur = k, guard = 0;
      while (cur && !used.has(cur) && guard++ < 100000) {
        used.add(cur);
        const parts = cur.split(',');
        loop.push([Number(parts[0]), Number(parts[1])]);
        const nx = segs.get(cur);
        if (!nx) break;
        cur = key(nx[0], nx[1]);
      }
      if (loop.length > 10) loops.push(loop);
    });
    if (!loops.length) return null;
    loops.sort(function (a, b) { return b.length - a.length; });

    const rdp = function (pts, e) {
      if (pts.length < 3) return pts;
      let dmax = 0, idx = 0;
      const a = pts[0], b = pts[pts.length - 1];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      for (let i = 1; i < pts.length - 1; i++) {
        const p = pts[i];
        const dd = Math.abs(dy * p[0] - dx * p[1] + b[0] * a[1] - b[1] * a[0]) / len;
        if (dd > dmax) { dmax = dd; idx = i; }
      }
      if (dmax > e) {
        const l = rdp(pts.slice(0, idx + 1), e), r = rdp(pts.slice(idx), e);
        return l.slice(0, -1).concat(r);
      }
      return [a, b];
    };

    return loops.slice(0, 3).map(function (loop) {
      const simp = rdp(loop, eps);
      return simp.map(function (pt) { return [pt[0] * step, pt[1] * step]; });
    });
  }


  /* ---- the cut's own shape, warped onto this head ---- */
  function loadImage(src) {
    return new Promise(function (res, rej) {
      const i = new Image();
      i.crossOrigin = 'anonymous';
      i.onload = function () { res(i); };
      i.onerror = rej;
      i.src = src;
    });
  }

  function coverMap(w, h, size) {
    const sc = Math.max(size / w, size / h);
    return { sc: sc, ox: (size - w * sc) / 2, oy: (size - h * sc) / 2 };
  }

  /* Warp the chosen style's own hair silhouette onto the customer's head: eye line for the
     angle, face width for the scale, the hairline landmark for the height. The result is the
     cut's shape on their photo, not their own hair traced back at them. */
  async function outlineFor(photo, size, opts) {
    opts = opts || {};
    if (!opts.styleImg || !window.SB_READ || !window.SB_READ.landmarks) return null;
    let styleImg;
    try { styleImg = await loadImage(opts.styleImg); } catch (e) { return null; }
    const lmS = await window.SB_READ.landmarks(styleImg).catch(function () { return null; });
    const lmB = await window.SB_READ.landmarks(photo).catch(function () { return null; });
    if (!lmS || !lmB) return null;

    const ms = await maskFor(styleImg, size);
    const mb = await maskFor(photo, size);
    if (!ms || !mb || ms.coverage < 0.004) return null;

    const mS = coverMap(styleImg.width, styleImg.height, size);
    const mB = coverMap(photo.width, photo.height, size);
    const PS = function (i) { return { x: mS.ox + lmS[i].x * styleImg.width * mS.sc, y: mS.oy + lmS[i].y * styleImg.height * mS.sc }; };
    const PB = function (i) { return { x: mB.ox + lmB[i].x * photo.width * mB.sc, y: mB.oy + lmB[i].y * photo.height * mB.sc }; };

    const sEye = { x: (PS(33).x + PS(263).x) / 2, y: (PS(33).y + PS(263).y) / 2 };
    const bEye = { x: (PB(33).x + PB(263).x) / 2, y: (PB(33).y + PB(263).y) / 2 };
    const sW = Math.hypot(PS(234).x - PS(454).x, PS(234).y - PS(454).y);
    const bW = Math.hypot(PB(234).x - PB(454).x, PB(234).y - PB(454).y);
    if (!sW || !bW) return null;
    const sAng = Math.atan2(PS(263).y - PS(33).y, PS(263).x - PS(33).x);
    const bAng = Math.atan2(PB(263).y - PB(33).y, PB(263).x - PB(33).x);
    const rot = bAng - sAng;
    const sc = bW / sW;

    const warped = document.createElement('canvas');
    warped.width = size; warped.height = size;
    const wg = warped.getContext('2d');
    wg.save();
    wg.translate(bEye.x, bEye.y);
    wg.rotate(rot);
    wg.scale(sc, sc);
    wg.translate(-sEye.x, -sEye.y);
    wg.drawImage(ms.canvas, 0, 0);
    wg.restore();

    /* Vertical placement: put the style's hair over the customer's hair rather than over a
       landmark. Anchoring to the hairline pushed every style up and off the head, because the
       style photos carry more hair above the hairline than most customers have. Centring the
       two hair regions keeps the drawing on the head; a style longer than their hair then
       reads as capped, which is the honest answer. */
    const centroid = function (cv) {
      const d = cv.getContext('2d').getImageData(0, 0, size, size).data;
      let sx = 0, sy = 0, n = 0;
      for (let y = 0; y < size; y += 2) {
        for (let x = 0; x < size; x += 2) {
          const i = (y * size + x) * 4 + 3;
          if (d[i] > 120) { sx += x; sy += y; n++; }
        }
      }
      return n ? { x: sx / n, y: sy / n } : null;
    };
    const cS = centroid(warped), cB = centroid(mb.canvas);
    if (!cS || !cB) return null;
    const dx = cB.x - cS.x, dy = cB.y - cS.y;
    const placed = document.createElement('canvas');
    placed.width = size; placed.height = size;
    const pg = placed.getContext('2d');
    pg.drawImage(warped, dx, dy);

    /* how much of the style's shape falls outside the customer's own hair */
    const wd = pg.getImageData(0, 0, size, size).data;
    const bd = mb.canvas.getContext('2d').getImageData(0, 0, size, size).data;
    let inStyle = 0, inBoth = 0;
    for (let i = 3; i < wd.length; i += 4) {
      if (wd[i] <= 120) continue;
      inStyle++;
      if (bd[i] > 120) inBoth++;
    }
    if (!inStyle) return null;
    const overlap = inBoth / inStyle;

    /* the cut line is the part of that shape the customer's hair can actually reach */
    const inter = document.createElement('canvas');
    inter.width = size; inter.height = size;
    const ig2 = inter.getContext('2d');
    ig2.drawImage(placed, 0, 0);
    ig2.globalCompositeOperation = 'destination-in';
    ig2.drawImage(mb.canvas, 0, 0);

    const out = document.createElement('canvas');
    out.width = size; out.height = size;
    const og2 = out.getContext('2d');
    og2.drawImage(photo, mB.ox, mB.oy, photo.width * mB.sc, photo.height * mB.sc);

    const cutPaths = outlinePaths(inter, size, 110, Math.max(2, size / 170));
    const hairPaths = outlinePaths(mb.canvas, size, 110, Math.max(2, size / 150));

    og2.save();
    if (hairPaths && hairPaths.length) {
      og2.strokeStyle = 'rgba(246,239,226,0.32)';
      og2.lineWidth = Math.max(1, Math.round(size / 420));
      og2.lineJoin = 'round'; og2.lineCap = 'round';
      hairPaths.forEach(function (pts) { strokePath(og2, pts); });
    }
    if (cutPaths && cutPaths.length) {
      og2.strokeStyle = 'rgba(255,252,245,0.95)';
      og2.lineWidth = Math.max(2, Math.round(size / 230));
      og2.lineJoin = 'round'; og2.lineCap = 'round';
      cutPaths.forEach(function (pts) { strokePath(og2, pts); });
    }
    og2.restore();

    return { canvas: out, mode: 'cut', overlap: overlap, capped: overlap < 0.75 };
  }

  function strokePath(g, pts) {
    if (!pts || pts.length < 3) return;
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      g.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    g.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
    g.closePath();
    g.stroke();
  }

  async function apply(photo, size, opts) {
    opts = opts || {};
    const own = await maskFor(photo, size);
    if (own.coverage < 0.004) { const e = new Error('no hair found'); e.code = 'NO_HAIR'; throw e; }
    const mask = own;
    const out = document.createElement('canvas');
    out.width = size; out.height = size;
    const g = out.getContext('2d');
    const sc = Math.max(size / photo.width, size / photo.height);
    const dw = photo.width * sc, dh = photo.height * sc;
    g.drawImage(photo, (size - dw) / 2, (size - dh) / 2, dw, dh);

    // average colour of the customer's own hair, sampled inside the mask
    const sample = (function () {
      const sg = mask.canvas.getContext('2d');
      const md = sg.getImageData(0, 0, size, size).data;
      const pd = g.getImageData(0, 0, size, size).data;
      let r = 0, gg = 0, b = 0, n = 0;
      for (let i = 0; i < md.length; i += 16) {
        if (md[i + 3] > 180) { r += pd[i]; gg += pd[i + 1]; b += pd[i + 2]; n++; }
      }
      return n ? [Math.round(r / n), Math.round(gg / n), Math.round(b / n)] : null;
    })();
    const mix = function (hex, rgb, t) {
      if (!rgb) return hex;
      const h = hex.replace('#', '');
      const sr = parseInt(h.slice(0, 2), 16), sg2 = parseInt(h.slice(2, 4), 16), sb = parseInt(h.slice(4, 6), 16);
      return 'rgb(' + Math.round(sr * (1 - t) + rgb[0] * t) + ',' + Math.round(sg2 * (1 - t) + rgb[1] * t) + ',' + Math.round(sb * (1 - t) + rgb[2] * t) + ')';
    };
    const color = mix(opts.color || '#2a2019', sample, 0.32);

    /* Is there enough hair detail in this photo to paint a texture with? A dark head in a
       dim room gives a flat mass: every fill comes out as a slab with lines in it. When the
       detail is not there, the preview shows the shape only and says why. */
    let hairLum = 0, hairSd = 0;
    {
      const md = mask.canvas.getContext('2d').getImageData(0, 0, size, size).data;
      const pd = g.getImageData(0, 0, size, size).data;
      let n = 0, sum = 0, sq = 0;
      for (let i = 0; i < md.length; i += 4) {
        if (md[i + 3] < 180) continue;
        const l = 0.299 * pd[i] + 0.587 * pd[i + 1] + 0.114 * pd[i + 2];
        sum += l; sq += l * l; n++;
      }
      hairLum = n ? sum / n : 0;
      hairSd = n ? Math.sqrt(Math.max(0, sq / n - hairLum * hairLum)) : 0;
    }
    /* The painted fill is off. Measured on a dim indoor photo and on a bright studio photo,
       the sampled texture still reads as a dark block with lines in it rather than hair, so
       the preview draws the shape of the cut instead of pretending to paint it. The fill code
       below is kept whole; turning it back on means writing a real texture pass first, not
       moving this flag. */
    const USE_FILL = false;
    if (!USE_FILL) {
      g.save();
      g.globalAlpha = 0.45;
      const shade = document.createElement('canvas');
      shade.width = size; shade.height = size;
      const shg = shade.getContext('2d');
      shg.drawImage(mask.canvas, 0, 0);
      shg.globalCompositeOperation = 'source-in';
      shg.fillStyle = '#120d0a';
      shg.fillRect(0, 0, size, size);
      g.drawImage(shade, 0, 0);
      g.restore();

      const paths = outlinePaths(opts.maskCanvas || mask.canvas, size, 110, Math.max(2, size / 170));
      if (paths && paths.length) {
        g.save();
        g.strokeStyle = 'rgba(246,239,226,0.92)';
        g.lineWidth = Math.max(2, Math.round(size / 260));
        g.lineJoin = 'round';
        g.lineCap = 'round';
        paths.forEach(function (pts) {
          g.beginPath();
          g.moveTo(pts[0][0], pts[0][1]);
          for (let i = 1; i < pts.length - 1; i++) {
            const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
            g.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
          }
          g.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
          g.closePath();
          g.stroke();
        });
        g.restore();
      }
      return { canvas: out, coverage: own.coverage, mask: mask.canvas, mode: 'outline' };
    }

    const tex = strands(size, size, color, opts.seed || 11);
    // darken the customer's own hair where the new shape does not cover it
    g.save();
    g.globalAlpha = 0.45;
    g.fillStyle = '#0d0a08';
    g.globalCompositeOperation = 'source-atop';
    const ownLayer = document.createElement('canvas');
    ownLayer.width = size; ownLayer.height = size;
    const og = ownLayer.getContext('2d');
    og.drawImage(own.canvas, 0, 0);
    og.globalCompositeOperation = 'source-in';
    og.fillStyle = '#120d0a';
    og.fillRect(0, 0, size, size);
    g.globalCompositeOperation = 'source-over';
    g.drawImage(ownLayer, 0, 0);
    g.restore();

    const layer = document.createElement('canvas');
    layer.width = size; layer.height = size;
    const lg = layer.getContext('2d');
    lg.drawImage(tex, 0, 0);
    lg.globalCompositeOperation = 'destination-in';
    lg.drawImage(mask.canvas, 0, 0);
    lg.globalCompositeOperation = 'source-over';

    g.save();
    g.globalAlpha = opts.strength == null ? 0.74 : opts.strength;
    g.drawImage(layer, 0, 0);
    g.restore();
    return { canvas: out, coverage: mask.coverage, mask: mask.canvas };
  }

  /* Paste the style's own hair, warped onto the head. Used only when the
     cut-out passed the cleanliness test and the head sizes match closely. */
  async function applyCut(photo, size, opts) {
    const cuts = window.SB_CUTS || {};
    const cut = cuts[opts.styleId];
    if (!cut || !cut.ok || !opts.face) return null;
    const own = await maskFor(photo, size);
    if (own.coverage < 0.004) { const e = new Error('no hair found'); e.code = 'NO_HAIR'; throw e; }
    const img = await loadCut(opts.styleId);
    const f = opts.face;
    const cutIpd = Math.hypot(cut.eR[0] - cut.eL[0], cut.eR[1] - cut.eL[1]);
    const ipd = Math.hypot(f.eR.x - f.eL.x, f.eR.y - f.eL.y);
    if (!cutIpd || !ipd) return null;
    const k = ipd / cutIpd;
    if (k < 0.8 || k > 1.4) return null;          /* head sizes too far apart to paste cleanly */

    const out = document.createElement('canvas');
    out.width = size; out.height = size;
    const g = out.getContext('2d');
    const sc = Math.max(size / photo.width, size / photo.height);
    const dw = photo.width * sc, dh = photo.height * sc;
    g.drawImage(photo, (size - dw) / 2, (size - dh) / 2, dw, dh);

    const cutRoll = Math.atan2(cut.eR[1] - cut.eL[1], cut.eR[0] - cut.eL[0]);
    const roll = Math.atan2(f.eR.y - f.eL.y, f.eR.x - f.eL.x);
    const cutMid = { x: (cut.eL[0] + cut.eR[0]) / 2, y: (cut.eL[1] + cut.eR[1]) / 2 };
    const mid = { x: (f.eL.x + f.eR.x) / 2, y: (f.eL.y + f.eR.y) / 2 };

    /* the cut-out's hairline should sit on the customer's hairline, not float above it */
    const warp = function (px, py) {
      const dx = px - cutMid.x, dy = py - cutMid.y;
      const cs = Math.cos(roll - cutRoll), sn = Math.sin(roll - cutRoll);
      return { x: mid.x + (dx * cs - dy * sn) * k, y: mid.y + (dx * sn + dy * cs) * k };
    };
    const wh = warp(cut.hl[0], cut.hl[1]);
    const shift = { x: (f.hl.x - wh.x) * 0.45, y: (f.hl.y - wh.y) * 0.45 };

    const layer = document.createElement('canvas');
    layer.width = size; layer.height = size;
    const lg = layer.getContext('2d');
    lg.save();
    lg.translate(mid.x + shift.x, mid.y + shift.y);
    lg.rotate(roll - cutRoll);
    lg.scale(k, k);
    lg.translate(-cutMid.x, -cutMid.y);
    lg.filter = 'blur(' + Math.max(1, Math.round(size / 420)) + 'px)';
    lg.drawImage(img, 0, 0);
    lg.restore();
    /* soften the cut-out's own image border so its crop edge never shows */
    const fade = Math.round(size * 0.06);
    lg.globalCompositeOperation = 'destination-out';
    const edges = [[0, 0, fade, 0], [size, 0, size - fade, 0], [0, 0, 0, fade], [0, size, 0, size - fade]];
    edges.forEach(function (e) {
      const gr = lg.createLinearGradient(e[0], e[1], e[2], e[3]);
      gr.addColorStop(0, 'rgba(0,0,0,0.85)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      lg.fillStyle = gr;
      lg.fillRect(0, 0, size, size);
    });
    lg.globalCompositeOperation = 'source-over';

    /* darken the customer's own hair under the new shape */
    g.save();
    g.globalAlpha = 0.5;
    g.fillStyle = '#0d0a08';
    g.globalCompositeOperation = 'source-atop';
    g.drawImage(own.canvas, 0, 0);
    g.restore();

    g.globalAlpha = 0.92;
    g.drawImage(layer, 0, 0);
    g.globalAlpha = 1;
    return { canvas: out, coverage: own.coverage, mask: layer, mode: 'cut' };
  }


  /* Path A: the style's outline, filled with the customer's own hair texture.
     Every pixel is theirs; only the shape is new. */
  async function applyShape(photo, size, opts) {
    opts = opts || {};
    if (!opts.maskCanvas) return null;
    const own = await maskFor(photo, size);
    if (own.coverage < 0.004) { const e = new Error('no hair found'); e.code = 'NO_HAIR'; throw e; }

    const out = document.createElement('canvas');
    out.width = size; out.height = size;
    const g = out.getContext('2d');
    const sc = Math.max(size / photo.width, size / photo.height);
    const dw = photo.width * sc, dh = photo.height * sc;
    g.drawImage(photo, (size - dw) / 2, (size - dh) / 2, dw, dh);

    /* their own hair, cut out by their own mask: this is the texture source */
    const hairOnly = document.createElement('canvas');
    hairOnly.width = size; hairOnly.height = size;
    const hg = hairOnly.getContext('2d');
    hg.drawImage(out, 0, 0);
    hg.globalCompositeOperation = 'destination-in';
    hg.drawImage(own.canvas, 0, 0);
    hg.globalCompositeOperation = 'source-over';

    const od = own.canvas.getContext('2d').getImageData(0, 0, size, size).data;
    let bx0 = size, by0 = size, bx1 = 0, by1 = 0;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      if (od[(y * size + x) * 4 + 3] > 120) {
        if (x < bx0) bx0 = x; if (x > bx1) bx1 = x;
        if (y < by0) by0 = y; if (y > by1) by1 = y;
      }
    }
    const bw = Math.max(24, bx1 - bx0), bh = Math.max(24, by1 - by0);

    let seed = 3;
    const rnd = function () { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

    /* Texture comes from several small patches of their own hair, averaged into one soft,
       direction-free swatch. Tiling the whole head in a grid is what read as a slab with
       comb lines: one narrow strip repeated across the cut. */
    const pw = Math.max(10, Math.round(bw / 4)), ph = Math.max(10, Math.round(bh / 4));
    const avg = document.createElement('canvas');
    avg.width = pw; avg.height = ph;
    const ag = avg.getContext('2d');
    const ownData = own.canvas.getContext('2d').getImageData(bx0, by0, Math.max(1, bw), Math.max(1, bh)).data;
    const hairAt = function (px, py) {
      const ix = px - bx0, iy = py - by0;
      if (ix < 0 || iy < 0 || ix >= bw || iy >= bh) return 0;
      return ownData[(iy * bw + ix) * 4 + 3];
    };
    let taken = 0;
    for (let t = 0; t < 200 && taken < 12; t++) {
      const px = bx0 + Math.floor(rnd() * Math.max(1, bw - pw));
      const py = by0 + Math.floor(rnd() * Math.max(1, bh - ph));
      let hit = 0, cells = 0;
      for (let yy = 0; yy < ph; yy += 2) for (let xx = 0; xx < pw; xx += 2) {
        cells++;
        if (hairAt(px + xx, py + yy) > 120) hit++;
      }
      if (hit < cells * 0.7) continue;
      ag.globalAlpha = 1 / (taken + 1);          // running average of the patches
      ag.drawImage(hairOnly, px, py, pw, ph, 0, 0, pw, ph);
      taken++;
    }
    ag.globalAlpha = 1;

    /* Match the swatch's brightness to the hair it came from, so the new shape does not
       read as a darker block sitting on the head. */
    if (taken) {
      const lumOf = function (cv, alphaToo) {
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let sum = 0, n = 0;
        for (let i = 0; i < d.length; i += 4) {
          if (alphaToo && d[i + 3] < 120) continue;
          sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; n++;
        }
        return n ? sum / n : 0;
      };
      const lHair = lumOf(hairOnly, true), lAvg = lumOf(avg, false);
      /* How much detail is there to sample? A dim, dark head has almost none. */
      let sd = 0;
      {
        const d = hairOnly.getContext('2d').getImageData(0, 0, size, size).data;
        let n = 0, sq = 0;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 120) continue;
          const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          sq += (l - lHair) * (l - lHair); n++;
        }
        sd = n ? Math.sqrt(sq / n) : 0;
      }
      /* A very dark head in a dim photo gives nothing to sample: every fill comes out as a
         flat mass with a visible edge. Rather than paint a slab, show the shape only. */
      if (lHair < 85 || sd < 20) {
        g.save();
        g.globalAlpha = 0.55;
        g.drawImage(dark, 0, 0);
        g.restore();
        const edge = document.createElement('canvas');
        edge.width = size; edge.height = size;
        const eg = edge.getContext('2d');
        eg.filter = 'blur(' + Math.max(2, Math.round(size / 200)) + 'px)';
        eg.drawImage(opts.maskCanvas, 0, 0);
        eg.filter = 'none';
        eg.globalCompositeOperation = 'source-in';
        eg.fillStyle = '#f6efe2';
        eg.fillRect(0, 0, size, size);
        eg.globalCompositeOperation = 'destination-out';
        const inner = document.createElement('canvas');
        inner.width = size; inner.height = size;
        const ig = inner.getContext('2d');
        ig.filter = 'blur(' + Math.max(3, Math.round(size / 120)) + 'px)';
        ig.drawImage(opts.maskCanvas, 0, 0);
        ig.filter = 'none';
        ig.globalCompositeOperation = 'destination-in';
        ig.drawImage(opts.maskCanvas, 0, 0);
        eg.drawImage(inner, 0, 0);
        g.save();
        g.globalAlpha = 0.9;
        g.drawImage(edge, 0, 0);
        g.restore();
        return { canvas: out, coverage: own.coverage, mask: opts.maskCanvas, mode: 'outline' };
      }
      if (lAvg > 4 && lHair > 4) {
        const k = Math.max(0.55, Math.min(1.9, lHair / lAvg));
        ag.globalCompositeOperation = 'multiply';
        const v = Math.round(255 * k);
        ag.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
        ag.fillRect(0, 0, pw, ph);
        ag.globalCompositeOperation = 'source-over';
      }
    }

    /* Lay the swatch over the new silhouette in small overlapping pieces, each turned a
       little, so no grid and no single direction shows. */
    const fill = document.createElement('canvas');
    fill.width = size; fill.height = size;
    const fg = fill.getContext('2d');
    const step = Math.max(6, Math.round(Math.min(pw, ph) * 0.55));
    for (let y = -ph; y < size + ph; y += step) {
      for (let x = -pw; x < size + pw; x += step) {
        fg.save();
        fg.translate(x + step / 2, y + step / 2);
        fg.rotate((rnd() - 0.5) * 0.9);
        const s2 = 1 + (rnd() - 0.5) * 0.35;
        fg.scale(s2, s2);
        fg.globalAlpha = 0.85;
        fg.drawImage(avg, -pw / 2, -ph / 2, pw, ph);
        fg.restore();
      }
    }
    /* brush: soft streaks along the style's direction, then a touch of the style colour */
    const brush = document.createElement('canvas');
    brush.width = size; brush.height = size;
    const bg = brush.getContext('2d');
    bg.drawImage(fill, 0, 0);
    bg.globalCompositeOperation = 'source-atop';
    bg.fillStyle = opts.color || '#2a2019';
    bg.globalAlpha = 0.22;
    bg.fillRect(0, 0, size, size);
    bg.globalAlpha = 1;
    bg.globalCompositeOperation = 'source-over';

    /* darken their own hair where the new shape does not cover it */
    const dark = document.createElement('canvas');
    dark.width = size; dark.height = size;
    const dg = dark.getContext('2d');
    dg.drawImage(own.canvas, 0, 0);
    dg.globalCompositeOperation = 'source-in';
    dg.fillStyle = '#0d0a08';
    dg.fillRect(0, 0, size, size);
    g.save();
    g.globalAlpha = 0.55;
    g.drawImage(dark, 0, 0);
    g.restore();

    /* A few fine strands over the fill, so it does not read as one flat mass. */
    const strand = document.createElement('canvas');
    strand.width = size; strand.height = size;
    const sg = strand.getContext('2d');
    sg.drawImage(brush, 0, 0);
    sg.globalCompositeOperation = 'source-atop';
    sg.strokeStyle = 'rgba(255,246,232,0.10)';
    sg.lineWidth = Math.max(1, size / 700);
    for (let i = 0; i < 140; i++) {
      const sx = bx0 + rnd() * bw, sy = by0 + rnd() * bh;
      const len = (0.10 + rnd() * 0.22) * bh, lean = (rnd() - 0.5) * 0.5 * bw;
      sg.beginPath();
      sg.moveTo(sx, sy);
      sg.quadraticCurveTo(sx + lean * 0.4, sy + len * 0.55, sx + lean, sy + len);
      sg.stroke();
    }
    sg.globalCompositeOperation = 'source-over';

    /* Feather the edge itself: a sharp silhouette cut is what makes the fill look like a
       wig sitting on the head rather than hair. */
    const softMask = document.createElement('canvas');
    softMask.width = size; softMask.height = size;
    const mg = softMask.getContext('2d');
    mg.filter = 'blur(' + Math.max(3, Math.round(size / 110)) + 'px)';
    mg.drawImage(opts.maskCanvas, 0, 0);
    mg.filter = 'none';

    const layer = document.createElement('canvas');
    layer.width = size; layer.height = size;
    const lg = layer.getContext('2d');
    lg.drawImage(strand, 0, 0);
    lg.globalCompositeOperation = 'destination-in';
    lg.filter = 'blur(' + Math.max(2, Math.round(size / 240)) + 'px)';
    lg.drawImage(softMask, 0, 0);
    lg.filter = 'none';
    lg.globalCompositeOperation = 'source-over';

    g.save();
    g.globalAlpha = 0.95;
    g.drawImage(layer, 0, 0);
    g.restore();
    return { canvas: out, coverage: own.coverage, mask: opts.maskCanvas, mode: 'shape' };
  }

  window.SB_HAIR = { apply: apply, applyCut: applyCut, applyShape: applyShape, maskFor: maskFor, outlineFor: outlineFor };
})();
