/* Manual preview editor: the customer's own photo with a hair or beard shape on top.
   Drag to move, pinch to resize and turn, or use the buttons. */
(function () {
  const SIZE = 760;

  function mount(container, opts) {
    opts = opts || {};
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    container.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    const state = {
      styleId: opts.styleId || 'crop',
      color: opts.color || null,
      x: 0.5,
      y: 0.27,
      scale: 0.78,
      ratio: 1,
      touched: false,
      show: true,
      auto: 'pending',   // pending | done | failed
      rot: 0,
      base: null,        // photo Image
      overlay: null,     // overlay Image
      overlayKey: '',
      applied: null,     // photo with the style's hair painted in
      appliedKey: '',
      applying: false,
      face: null
    };

    /* colour used when a style is painted into the customer's own hair */
    const HAIR_COLOR = {
      crop: '#2a2019', fade: '#231a13', sidepart: '#2e2217', quiff: '#241a12',
      curlytop: '#1f170f', coily: '#1b140d', curtain: '#281d14', long: '#241a12'
    };

    const photo = new Image();
    photo.onload = function () { state.base = photo; draw(); autoPlace(); applyHair(); };
    photo.src = opts.photo;

    function overlayKey() { return state.styleId + '|' + (state.color || ''); }

    function loadOverlay(cb) {
      const key = overlayKey();
      if (state.overlay && state.overlayKey === key) { cb && cb(); return; }
      const img = new Image();
      img.onload = function () {
        state.overlay = img; state.overlayKey = key; draw(); cb && cb();
      };
      img.src = window.SB_OVERLAYS.dataURL(state.styleId, { color: state.color || undefined });
    }

    function drawCover(img) {
      const w = img.width, h = img.height;
      const scale = Math.max(SIZE / w, SIZE / h);
      const dw = w * scale, dh = h * scale;
      ctx.drawImage(img, (SIZE - dw) / 2, (SIZE - dh) / 2, dw, dh);
    }

    /* ---- automatic placement from face landmarks ---- */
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

    function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

    /* One detection attempt. scale > 1 upscales, pad > 0 adds a margin,
       gray draws it desaturated. Returns normalized marks in the ORIGINAL photo space. */
    function attempt(lm, scale, pad, gray, crop, fx, fy) {
      const ow = state.base.width, oh = state.base.height;
      /* crop: fraction of the frame to keep, positioned at fx/fy (0..1) */
      const cw = crop ? Math.round(ow * crop) : ow;
      const ch = crop ? Math.round(oh * crop) : oh;
      const cx = Math.round((ow - cw) * (fx == null ? 0.5 : fx));
      const cy = Math.round((oh - ch) * (fy == null ? 0.5 : fy));
      const w = Math.round(cw * scale) + pad * 2;
      const h = Math.round(ch * scale) + pad * 2;
      let canvas = state.base, sx = 1, px = 0;
      if (scale !== 1 || pad || gray) {
        canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const g = canvas.getContext('2d');
        g.fillStyle = '#e9e4dc';
        g.fillRect(0, 0, w, h);
        if (gray) g.filter = 'grayscale(1) contrast(1.15)';
        g.imageSmoothingQuality = 'high';
        g.drawImage(state.base, cx, cy, cw, ch, pad, pad, cw * scale, ch * scale);
        g.filter = 'none';
        sx = scale; px = pad;
      }
      let res = null;
      try { res = lm.detect(canvas); } catch (e) { return null; }
      const marks = res && res.faceLandmarks && res.faceLandmarks[0];
      if (!marks) return null;
      return marks.map(function (m) {
        return { x: (m.x * w - pad + cx * sx) / (ow * sx), y: (m.y * h - pad + cy * sx) / (oh * sx), z: m.z };
      });
    }

    function autoPlace() {
      if (!state.base) return;
      getLandmarker().then(function (lm) {
        const tries = [
          [1, 0, false],      // as it is
          [1, 0.18, false],   // padded, face near an edge
          [1.6, 0, false],    // upscaled, small face
          [1.6, 0.12, false], // upscaled and padded
          [1.6, 0.12, true],  // upscaled, padded, flat light
          [2.4, 0.10, true],  // last resort for a very small face
          [3.2, 0.08, false], // very small face
          [2.4, 0.06, false, 0.62],  // small face in the middle of a wide frame
          [2.0, 0.06, true, 0.5]     // same, flat light
        ];
        let marks = null, used = null;
        for (let i = 0; i < tries.length && !marks; i++) {
          marks = attempt(lm, tries[i][0], Math.round(Math.max(state.base.width, state.base.height) * tries[i][1]), tries[i][2], tries[i][3]);
          if (marks) used = tries[i];
        }
        /* last resort: overlapping tiles, so a small face anywhere in the frame gets its own close-up */
        if (!marks) {
          const tiles = [];
          [0, 0.225, 0.45].forEach(function (fx) { [0, 0.225, 0.45].forEach(function (fy) { tiles.push([fx, fy]); }); });
          for (let t = 0; t < tiles.length && !marks; t++) {
            marks = attempt(lm, 2.2, Math.round(Math.max(state.base.width, state.base.height) * 0.05), false, 0.55, tiles[t][0], tiles[t][1]);
          }
        }
        if (!marks) { state.auto = 'failed'; if (opts.onStatus) opts.onStatus('failed'); draw(); return; }
        if (opts.onDetect) opts.onDetect(used);
        const iw = state.base.width, ih = state.base.height;
        const sc = Math.max(SIZE / iw, SIZE / ih);
        const ox = (SIZE - iw * sc) / 2, oy = (SIZE - ih * sc) / 2;
        const P = function (i) { return { x: ox + marks[i].x * iw * sc, y: oy + marks[i].y * ih * sc }; };
        const hairline = P(10), chin = P(152), left = P(234), right = P(454);
        const headW = dist(left, right);
        if (!headW || headW < 40) { state.auto = 'failed'; if (opts.onStatus) opts.onStatus('failed'); draw(); return; }
        const faceH = Math.abs(chin.y - hairline.y);
        const wTarget = headW * 1.12;      // the shape's hair band is 132 of 300 wide
        const hTarget = faceH * 0.42;      // its crown rises 88 of 300 above the hairline
        const boxW = wTarget * (300 / 132);
        const boxH = hTarget * (300 / 88);
        const targetY = hairline.y - faceH * 0.02;   // where the shape's own hairline should land
        state.scale = Math.max(0.35, Math.min(2.6, boxW / (SIZE * 1.02)));
        state.ratio = Math.max(0.5, Math.min(1.2, boxH / boxW));
        state.x = ((left.x + right.x) / 2) / SIZE;
        // the shape's hairline sits at 134/300 of its box; put that line on the landmark
        state.y = (targetY + (0.5 - 134 / 300) * boxH) / SIZE;
        state.face = { eL: P(33), eR: P(263), hl: hairline };
        state.auto = 'done';
        state.touched = false;
        draw();
        applyHair();
        readPhoto(marks);
        if (opts.onStatus) opts.onStatus('done');
      }).catch(function () {
        state.auto = 'failed';
        if (opts.onStatus) opts.onStatus('failed');
        draw();
      });
    }

    /* What the photo itself says: face shape from the landmarks, hair length and
       texture from the hair mask. Shown to the customer to confirm or change. */
    function readPhoto(marks) {
      if (!window.SB_HAIR || !window.SB_HAIR.maskFor) return;
      const d = function (a, b) {
        const p1 = P(a), p2 = P(b);
        return Math.hypot(p1.x - p2.x, p1.y - p2.y);
      };
      const faceH = d(10, 152), cheek = d(234, 454), jaw = d(172, 397);
      const ratio = faceH / (cheek || 1);
      const jawRatio = jaw / (cheek || 1);
      let face = 'oval';
      if (ratio > 1.42) face = 'long';
      else if (ratio < 1.18) face = 'round';
      else if (jawRatio < 0.74) face = 'heart';
      else if (jawRatio > 0.86) face = 'square';

      window.SB_HAIR.maskFor(state.base, SIZE).then(function (own) {
        const g = own.canvas.getContext('2d');
        const md = g.getImageData(0, 0, SIZE, SIZE).data;
        let bottom = 0, top = SIZE, count = 0;
        for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
          if (md[(y * SIZE + x) * 4 + 3] > 120) { count++; if (y > bottom) bottom = y; if (y < top) top = y; }
        }
        const chin = P(152).y;
        let len = 'medium';
        if (bottom < chin - faceH * 0.06) len = 'short';
        else if (bottom > chin + faceH * 0.18) len = 'long';

        /* texture: local contrast inside the hair region, curly reads higher */
        const pd = state.base.getContext('2d').getImageData(0, 0, SIZE, SIZE).data;
        let sum = 0, n = 0;
        for (let y = 1; y < SIZE - 1; y += 3) for (let x = 1; x < SIZE - 1; x += 3) {
          const i = (y * SIZE + x) * 4;
          if (md[i + 3] <= 120) continue;
          const j = i + 4, k = i + SIZE * 4;
          sum += Math.abs(pd[i] - pd[j]) + Math.abs(pd[i] - pd[k]);
          n++;
        }
        const tex = n ? sum / n : 0;
        let hair = 'straight';
        if (tex > 26) hair = 'curly';
        else if (tex > 15) hair = 'wavy';
        const out = { len: len, hair: hair, face: face, coverage: own.coverage, tex: Math.round(tex) };
        state.read = out;
        if (opts.onRead) opts.onRead(out);
      }).catch(function () {});
    }

    /* the style's silhouette, drawn at its current place on the head, used as the paint mask */
    function silhouette() {
      if (!state.overlay) return null;
      const c = document.createElement('canvas');
      c.width = SIZE; c.height = SIZE;
      const g = c.getContext('2d');
      const w = SIZE * 1.02 * state.scale;
      const h = w * (state.ratio || 1);
      g.save();
      g.translate(state.x * SIZE, state.y * SIZE);
      g.rotate(state.rot * Math.PI / 180);
      g.filter = 'blur(' + Math.max(2, Math.round(SIZE / 300)) + 'px)';
      g.drawImage(state.overlay, -w / 2, -h / 2, w, h);
      g.restore();
      return c;
    }

    /* paint the style into the customer's own hair */
    function applyHair() {
      if (!window.SB_HAIR || !state.base) return;
      const key = state.styleId + '|' + (state.color || '');
      if (state.appliedKey === key && state.applied) return;
      state.applying = true;
      const pass = {
        color: state.color || HAIR_COLOR[state.styleId] || '#2a2019',
        seed: 11 + state.styleId.length,
        styleId: state.styleId,
        face: state.face
      };
      const shaped = (window.SB_HAIR.applyShape && state.face)
        ? window.SB_HAIR.applyShape(state.base, SIZE, Object.assign({ maskCanvas: silhouette() }, pass)).catch(function () { return null; })
        : Promise.resolve(null);
      shaped.then(function (sh) {
        return sh || window.SB_HAIR.apply(state.base, SIZE, pass);
      }).then(function (r) {
        state.applied = r.canvas;
        state.appliedKey = key;
        state.applying = false;
        draw();
        if (opts.onApplied) opts.onApplied('done');
      }).catch(function (e) {
        state.applied = null;
        state.applying = false;
        draw();
        if (opts.onApplied) opts.onApplied((e && e.code) || 'failed');
      });
    }

    /* soft head guide: where to line the shape up */
    function drawGuide() {
      const cx = 0.5 * SIZE, cy = 0.42 * SIZE, rx = 0.24 * SIZE, ry = 0.31 * SIZE;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,.55)';
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 12]);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    function draw() {
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.fillStyle = '#1c1710';
      ctx.fillRect(0, 0, SIZE, SIZE);
      if (state.applied && state.show) {
        ctx.drawImage(state.applied, 0, 0);
        return;
      }
      if (state.base) drawCover(state.base);
      if (!state.touched && state.auto !== 'done') drawGuide();
      if (state.overlay && state.show) {
        const w = SIZE * 1.02 * state.scale;
        const h = w * (state.ratio || 1);
        ctx.save();
        ctx.translate(state.x * SIZE, state.y * SIZE);
        ctx.rotate(state.rot * Math.PI / 180);
        ctx.drawImage(state.overlay, -w / 2, -h / 2, w, h);
        ctx.restore();
      }
    }

    /* ---- pointer handling ---- */
    let pointers = new Map();
    let start = null;

    function pos(e) {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
    }

    canvas.addEventListener('pointerdown', function (e) {
      canvas.setPointerCapture(e.pointerId);
      state.touched = true;
      pointers.set(e.pointerId, pos(e));
      if (pointers.size === 1) {
        const p = pos(e);
        start = { x: p.x, y: p.y, sx: state.x, sy: state.y };
      } else if (pointers.size === 2) {
        const pts = Array.from(pointers.values());
        start = {
          dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
          ang: Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) * 180 / Math.PI,
          scale: state.scale,
          rot: state.rot
        };
      }
    });

    canvas.addEventListener('pointermove', function (e) {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, pos(e));
      const pts = Array.from(pointers.values());
      if (pointers.size === 1 && start && start.sx !== undefined) {
        const p = pts[0];
        state.x = clamp(start.sx + (p.x - start.x), 0.1, 0.9);
        state.y = clamp(start.sy + (p.y - start.y), 0.1, 0.9);
        draw();
      } else if (pointers.size >= 2 && start && start.dist) {
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const ang = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) * 180 / Math.PI;
        state.scale = clamp(start.scale * (dist / start.dist), 0.35, 2.6);
        state.rot = start.rot + (ang - start.ang);
        draw();
      }
    });

    function endPointer(e) {
      pointers.delete(e.pointerId);
      if (pointers.size === 0) start = null;
      else if (pointers.size === 1) {
        const p = Array.from(pointers.values())[0];
        start = { x: p.x, y: p.y, sx: state.x, sy: state.y };
      }
    }
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);

    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      state.scale = clamp(state.scale * (e.deltaY > 0 ? 0.94 : 1.06), 0.35, 2.6);
      draw();
    }, { passive: false });

    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

    const api = {
      setStyle: function (id, color) {
        state.styleId = id;
        state.touched = true;
        if (color !== undefined) state.color = color;
        loadOverlay();
        applyHair();
      },
      nudge: function (kind) {
        state.touched = true;
        if (kind === 'bigger') state.scale = clamp(state.scale * 1.12, 0.35, 2.6);
        if (kind === 'smaller') state.scale = clamp(state.scale / 1.12, 0.35, 2.6);
        if (kind === 'cw') state.rot += 8;
        if (kind === 'ccw') state.rot -= 8;
        draw();
      },
      toggle: function () { state.show = !state.show; state.touched = true; draw(); return state.show; },
      reset: function () {
        state.x = 0.5; state.y = 0.27; state.scale = 0.78; state.ratio = 1; state.touched = false; state.rot = 0; draw();
        if (state.auto === 'done') autoPlace();
      },
      shot: function () { return canvas.toDataURL('image/jpeg', 0.82); },
      redraw: draw
    };

    loadOverlay();
    return api;
  }

  window.SB_TRYON = { mount: mount };
})();
