/* Shareable cards (rendered on a canvas) and the share helpers. */
(function () {
  const D = window.SB_DATA;

  function loadImg(src) {
    return new Promise(function (res, rej) {
      const i = new Image();
      i.crossOrigin = 'anonymous';
      i.onload = function () { res(i); };
      i.onerror = rej;
      i.src = src;
    });
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCover(ctx, img, x, y, w, h) {
    const s = Math.max(w / img.width, h / img.height);
    const dw = img.width * s, dh = img.height * s;
    ctx.save();
    roundRect(ctx, x, y, w, h, 18);
    ctx.clip();
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    ctx.restore();
  }

  function wrap(ctx, text, maxW) {
    const words = String(text).split(' ');
    const lines = [];
    let line = '';
    words.forEach(function (w) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; }
      else line = t;
    });
    if (line) lines.push(line);
    return lines;
  }

  function para(ctx, text, x, y, maxW, lh, maxLines) {
    const lines = wrap(ctx, text, maxW);
    const shown = maxLines ? lines.slice(0, maxLines) : lines;
    shown.forEach(function (l, i) { ctx.fillText(l, x, y + i * lh); });
    return y + shown.length * lh;
  }

  function dateLabel(ts) {
    const d = new Date(ts);
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  }

  function timeLabel(ts) {
    const d = new Date(ts);
    return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  }

  /* side by side: your photo + the three references */
  async function compareCard(brief) {
    const W = 1080, H = 1080;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f7f3ec';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#17140f';
    ctx.font = '600 34px Georgia, serif';
    ctx.fillText(D.SALON.name, 64, 96);
    ctx.font = '400 26px -apple-system, system-ui, sans-serif';
    ctx.fillStyle = '#7a7165';
    ctx.fillText('Your preview and the references it was built from', 64, 140);

    const dirs = brief.dirs.map(D.style);
    const cells = [{ img: brief.shot || brief.selfie, label: 'You' }].concat(
      dirs.map(function (s) { return { img: s.img, label: s.name }; })
    );
    const gap = 16;
    const cw = (W - 128 - gap * 3) / 4;
    const ch = cw * 1.25;
    let x = 64;
    const y = 190;
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      ctx.fillStyle = '#e6ded1';
      roundRect(ctx, x, y, cw, ch, 18); ctx.fill();
      try {
        const img = await loadImg(cell.img);
        drawCover(ctx, img, x, y, cw, ch);
      } catch (e) { /* keep the placeholder */ }
      if (i === 0) {
        ctx.fillStyle = '#b04a2c';
        roundRect(ctx, x, y, cw, 46, 18); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '600 24px -apple-system, system-ui, sans-serif';
        ctx.fillText('You', x + 16, y + 32);
      }
      ctx.fillStyle = '#17140f';
      ctx.font = '600 24px -apple-system, system-ui, sans-serif';
      const label = wrap(ctx, cell.label, cw);
      label.slice(0, 2).forEach(function (l, li) { ctx.fillText(l, x, y + ch + 36 + li * 28); });
      x += cw + gap;
    }

    ctx.fillStyle = '#7a7165';
    ctx.font = '400 22px -apple-system, system-ui, sans-serif';
    ctx.fillText('Preview is approximate. The final result depends on hair texture and length.', 64, H - 72);
    return c.toDataURL('image/jpeg', 0.85);
  }

  /* the full brief as one shareable card */
  async function briefCard(brief) {
    const W = 1080;
    const dirsM = brief.dirs.map(D.style);
    const twM = W - 328 - 96;
    /* measure on a scratch context so the card is exactly as tall as its content */
    const scratch = document.createElement('canvas').getContext('2d');
    const sayFont = '400 24px -apple-system, system-ui, sans-serif';
    scratch.font = sayFont;
    const sayLinesM = dirsM.map(function (s) { return wrap(scratch, s.say, twM - 40); });
    scratch.font = '400 26px -apple-system, system-ui, sans-serif';
    const whyLinesM = dirsM.map(function (s) { return wrap(scratch, s.why, twM).slice(0, 3); });
    const blockHs = dirsM.map(function (s, i) {
      const sayH = 74 + sayLinesM[i].length * 32 + 16;
      return Math.max(430, 116 + whyLinesM[i].length * 36 + 12 + sayH + 24);
    });
    let H = 210 + blockHs.reduce(function (a, b) { return a + b + 22; }, 0) + 96;
    H = Math.max(1620, H);
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f7f3ec';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#17140f';
    ctx.font = '600 40px Georgia, serif';
    ctx.fillText(D.SALON.name, 64, 100);
    ctx.font = '400 26px -apple-system, system-ui, sans-serif';
    ctx.fillStyle = '#7a7165';
    ctx.fillText('Style brief · ' + dateLabel(brief.createdAt), 64, 144);

    let y = 210;
    const dirs = dirsM;
    const tw = twM;
    const sayLines = sayLinesM;
    for (let i = 0; i < dirs.length; i++) {
      const s = dirs[i];
      const sayH = 74 + sayLines[i].length * 32 + 16;
      const blockH = blockHs[i];
      ctx.fillStyle = '#ffffff';
      roundRect(ctx, 48, y - 26, W - 96, blockH, 28); ctx.fill();
      try {
        const img = await loadImg(s.img);
        drawCover(ctx, img, 76, y, 220, 275);
      } catch (e) {}
      const tx = 328;
      ctx.fillStyle = '#b04a2c';
      ctx.font = '700 22px -apple-system, system-ui, sans-serif';
      ctx.fillText('DIRECTION ' + (i + 1), tx, y + 24);
      ctx.fillStyle = '#17140f';
      ctx.font = '600 40px Georgia, serif';
      ctx.fillText(s.name, tx, y + 70);
      ctx.fillStyle = '#4a4238';
      ctx.font = '400 26px -apple-system, system-ui, sans-serif';
      const y2 = para(ctx, s.why, tx, y + 116, tw, 36, 3);
      ctx.fillStyle = '#f6e6df';
      roundRect(ctx, tx, y2 + 12, tw, sayH, 16); ctx.fill();
      ctx.fillStyle = '#8d3a22';
      ctx.font = '700 20px -apple-system, system-ui, sans-serif';
      ctx.fillText('SAY THIS TO THE BARBER', tx + 20, y2 + 46);
      ctx.fillStyle = '#3a2018';
      ctx.font = sayFont;
      para(ctx, s.say, tx + 20, y2 + 80, tw - 40, 32, sayLines[i].length);
      y += blockH + 22;
    }

    ctx.fillStyle = '#7a7165';
    ctx.font = '400 22px -apple-system, system-ui, sans-serif';
    ctx.fillText('Built from your answers at the counter · ' + D.SALON.area, 64, H - 56);
    return c.toDataURL('image/jpeg', 0.85);
  }

  /* before and after, for the customer and the salon portfolio */
  async function resultCard(brief) {
    const W = 1080, H = 1350;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#17140f';
    ctx.fillRect(0, 0, W, H);

    const half = (W - 3 * 40) / 2;
    const ph = half * 1.25;
    const py = 300;
    try {
      const b = await loadImg(brief.before);
      drawCover(ctx, b, 40, py, half, ph);
      const a = await loadImg(brief.after);
      drawCover(ctx, a, 40 + half + 40, py, half, ph);
    } catch (e) {}

    ctx.fillStyle = '#f7f3ec';
    ctx.font = '400 24px -apple-system, system-ui, sans-serif';
    ctx.fillText('BEFORE', 40, py - 24);
    ctx.fillText('AFTER', 40 + half + 40, py - 24);

    ctx.fillStyle = '#f7f3ec';
    ctx.font = '600 56px Georgia, serif';
    ctx.fillText(D.SALON.name, 40, 130);
    ctx.fillStyle = '#c9bcab';
    ctx.font = '400 28px -apple-system, system-ui, sans-serif';
    const s = D.style(brief.dirs[0]);
    ctx.fillText(s.name + ' · ' + dateLabel(brief.createdAt), 40, 178);
    ctx.font = '400 26px -apple-system, system-ui, sans-serif';
    para(ctx, 'Cut and finished at ' + D.SALON.name + ', ' + D.SALON.area, 40, 232, W - 80, 34, 1);

    ctx.fillStyle = '#c9bcab';
    ctx.font = '400 24px -apple-system, system-ui, sans-serif';
    ctx.fillText('Style brief card', 40, H - 56);
    return c.toDataURL('image/jpeg', 0.85);
  }

  function whatsapp(text) {
    const url = 'https://wa.me/?text=' + encodeURIComponent(text);
    window.open(url, '_blank');
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e2) {}
      document.body.removeChild(ta);
      return true;
    }
  }

  function download(dataUrl, name) {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function nativeShare(text, dataUrl) {
    try {
      if (dataUrl && navigator.canShare) {
        const blob = await (await fetch(dataUrl)).blob();
        const file = new File([blob], 'style-brief.jpg', { type: 'image/jpeg' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], text: text });
          return true;
        }
      }
      if (navigator.share) { await navigator.share({ text: text }); return true; }
    } catch (e) { return false; }
    return false;
  }

  window.SB_SHARE = {
    compareCard: compareCard,
    briefCard: briefCard,
    resultCard: resultCard,
    whatsapp: whatsapp,
    copy: copy,
    download: download,
    nativeShare: nativeShare,
    timeLabel: timeLabel,
    dateLabel: dateLabel
  };
})();
