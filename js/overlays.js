/* Hair and beard shapes used for the manual preview.
   Drawn in a 300x300 box, sized for a face that fills the middle of the frame. */
(function () {
  const DARK = '#221913';
  const EDGE = 'rgba(0,0,0,.30)';
  const HL = 'rgba(255,255,255,.13)';
  const SH = 'rgba(0,0,0,.35)';

  /* one cap of hair: crown on top, hairline underneath, ends at the temples */
  function cap(o) {
    const w = o.w, x0 = 150 - w, x1 = 150 + w;
    return 'M' + x0 + ' ' + o.sideY +
      ' C' + x0 + ' ' + (o.top + 12) + ' ' + (150 - w * 0.62) + ' ' + (o.top - 10) + ' 150 ' + (o.top - 10) +
      ' C' + (150 + w * 0.62) + ' ' + (o.top - 10) + ' ' + x1 + ' ' + (o.top + 12) + ' ' + x1 + ' ' + o.sideY +
      ' C' + (x1 - 8) + ' ' + (o.sideY - 16) + ' ' + (x1 - 16) + ' ' + o.hlSide + ' ' + (x1 - w * 0.45) + ' ' + (o.hlSide - 6) +
      ' C' + (150 + w * 0.26) + ' ' + o.hl + ' ' + (150 - w * 0.26) + ' ' + o.hl + ' ' + (x0 + w * 0.45) + ' ' + (o.hlSide - 6) +
      ' C' + (x0 + 16) + ' ' + o.hlSide + ' ' + (x0 + 8) + ' ' + (o.sideY - 16) + ' ' + x0 + ' ' + o.sideY + 'Z';
  }

  function strands(o, n) {
    let s = '';
    for (let i = 0; i < n; i++) {
      const t = (i + 1) / (n + 1);
      const x = 150 - o.w * 0.6 + t * o.w * 1.2;
      s += '<path d="M' + (150 + (x - 150) * 0.45) + ' ' + (o.top + 4) +
        ' Q' + x + ' ' + (o.top + 24) + ' ' + (150 + (x - 150) * 0.9) + ' ' + (o.hl - 8) +
        '" stroke="' + HL + '" stroke-width="3" fill="none" stroke-linecap="round"/>';
    }
    return s;
  }

  function curls(list) {
    return list.map(function (c) {
      return '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="' + c[2] + '" fill="{{C}}"/>';
    }).join('');
  }

  const SHAPES = {
    crop: {
      body: '<path d="' + cap({ w: 66, top: 80, sideY: 158, hl: 134, hlSide: 116 }) + '" fill="{{C}}"/>' +
        strands({ w: 66, top: 80, sideY: 158, hl: 134, hlSide: 116 }, 5)
    },
    fade: {
      body: '<path d="' + cap({ w: 62, top: 74, sideY: 130, hl: 116, hlSide: 98 }) + '" fill="{{C}}"/>' +
        strands({ w: 62, top: 74, sideY: 130, hl: 116, hlSide: 98 }, 4)
    },
    sidepart: {
      body: '<path d="' + cap({ w: 68, top: 78, sideY: 160, hl: 128, hlSide: 112 }) + '" fill="{{C}}"/>' +
        '<path d="M128 86 Q132 108 129 126" stroke="' + SH + '" stroke-width="4" fill="none" stroke-linecap="round"/>' +
        strands({ w: 68, top: 78, sideY: 160, hl: 128, hlSide: 112 }, 4)
    },
    quiff: {
      body: '<path d="' + cap({ w: 64, top: 88, sideY: 148, hl: 120, hlSide: 104 }) + '" fill="{{C}}"/>' +
        '<path d="M108 100 C116 62 140 42 168 44 C194 46 208 64 210 92 C198 76 182 66 164 68 C140 70 120 84 108 100Z" fill="{{C}}"/>' +
        '<path d="M120 96 C130 70 146 58 166 56" stroke="' + HL + '" stroke-width="3" fill="none" stroke-linecap="round"/>' +
        strands({ w: 64, top: 88, sideY: 148, hl: 120, hlSide: 104 }, 3)
    },
    curlytop: {
      body: '<path d="' + cap({ w: 64, top: 80, sideY: 146, hl: 124, hlSide: 108 }) + '" fill="{{C}}"/>' +
        curls([[112, 86, 16], [138, 72, 18], [166, 70, 17], [190, 84, 15], [204, 104, 12], [100, 104, 12], [126, 58, 11], [152, 52, 12], [176, 58, 11]])
    },
    coily: {
      body: '<path d="' + cap({ w: 66, top: 76, sideY: 140, hl: 120, hlSide: 104 }) + '" fill="{{C}}"/>' +
        curls([[104, 80, 14], [124, 64, 14], [148, 56, 15], [172, 60, 14], [194, 76, 14], [98, 100, 12], [204, 98, 12], [136, 50, 11], [160, 48, 11], [184, 56, 11]])
    },
    curtain: {
      body: '<path d="' + cap({ w: 70, top: 78, sideY: 150, hl: 126, hlSide: 110 }) + '" fill="{{C}}"/>' +
        '<path d="M84 138 C74 180 76 216 86 244 C98 222 102 190 102 160 C102 148 98 138 94 130Z" fill="{{C}}"/>' +
        '<path d="M216 138 C226 180 224 216 214 244 C202 222 198 190 198 160 C198 148 202 138 206 130Z" fill="{{C}}"/>' +
        '<path d="M150 80 L150 120" stroke="' + SH + '" stroke-width="4" stroke-linecap="round"/>' +
        strands({ w: 70, top: 78, sideY: 150, hl: 126, hlSide: 110 }, 3)
    },
    long: {
      body: '<path d="' + cap({ w: 70, top: 76, sideY: 150, hl: 128, hlSide: 112 }) + '" fill="{{C}}"/>' +
        '<path d="M82 136 C70 190 72 240 80 274 C96 250 102 210 102 168 C102 154 98 144 92 134Z" fill="{{C}}"/>' +
        '<path d="M218 136 C230 190 228 240 220 274 C204 250 198 210 198 168 C198 154 202 144 208 134Z" fill="{{C}}"/>' +
        strands({ w: 70, top: 76, sideY: 150, hl: 128, hlSide: 112 }, 4)
    },
    boxed: {
      body: '<path d="M100 160 C98 200 112 232 130 246 C138 252 144 256 150 256 C156 256 162 252 170 246 C188 232 202 200 200 160 C196 186 182 198 166 203 C158 205 142 205 134 203 C118 198 104 186 100 160Z" fill="{{C}}"/>' +
        '<path d="M130 194 C138 188 162 188 170 194 C162 199 138 199 130 194Z" fill="{{C}}"/>'
    },
    full: {
      body: '<path d="M96 152 C94 198 110 234 130 250 C138 256 144 260 150 260 C156 260 162 256 170 250 C190 234 206 198 204 152 C200 182 184 196 166 202 C158 205 142 205 134 202 C116 196 100 182 96 152Z" fill="{{C}}"/>' +
        '<path d="M126 192 C136 185 164 185 174 192 C164 198 136 198 126 192Z" fill="{{C}}"/>' +
        '<path d="M120 222 C130 218 140 216 150 216 C160 216 170 218 180 222" stroke="' + HL + '" stroke-width="3" fill="none" stroke-linecap="round"/>'
    },
    stubble: {
      opacity: 0.62,
      body: '<path d="M100 158 C98 200 112 232 130 246 C138 252 144 256 150 256 C156 256 162 252 170 246 C188 232 202 200 200 158 C196 184 182 196 166 201 C158 203 142 203 134 201 C118 196 104 184 100 158Z" fill="{{C}}"/>' +
        '<path d="M128 192 C138 186 162 186 172 192 C162 197 138 197 128 192Z" fill="{{C}}"/>'
    },
    beardfade: {
      defs: '<linearGradient id="bf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{{C}}" stop-opacity=".08"/><stop offset=".5" stop-color="{{C}}" stop-opacity=".8"/><stop offset="1" stop-color="{{C}}"/></linearGradient>',
      body: '<path d="M98 150 C96 198 112 234 130 250 C138 256 144 260 150 260 C156 260 162 256 170 250 C190 234 206 198 204 150 C200 182 184 196 166 202 C158 205 142 205 134 202 C116 196 100 182 98 150Z" fill="url(#bf)"/>' +
        '<path d="M126 192 C136 185 164 185 174 192 C164 198 136 198 126 192Z" fill="{{C}}" fill-opacity=".85"/>'
    }
  };

  /* Line sketch: the cut's silhouette and parting drawn in the accent colour,
     with at most a very faint tint inside so it reads on dark and light hair. */
  const ACCENT = '#b04a2c';

  function sketchBody(body) {
    return body
      .split('{{C}}').join('rgba(176,74,44,.11)')
      .split('stroke="' + HL + '"').join('stroke="' + ACCENT + '"')
      .split('stroke="' + SH + '"').join('stroke="' + ACCENT + '"');
  }

  function svg(id, opts) {
    opts = opts || {};
    const shape = SHAPES[id] || SHAPES.crop;
    const opacity = shape.opacity ? ' opacity="' + shape.opacity + '"' : '';
    const body = sketchBody(shape.body);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" width="300" height="300">' +
      '<g' + opacity + ' fill="rgba(176,74,44,.11)" stroke="' + ACCENT + '" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round">' +
      body +
      '</g>' +
      '</svg>';
  }

  function dataURL(id, opts) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(id, opts));
  }

  function has(id) { return !!SHAPES[id]; }

  window.SB_OVERLAYS = { svg: svg, dataURL: dataURL, has: has, ids: Object.keys(SHAPES) };
})();
