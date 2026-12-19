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
  async function apply(photo, size, opts) {
    opts = opts || {};
    const mask = await maskFor(photo, size);
    if (mask.coverage < 0.004) { const e = new Error('no hair found'); e.code = 'NO_HAIR'; throw e; }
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
    const tex = strands(size, size, color, opts.seed || 11);
    const layer = document.createElement('canvas');
    layer.width = size; layer.height = size;
    const lg = layer.getContext('2d');
    // paint out the old hair first so it does not fight the new colour
    lg.fillStyle = 'rgba(0,0,0,.32)';
    lg.fillRect(0, 0, size, size);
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

  window.SB_HAIR = { apply: apply, maskFor: maskFor };
})();
