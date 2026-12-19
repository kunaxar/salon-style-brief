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

    function autoPlace() {
      if (!state.base) return;
      getLandmarker().then(function (lm) {
        let res = null;
        try { res = lm.detect(state.base); } catch (e) { res = null; }
        let marks = res && res.faceLandmarks && res.faceLandmarks[0];
        let padded = null;
        if (!marks) {
          // second pass: pad the photo so a face near an edge has room to be found
          padded = document.createElement('canvas');
          const pad = Math.round(Math.max(state.base.width, state.base.height) * 0.18);
          padded.width = state.base.width + pad * 2;
          padded.height = state.base.height + pad * 2;
          const pg = padded.getContext('2d');
          pg.fillStyle = '#e9e4dc';
          pg.fillRect(0, 0, padded.width, padded.height);
          pg.drawImage(state.base, pad, pad);
          try { const r2 = lm.detect(padded); marks = r2 && r2.faceLandmarks && r2.faceLandmarks[0]; } catch (e) { marks = null; }
          if (marks) {
            const ow = state.base.width, oh = state.base.height;
            marks = marks.map(function (m) {
              return { x: (m.x * padded.width - pad) / ow, y: (m.y * padded.height - pad) / oh, z: m.z };
            });
          }
        }
        if (!marks) { state.auto = 'failed'; if (opts.onStatus) opts.onStatus('failed'); draw(); return; }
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
        if (opts.onStatus) opts.onStatus('done');
      }).catch(function () {
        state.auto = 'failed';
        if (opts.onStatus) opts.onStatus('failed');
        draw();
      });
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
