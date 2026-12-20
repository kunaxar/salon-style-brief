/* Reads the photo itself: how long the hair is, how it sits, and the shape of
   the face. Everything here is measured from the picture, so the customer
   confirms instead of answering. */
(function () {
  const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
  const MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
  let landmarkerPromise = null;

  function getLandmarker() {
    if (landmarkerPromise) return landmarkerPromise;
    landmarkerPromise = (async function () {
      const vision = await import(CDN);
      const fileset = await vision.FilesetResolver.forVisionTasks(CDN + '/wasm');
      return await vision.FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL, delegate: 'CPU' },
        runningMode: 'IMAGE',
        numFaces: 1
      });
    })();
    return landmarkerPromise;
  }

  function loadImage(src) {
    return new Promise(function (res, rej) {
      if (src && src.width) return res(src);
      const img = new Image();
      img.onload = function () { res(img); };
      img.onerror = rej;
      img.src = src;
    });
  }

  /* One detection attempt on a prepared copy of the photo: optional crop of the
     frame, optional upscale, optional margin, optional flat light. Returns the
     marks in the original photo's own 0..1 space. */
  function attempt(lm, img, o) {
    o = o || {};
    const scale = o.scale || 1;
    const pad = o.pad || 0;
    const crop = o.crop || 1;
    const ow = img.width, oh = img.height;
    const cw = Math.round(ow * crop), ch = Math.round(oh * crop);
    const cx = Math.round((ow - cw) * (o.fx == null ? 0.5 : o.fx));
    const cy = Math.round((oh - ch) * (o.fy == null ? 0.5 : o.fy));
    const w = Math.round(cw * scale) + pad * 2;
    const h = Math.round(ch * scale) + pad * 2;
    let src = img;
    if (scale !== 1 || pad || o.gray || o.norm) {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d');
      g.fillStyle = '#e9e4dc';
      g.fillRect(0, 0, w, h);
      let filter = '';
      if (o.gray) filter += 'grayscale(1) ';
      /* dim rooms and phone glare: lift the exposure before asking for a face */
      if (o.norm) filter += 'brightness(' + (o.bright || 1.35) + ') contrast(' + (o.contrast || 1.5) + ') ';
      if (filter) g.filter = filter;
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, cx, cy, cw, ch, pad, pad, cw * scale, ch * scale);
      g.filter = 'none';
      src = c;
    }
    let out = null;
    try { out = lm.detect(src); } catch (e) { return null; }
    const marks = out && out.faceLandmarks && out.faceLandmarks[0];
    if (!marks) return null;
    return marks.map(function (m) {
      return { x: (cx + (m.x * w - pad) / scale) / ow, y: (cy + (m.y * h - pad) / scale) / oh };
    });
  }

  /* Face landmarks for a photo, trying harder on small, edge and dim faces. */
  async function landmarksFor(img) {
    const lm = await getLandmarker();
    const big = Math.max(img.width, img.height);
    const tries = [
      {},                                                   // as it is
      { pad: Math.round(big * 0.18) },                      // face near an edge
      { norm: true, pad: Math.round(big * 0.12) },          // dim room, phone glare
      { scale: 1.6 },                                       // small face
      { scale: 1.6, pad: Math.round(big * 0.12) },
      { crop: 0.75, fy: 0.25 },                             // head fills the frame
      { crop: 0.75, fy: 0.25, norm: true },
      { scale: 1.6, pad: Math.round(big * 0.12), gray: true },
      { scale: 2.4, pad: Math.round(big * 0.10), gray: true },
      { scale: 3.2, pad: Math.round(big * 0.08) }
    ];
    for (let i = 0; i < tries.length; i++) {
      const m = attempt(lm, img, tries[i]);
      if (m) return m;
    }
    /* last resort: overlapping tiles, so a small face anywhere gets a close-up */
    const at = [0, 0.225, 0.45];
    for (let a = 0; a < 3; a++) {
      for (let b = 0; b < 3; b++) {
        const m = attempt(lm, img, { scale: 2.2, pad: Math.round(big * 0.05), crop: 0.55, fx: at[a], fy: at[b] });
        if (m) return m;
      }
    }
    return null;
  }

  function coverFit(size, w, h) {
    const sc = Math.max(size / w, size / h);
    return { sc: sc, ox: (size - w * sc) / 2, oy: (size - h * sc) / 2 };
  }

  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  /* ---- face shape from the outline the landmarks give ----
     Five classes, each scored from the same ratios; the winner is only reported
     with confidence when it beats the runner-up by a clear margin, because the
     geometry of a phone photo genuinely blurs oval, round and square. */
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  function faceShape(f) {
    const ratio = f.faceH / (f.cheekW || 1);      // length against width
    const jaw = f.jawW / (f.cheekW || 1);         // a wide jaw reads square
    const brow = f.browW / (f.cheekW || 1);       // a wide brow over a narrow jaw reads heart
    const chin = f.chinW / (f.jawW || 1);

    /* Distance from each class boundary, in the units that actually separate
       them on real photos: length against width first, jaw against cheek second.
       Everything inside the oval band scores low on purpose: on a phone photo
       oval, round and square overlap so heavily that claiming one is a guess. */
    const d = {
      oblong: (ratio - 1.30) / 0.10,
      round: (1.10 - ratio) / 0.10,
      square: (jaw - 0.85) / 0.05,
      heart: (brow - 0.75) / 0.04
    };
    /* the strongest positive distance wins; oval is the absence of all four */
    let best = 'oval', bestD = 0;
    Object.keys(d).forEach(function (k) { if (d[k] > bestD) { bestD = d[k]; best = k; } });
    const second = Math.max.apply(null, Object.keys(d).map(function (k) { return k === best ? -1 : d[k]; }));
    const top = best === 'oval' ? 0 : bestD;
    /* how far past its boundary the winner is, against how far the runner-up is behind it */
    const margin = top - Math.max(0, second);
    const conf = clamp01(top / 1.6) * clamp01(0.35 + margin / 1.2) * 0.9;

    return {
      shape: best, confidence: Math.round(conf * 100) / 100,
      runnerUp: best === 'oval' ? null : 'oval', distances: d,
      ratio: ratio, jaw: jaw, fore: brow, chin: chin
    };
  }

  /* ---- the hair itself: one connected region on the head, then length and texture ---- */
  const STEP = 4;

  /* Binary grid of the hair mask, 4px cells, plus the largest blob that sits on the head. */
  function hairBlob(maskCanvas, size, f) {
    const g = maskCanvas.getContext('2d');
    const md = g.getImageData(0, 0, size, size).data;
    const n = Math.floor(size / STEP);
    const grid = new Uint8Array(n * n);
    let total = 0;
    /* only the area a head of this size can occupy: hair on the wall behind it is not hair */
    const bx0 = Math.max(0, Math.floor((f.left - f.headW * 0.62) / STEP));
    const bx1 = Math.min(n - 1, Math.ceil((f.right + f.headW * 0.62) / STEP));
    const by0 = Math.max(0, Math.floor((f.hairlineY - f.faceH * 0.85) / STEP));
    const by1 = Math.min(n - 1, Math.ceil((f.chinY + f.faceH * 0.95) / STEP));
    for (let gy = by0; gy <= by1; gy++) {
      for (let gx = bx0; gx <= bx1; gx++) {
        let hit = 0;
        for (let y = gy * STEP; y < (gy + 1) * STEP && !hit; y++) {
          for (let x = gx * STEP; x < (gx + 1) * STEP; x++) {
            if (md[(y * size + x) * 4 + 3] > 120) { hit = 1; break; }
          }
        }
        if (hit) { grid[gy * n + gx] = 1; total++; }
      }
    }
    if (total < 40) return null;
    /* label every blob so a patch of dark background hair cannot stretch the reading */
    const label = new Int32Array(n * n).fill(0);
    const blobs = [];
    let next = 0;
    const stack = [];
    for (let i = 0; i < grid.length; i++) {
      if (!grid[i] || label[i]) continue;
      next++;
      const b = { id: next, count: 0, x0: n, x1: -1, y0: n, y1: -1, cells: [] };
      stack.length = 0; stack.push(i); label[i] = next;
      while (stack.length) {
        const c = stack.pop();
        const cx = c % n, cy = (c - cx) / n;
        b.count++; b.cells.push(c);
        if (cx < b.x0) b.x0 = cx; if (cx > b.x1) b.x1 = cx;
        if (cy < b.y0) b.y0 = cy; if (cy > b.y1) b.y1 = cy;
        const nb = [c - 1, c + 1, c - n, c + n];
        for (let k = 0; k < 4; k++) {
          const q = nb[k];
          if (q < 0 || q >= grid.length || label[q] || !grid[q]) continue;
          const qx = q % n;
          if ((k === 0 && qx !== cx - 1) || (k === 1 && qx !== cx + 1)) continue;
          label[q] = next; stack.push(q);
        }
      }
      blobs.push(b);
    }
    /* the head blob: the largest connected piece inside that box */
    let best = null;
    blobs.forEach(function (b) { if (!best || b.count > best.count) best = b; });
    if (!best) return null;
    best.n = n;
    return best;
  }

  function hairFrom(blob, size, f) {
    if (!blob) return { ok: false, coverage: 0 };
    const n = blob.n;
    const px = function (c) { return { x: (c % n + 0.5) * STEP, y: (Math.floor(c / n) + 0.5) * STEP }; };
    const centerX = (f.left + f.right) / 2;
    const halfFace = f.headW * 0.5;
    let top = size, bottom = -1, sideBottom = -1, sideCount = 0;
    /* hair beside the face, not the beard or a shadow inside it */
    const rowSide = {};
    const crown = [];
    const crownLimit = f.hairlineY + f.faceH * 0.16;
    for (let i = 0; i < blob.cells.length; i++) {
      const p = px(blob.cells[i]);
      if (p.y < top) top = p.y;
      if (p.y > bottom) bottom = p.y;
      if (Math.abs(p.x - centerX) > halfFace * 1.02) {
        sideCount++;
        const k = Math.round(p.y / (STEP * 2));
        rowSide[k] = (rowSide[k] || 0) + 1;
        if (p.y > sideBottom) sideBottom = p.y;
      }
      if (p.y <= crownLimit) crown.push(p);
    }
    /* the deepest row that still has a run of hair beside the face */
    let reach = -1;
    Object.keys(rowSide).forEach(function (k) {
      if (rowSide[k] >= 3) {
        const y = (+k) * STEP * 2;
        if (y > reach) reach = y;
      }
    });
    /* ragged outline: curls and coils fringe the edge, a straight cut leaves it smooth */
    let edge = 0;
    const has = function (c) { return c >= 0 && c < blob.cells.length; };
    const set = new Set(blob.cells);
    blob.cells.forEach(function (c) {
      const x = c % n, y = (c - x) / n;
      if (!set.has(y * n + x - 1) || !set.has(y * n + x + 1) || !set.has((y - 1) * n + x) || !set.has((y + 1) * n + x)) edge++;
    });
    const perimeter = edge * STEP;
    const areaPx = blob.count * STEP * STEP;
    const ragged = areaPx > 0 ? perimeter / (2 * Math.sqrt(Math.PI * areaPx)) : 1;
    const coverage = (blob.count * STEP * STEP) / (size * size);
    if (bottom < 0) return { ok: false, coverage: coverage };
    if (reach < 0) reach = Math.min(bottom, f.tragusY);
    const relEar = (reach - f.tragusY) / (f.faceH || 1);
    const area = (blob.count * STEP * STEP) / (Math.max(1, f.faceH) * Math.max(1, f.headW));
    /* how far the hair hangs past the chin, and how tall the hair region is against the face:
       both stay meaningful when the head is tilted or the framing is tight */
    const belowChin = (bottom - f.chinY) / (f.faceH || 1);
    const span = (bottom - f.hairlineY) / (f.faceH || 1);
    const crownSpan = (f.hairlineY - top) / (f.faceH || 1);
    return {
      ok: true, coverage: coverage, top: top, bottom: bottom, reach: reach,
      relEar: relEar, area: area, ragged: ragged, belowChin: belowChin, span: span, crownSpan: crownSpan,
      sideShare: sideCount / Math.max(1, blob.cells.length), crown: crown
    };
  }

  function lengthOf(h) {
    if (!h || !h.ok) return { len: null, confidence: 0, reason: 'none' };
    const r = h.relEar;      // how far below the ear line the hair beside the face reaches
    const a = h.area;        // how much hair there is against the size of the face
    const bc = (typeof h.belowChin === 'number') ? h.belowChin : -1;  // hair reaching down towards the chin and collar
    let len = 'short';
    if (a < 0.15) len = 'buzz';
    else if (r > 0.60) len = 'long';
    else if (r > 0.10 && a < 0.50) len = 'medium';
    /* A length is only worth filling in when the mask shows the hair that length implies.
       Hair that reaches the collar, or a mask carrying as much hair as a medium cut, is not
       short hair - it is the mask missing hair that is there. Those go out as a pick with the
       photo's guess first, instead of a confident answer that changes the haircut. */
    let agrees = true;
    if (len === 'buzz' || len === 'short') agrees = (r >= -0.20) && (bc < -0.30) && (a < 0.60);
    else if (len === 'medium') agrees = (bc < 0.10);
    /* A thin mask - dark hair, a tight crop, hair the segmenter lost - is where the
       wrong answers come from, so those read out with low confidence instead of
       a confident "short". Same when the measure sits on a boundary. */
    /* Confidence tracks how much hair the mask actually found, not how far the
       number sits from a threshold: a nearly empty mask is the one failure the
       reading can see in itself. Everything else reads as a normal answer. */
    const base = clamp01(a / 0.30) * clamp01((h.coverage || 0) / 0.02);
    const conf = agrees ? base : Math.min(base, 0.45);
    return { len: len, confidence: Math.round(conf * 100) / 100,
             reason: agrees ? (base < 0.5 ? 'thin' : null) : 'mixed' };
  }

  /* ---- texture: strand contrast, how much it runs one way, and how often it swings ---- */
  function textureOf(pc, size, f, crown) {
    const g = pc.getContext('2d');
    const all = g.getImageData(0, 0, size, size).data;
    const lum = function (i) { return 0.299 * all[i] + 0.587 * all[i + 1] + 0.114 * all[i + 2]; };
    const gradAt = function (x, y) {
      if (x < 2 || y < 2 || x > size - 3 || y > size - 3) return null;
      const i = (y * size + x) * 4;
      return { gx: lum(i + 8) - lum(i - 8), gy: lum(i + size * 4) - lum(i - size * 4) };
    };
    let n = 0, sum = 0, jxx = 0, jyy = 0, jxy = 0;
    for (let i = 0; i < crown.length; i++) {
      const p = crown[i];
      const gr = gradAt(Math.round(p.x), Math.round(p.y));
      if (!gr) continue;
      sum += Math.hypot(gr.gx, gr.gy); jxx += gr.gx * gr.gx; jyy += gr.gy * gr.gy; jxy += gr.gx * gr.gy;
      n++;
    }
    if (n < 60) return { ok: false };

    /* same measure on the forehead, so lighting and camera quality cancel out */
    const fy0 = Math.round(f.hairlineY + f.faceH * 0.20), fy1 = Math.round(f.hairlineY + f.faceH * 0.40);
    const fx0 = Math.round((f.left + f.right) / 2 - f.headW * 0.30);
    const fx1 = Math.round((f.left + f.right) / 2 + f.headW * 0.30);
    let fn = 0, fsum = 0;
    for (let y = fy0; y < fy1; y += 2) {
      for (let x = fx0; x < fx1; x += 2) {
        const gr = gradAt(x, y);
        if (gr) { fsum += Math.hypot(gr.gx, gr.gy); fn++; }
      }
    }
    const faceEnergy = fn ? fsum / fn : 1;
    const energy = sum / n;
    const tr = jxx + jyy;
    const det = Math.sqrt(Math.max(0, (jxx - jyy) * (jxx - jyy) + 4 * jxy * jxy));
    const coherence = tr > 0 ? det / tr : 0;

    /* how much hard detail sits in the crown: frizz and curls break the light up, straight hair does not */
    let edges = 0, strong = 0;
    for (let i = 0; i < crown.length; i++) {
      const p = crown[i];
      const gr = gradAt(Math.round(p.x), Math.round(p.y));
      if (!gr) continue;
      const m = Math.hypot(gr.gx, gr.gy);
      if (m > faceEnergy * 1.4) strong++;
      if (m > faceEnergy * 2.2) edges++;
    }
    const strongShare = strong / Math.max(1, n);
    const edgeShare = edges / Math.max(1, n);

    return {
      ok: true, energy: energy, faceEnergy: faceEnergy,
      ratio: energy / Math.max(0.6, faceEnergy), coherence: coherence,
      strongShare: strongShare, edgeShare: edgeShare
    };
  }

  /* ---- hair type: four classes scored from the mask and the strand statistics ---- */
  function hairType(t, h) {
    const rag = (h && h.ragged) || 1;
    const area = (h && h.area) || 0;
    const rel = (h && h.relEar) || 0;
    /* no usable texture: fall back to the outline alone and say so with low confidence */
    if (!t || !t.ok) {
      if (!h || !h.ok) return { type: null, confidence: 0 };
      return rag >= 2.4 ? { type: 'curly', confidence: 0.25 } : { type: 'straight', confidence: 0.25 };
    }
    /* a short crop gives the texture measure very little to work with */
    const thin = area < 0.30 || rel < -0.05;
    const coh = t.coherence, strong = t.strongShare, edge = t.edgeShare;
    const scores = {
      coily: 0.42 * clamp01((rag - 2.10) / 0.90) + 0.32 * clamp01((strong - 0.30) / 0.20) + 0.26 * clamp01((edge - 0.10) / 0.12),
      curly: 0.40 * clamp01((rag - 1.80) / 0.80) + 0.30 * clamp01((edge - 0.08) / 0.10) + 0.30 * clamp01((0.55 - coh) / 0.30),
      wavy:  0.45 * clamp01((1 - Math.abs(rag - 1.85) / 0.55)) + 0.30 * clamp01((0.62 - coh) / 0.30) + 0.25 * clamp01((edge - 0.02) / 0.10),
      straight: 0.55 * clamp01((1.75 - rag) / 0.45) + 0.45 * clamp01((coh - 0.45) / 0.35)
    };
    let best = null, second = null;
    Object.keys(scores).forEach(function (k) {
      const v = scores[k];
      if (!best || v > scores[best]) { second = best; best = k; }
      else if (!second || v > scores[second]) second = k;
    });
    const top = scores[best], next = scores[second] || 0;
    let conf = clamp01((top - next) / 0.28) * clamp01(top / 0.55);
    if (thin) conf = Math.min(conf, 0.30);   // too little hair in frame to be sure
    return { type: best, confidence: Math.round(conf * 100) / 100, runnerUp: second, scores: scores };
  }

  /* small picture for the screen: the photo with the hair area marked */
  function preview(photo, maskCanvas, size, marks) {
    const W = 460;
    const c = document.createElement('canvas');
    c.width = W; c.height = W;
    const g = c.getContext('2d');
    const fit = coverFit(W, photo.width, photo.height);
    g.drawImage(photo, fit.ox, fit.oy, photo.width * fit.sc, photo.height * fit.sc);
    if (maskCanvas) {
      const tint = document.createElement('canvas');
      tint.width = W; tint.height = W;
      const tg = tint.getContext('2d');
      tg.drawImage(maskCanvas, 0, 0, W, W);
      tg.globalCompositeOperation = 'source-in';
      tg.fillStyle = 'rgba(255,255,255,.9)';
      tg.fillRect(0, 0, W, W);
      g.save();
      g.globalAlpha = 0.34;
      g.globalCompositeOperation = 'multiply';
      g.drawImage(tint, 0, 0);
      g.restore();
    }
    return c.toDataURL('image/jpeg', 0.78);
  }


  /* Beard read: how much of the lower face is covered by hair darker than the cheek skin.
     Deliberately conservative - it orders the beard-length choices, it never fills them in. */
  function beardOf(pc, size, f) {
    const g = pc.getContext('2d');
    const luma = function (d, i) { return 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; };
    const patch = function (x0, y0, x1, y1) {
      const w = Math.max(1, Math.round(x1 - x0)), h = Math.max(1, Math.round(y1 - y0));
      const d = g.getImageData(Math.round(x0), Math.round(y0), w, h).data;
      let sum = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) { sum += luma(d, i); n++; }
      return n ? sum / n : 0;
    };
    const cx = (f.left + f.right) / 2, hw = f.headW;
    /* cheek skin, taken above the beard line and beside the nose */
    const cheek = (patch(cx - hw * 0.30, f.chinY - f.faceH * 0.46, cx - hw * 0.16, f.chinY - f.faceH * 0.34) +
                   patch(cx + hw * 0.16, f.chinY - f.faceH * 0.46, cx + hw * 0.30, f.chinY - f.faceH * 0.34)) / 2;
    if (!cheek || cheek < 25) return { ok: false, reason: 'TOO_DARK' };
    const x0 = cx - hw * 0.30, x1 = cx + hw * 0.30;
    const y0 = f.chinY - f.faceH * 0.34, y1 = f.chinY - f.faceH * 0.04;
    const w = Math.max(1, Math.round(x1 - x0)), h = Math.max(1, Math.round(y1 - y0));
    const d = g.getImageData(Math.round(x0), Math.round(y0), w, h).data;
    let dark = 0, n = 0, darkSum = 0, skinSum = 0, skinN = 0;
    for (let i = 0; i < d.length; i += 4) {
      const L = luma(d, i);
      n++;
      if (L < cheek * 0.62) { dark++; darkSum += L; } else { skinSum += L; skinN++; }
    }
    const share = n ? dark / n : 0;
    const darkMean = dark ? darkSum / dark : 0;
    const skinMean = skinN ? skinSum / skinN : cheek;
    /* confidence: the two populations have to be clearly apart, and the patch has to be big enough */
    const sep = cheek > 0 ? (cheek - darkMean) / cheek : 0;
    const conf = Math.max(0, Math.min(1, (sep - 0.30) / 0.35)) * Math.min(1, n / 800);
    let level = 'clean';
    if (share >= 0.62) level = 'full';
    else if (share >= 0.34) level = 'short';
    else if (share >= 0.12) level = 'stubble';
    return { ok: true, share: Math.round(share * 1000) / 1000, level: level,
             confidence: Math.round(conf * 1000) / 1000, skin: Math.round(cheek), dark: Math.round(darkMean) };
  }

  async function analyze(src, opts) {
    opts = opts || {};
    const size = opts.size || 760;
    const img = await loadImage(src);
    if (!img || !img.width) return { ok: false, reason: 'NO_IMAGE' };
    const marks = await landmarksFor(img);
    if (!marks) return { ok: false, reason: 'NO_FACE' };
    const fit = coverFit(size, img.width, img.height);
    const P = function (i) {
      return { x: fit.ox + marks[i].x * img.width * fit.sc, y: fit.oy + marks[i].y * img.height * fit.sc };
    };
    const left = P(234), right = P(454);
    const headW = dist(left, right);
    if (!headW || headW < 40) return { ok: false, reason: 'NO_FACE' };
    const top = P(10), chinPt = P(152);
    const faceH = Math.abs(chinPt.y - top.y);
    if (!faceH || faceH < 40) return { ok: false, reason: 'NO_FACE' };

    const f = {
      left: left.x, right: right.x, headW: headW,
      chinY: chinPt.y, hairlineY: top.y, faceH: faceH,
      tragusY: (left.y + right.y) / 2,
      faceH_: faceH,
      cheekW: headW,
      jawW: dist(P(172), P(397)),
      browW: dist(P(103), P(332)),
      foreW: dist(P(103), P(332)),
      templeW: dist(P(127), P(356)),
      chinW: dist(P(148), P(377))
    };
    const shape = faceShape(f);

    /* the photo at working size, for texture */
    const pc = document.createElement('canvas');
    pc.width = size; pc.height = size;
    pc.getContext('2d').drawImage(img, fit.ox, fit.oy, img.width * fit.sc, img.height * fit.sc);

    let maskCanvas = null, cov = 0;
    if (window.SB_HAIR && window.SB_HAIR.maskFor) {
      try {
        const m = await window.SB_HAIR.maskFor(img, size);
        maskCanvas = m.canvas; cov = m.coverage;
      } catch (e) { maskCanvas = null; }
    }
    if (!maskCanvas) return { ok: false, reason: 'NO_MASK', face: shape.shape };

    const blob = hairBlob(maskCanvas, size, f);
    const hair = hairFrom(blob, size, f);
    const tex = hair.ok ? textureOf(pc, size, f, hair.crown) : null;
    const type = hairType(tex, hair);
    const length = lengthOf(hair);
    let beard = { ok: false, reason: 'NO_PATCH' };
    try { beard = beardOf(pc, size, f); } catch (e) { beard = { ok: false, reason: 'ERR' }; }

    return {
      ok: true,
      face: shape.shape,
      faceConfidence: shape.confidence,
      faceRunnerUp: shape.runnerUp,
      len: length.len,
      lenConfidence: length.confidence,
      lenReason: length.reason || null,
      beard: beard,
      hair: type ? type.type : null,
      hairConfidence: type ? type.confidence : 0,
      hairRunnerUp: type && type.runnerUp ? type.runnerUp : null,
      coverage: cov,
      preview: preview(img, maskCanvas, size),
      metrics: {
        face: shape, hair: hair, texture: tex, type: type, length: length,
        eye: { x: (P(33).x + P(263).x) / 2, y: (P(33).y + P(263).y) / 2 }
      }
    };
  }

  window.SB_READ = { analyze: analyze, landmarks: landmarksFor };
})();
