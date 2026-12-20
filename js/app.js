/* App shell: state, routing and every screen. */
(function () {
  const D = window.SB_DATA;
  const SH = window.SB_SHARE;
  const app = document.getElementById('app');
  const toastEl = document.getElementById('toast');
  const KEY = 'sb.v1';
  const DRAFT_KEY = 'sb.draft';

  /* ---------------- state ---------------- */
  let store = load();
  let draft = loadDraft();
  let tryon = null;
  let reading = false;

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const s = JSON.parse(raw);
        s.briefs = s.briefs || [];
        s.customers = s.customers || [];
        /* older saved briefs have no customer: give each its own record so history stays separate */
        let maxNo = 0;
        s.customers.forEach(function (c) { if (c.no > maxNo) maxNo = c.no; });
        s.briefs.forEach(function (b) {
          if (b.customerId) return;
          const c = { id: 'c' + Math.random().toString(36).slice(2, 7), no: ++maxNo, name: '', createdAt: b.createdAt };
          s.customers.push(c);
          b.customerId = c.id;
        });
        return s;
      }
    } catch (e) {}
    return { briefs: [], seeded: false, customers: [], me: null };
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); }
    catch (e) { toast('This phone is out of storage. Remove a saved photo and try again.'); }
  }
  function loadDraft() {
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return null;
  }
  function saveDraft() {
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch (e) {}
  }
  function clearDraft() {
    draft = null;
    try { sessionStorage.removeItem(DRAFT_KEY); } catch (e) {}
  }
  function uid() { return 'b' + Math.random().toString(36).slice(2, 8); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(function () { toastEl.classList.remove('on'); }, 2400);
  }

  /* ---------------- recommendations ---------------- */
  function scoreStyle(s, a) {
    let n = 0;
    if (s.faces && s.faces.indexOf(a.face) > -1) n += 3;
    if (s.hair && s.hair.indexOf(a.hair) > -1) n += 2;
    if (s.cgrey && a.cgrey && s.cgrey.indexOf(a.cgrey) > -1) n += 3;
    if (s.chist && a.chist && s.chist.indexOf(a.chist) > -1) n += 1;
    if (s.ctarget && a.ctarget && s.ctarget.indexOf(a.ctarget) > -1) n += 2;
    if (s.blen) { if (s.blen.indexOf(a.blen) > -1) n += 3; else n -= 2; }
    if (s.grow && a.grow && s.grow.indexOf(a.grow) > -1) n += 2;
    if (s.line && a.line && s.line.indexOf(a.line) > -1) n += 2;
    if (s.len && s.len.indexOf(a.len) > -1) n += 2; else if (s.len && a.len) n -= 3;
    if (s.time && s.time.indexOf(a.time) > -1) n += 2;
    (a.dislikes || []).forEach(function (d) {
      if (s.tags && s.tags[d]) n -= s.tags[d];
    });
    return n;
  }

  /* A direction has to be possible for the hair the customer actually has. Length and
     styling time are hard filters, not points: a Short head must never be handed Long
     layers. If that leaves fewer than three, the brief says so instead of padding. */
  function fitsHair(s, a) {
    if (a.ctarget && s.ctarget && s.ctarget.indexOf(a.ctarget) === -1) return false;
    if (a.cgrey && s.cgrey && a.cgrey === 'none' && s.cgrey.indexOf('none') === -1) return false;
    if (a.hair && s.hair && s.hair.indexOf(a.hair) === -1) return false;
    if (a.blen && s.blen && s.blen.indexOf(a.blen) === -1) return false;
    if (a.len && s.len && s.len.indexOf(a.len) === -1) return false;
    if (a.time && s.time && s.time.indexOf(a.time) === -1) return false;
    return true;
  }

  function recommend(a, service) {
    const all = D.stylesFor(service);
    const fitting = all.filter(function (s) { return fitsHair(s, a); });
    const usable = fitting.length ? fitting : all;
    const pool = usable.map(function (s) { return { s: s, n: scoreStyle(s, a) }; });
    pool.sort(function (x, y) { return y.n - x.n; });
    const picks = [pool[0]];
    const otherFam = pool.filter(function (p) { return p.s.family !== pool[0].s.family; });
    if (otherFam.length) picks.push(otherFam[0]);
    for (let i = 1; i < pool.length && picks.length < 3; i++) {
      if (picks.indexOf(pool[i]) === -1) picks.push(pool[i]);
    }
    return picks.slice(0, 3).map(function (p) { return p.s; });
  }

  /* ---------------- demo content ---------------- */
  function ago(mins) { return Date.now() - mins * 60000; }
  function atToday(h, m, dayOffset) {
    const d = new Date();
    d.setDate(d.getDate() + (dayOffset || 0));
    d.setHours(h, m, 0, 0);
    return d.getTime();
  }

  function makeBrief(o) {
    const dirs = o.dirs || recommend(o.answers, o.service).map(function (s) { return s.id; });
    return {
      id: o.id || uid(),
      createdAt: o.createdAt || Date.now(),
      service: o.service,
      answers: o.answers,
      refs: o.refs || [],
      selfie: o.selfie || null,
      shot: o.shot || null,
      dirs: dirs,
      status: o.status || 'new',
      before: o.before || null,
      after: o.after || null,
      resultNote: o.resultNote || '',
      demo: !!o.demo,
      customerId: o.customerId || null,
      code: o.code || null
    };
  }

  /* ---------------- customers ---------------- */
  function customerById(id) {
    return (store.customers || []).filter(function (c) { return c.id === id; })[0] || null;
  }
  function nextNo() {
    let n = 0;
    (store.customers || []).forEach(function (c) { if (c.no > n) n = c.no; });
    return n + 1;
  }
  function addCustomer(name) {
    store.customers = store.customers || [];
    const c = { id: 'c' + Math.random().toString(36).slice(2, 7), no: nextNo(), name: name || '', createdAt: Date.now() };
    store.customers.push(c);
    return c;
  }
  function myCustomerId() {
    if (!store.me) {
      const c = addCustomer('');
      store.me = { customerId: c.id };
      save();
    }
    return store.me.customerId;
  }
  function customerLabel(id) {
    const c = customerById(id);
    if (c && c.name) return c.name;
    if (c && c.no) return 'Customer ' + c.no;
    return 'Customer';
  }
  function customerGroups() {
    const map = {};
    store.briefs.forEach(function (b) {
      const cid = b.customerId || 'anon';
      if (!map[cid]) map[cid] = { id: cid, visits: [], last: 0 };
      map[cid].visits.push(b);
    });
    const list = Object.keys(map).map(function (k) { return map[k]; });
    list.forEach(function (g) {
      g.visits.sort(function (a, b) { return b.createdAt - a.createdAt; });
      g.last = g.visits[0].createdAt;
      g.name = customerLabel(g.id);
    });
    list.sort(function (a, b) { return b.last - a.last; });
    return list;
  }

  function seed() {
    if (store.seeded) return;
    store.seeded = true;
    const a1 = { len: 'medium', hair: 'wavy', face: 'round', time: '2to5', dislikes: ['sidesPuffy', 'frontEyes'], note: 'Nothing too sharp on the sides.' };
    const a2 = { len: 'short', hair: 'straight', face: 'oval', time: 'under2', dislikes: ['fadeUneven'], note: '' };
    const a3 = { len: 'short', hair: 'curly', face: 'square', time: '2to5', dislikes: ['flat'], note: '' };
    const a4 = { len: 'medium', hair: 'straight', face: 'long', time: '5to15', dislikes: ['nothing'], note: 'Wedding on Sunday.' };
    const a5 = { len: 'short', hair: 'wavy', face: 'oval', time: '2to5', dislikes: ['nothing'], note: '' };

    store.customers = [
      { id: 'c1', no: 1, name: 'Aarav M.', createdAt: ago(60 * 24 * 22) },
      { id: 'c2', no: 2, name: '', createdAt: ago(60 * 24 * 9) },
      { id: 'c3', no: 3, name: 'Nikhil', createdAt: ago(60 * 24 * 41) },
      { id: 'c4', no: 4, name: '', createdAt: ago(60 * 24 * 30) },
      { id: 'c5', no: 5, name: 'Sameer K.', createdAt: ago(60 * 24 * 12) }
    ];
    store.briefs = [
      /* today */
      makeBrief({ customerId: 'c1', service: 'haircut', answers: a1, refs: ['curtain', 'quiff'], createdAt: ago(75), status: 'new', demo: true, selfie: 'img/r1-b.jpg' }),
      makeBrief({ customerId: 'c2', service: 'beard', answers: a2, refs: ['boxed'], createdAt: ago(140), status: 'seen', demo: true, selfie: 'img/r2-b.jpg' }),
      makeBrief({ customerId: 'c3', service: 'haircut', answers: a3, refs: ['curlytop'], createdAt: ago(25), status: 'new', demo: true, selfie: 'img/r3-b.jpg' }),
      /* earlier visits */
      makeBrief({ customerId: 'c3', service: 'haircut', answers: a5, refs: ['crop'], createdAt: ago(60*24*41 + 40), status: 'done', demo: true, before: 'img/r3-b.jpg', after: 'img/crop.jpg', resultNote: 'Crop on top, tapered sides, beard lined.' }),
      makeBrief({ customerId: 'c4', service: 'haircut', answers: a4, refs: ['curtain'], createdAt: ago(60*24 + 180), status: 'done', demo: true, before: 'img/r4-b.jpg', after: 'img/curtain.jpg', resultNote: 'Curtain with a middle part, ends layered.' }),
      makeBrief({ customerId: 'c4', service: 'haircut', answers: a1, refs: ['quiff'], createdAt: ago(60*24*30 + 60), status: 'done', demo: true, selfie: 'img/r4-b.jpg' }),
      makeBrief({ customerId: 'c5', service: 'haircut', answers: a3, refs: ['curlytop'], createdAt: ago(60*24*2 + 30), status: 'done', demo: true, before: 'img/r2-b.jpg', after: 'img/curlytop.jpg', resultNote: 'Low fade, curls shaped dry.' }),
      makeBrief({ customerId: 'c5', service: 'haircut', answers: a2, refs: ['sidepart'], createdAt: ago(60*24*12 + 90), status: 'done', demo: true, selfie: 'img/r1-b.jpg' })
    ];
    save();
  }

  /* ---------------- shared links ---------------- */
  function encodeBrief(b) {
    /* The link carries only what the barber needs for the cut. Notes, the customer
       record and its number stay out of it. A name goes in only if the customer
       typed one for the link themselves. */
    const compact = {
      v: 1, s: b.service, d: b.dirs,
      a: [b.answers.len, b.answers.hair, b.answers.face, b.answers.time, b.answers.dislikes || []]
    };
    if (b.refs && b.refs.length) compact.r = b.refs;
    if (b.createdAt) compact.t = b.createdAt;
    const nm = (b.shareName || '').trim();
    if (nm) compact.nm = nm.slice(0, 30);
    const json = JSON.stringify(compact);
    return btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decodeBrief(code) {
    try {
      const b64 = code.replace(/-/g, '+').replace(/_/g, '/');
      const json = decodeURIComponent(escape(atob(b64)));
      const c = JSON.parse(json);
      if (!c || !c.s) return null;
      const ans = Array.isArray(c.a)
        ? { len: c.a[0], hair: c.a[1], face: c.a[2], time: c.a[3], dislikes: c.a[4] || [], note: '' }
        : { len: c.a.len, hair: c.a.hair, face: c.a.face, time: c.a.time, dislikes: c.a.dislikes || [], note: '' };
      return makeBrief({
        service: c.s,
        answers: ans,
        shareName: c.nm || '',
        dirs: c.d, refs: c.r || [], createdAt: c.t || Date.now(), code: code, demo: false,
        customerId: c.c || null
      });
      if (c.c && !customerById(c.c)) {
        store.customers = store.customers || [];
        store.customers.push({ id: c.c, no: c.no || nextNo(), name: c.nm || '', createdAt: c.t || Date.now() });
      }
    } catch (e) { return null; }
  }
  function qrSVG(text, label) {
    const q = window.SB_QR && window.SB_QR.encode(text);
    if (!q) return '';
    let d = '';
    for (let y = 0; y < q.size; y++) {
      for (let x = 0; x < q.size; x++) {
        if (q.modules[y][x]) d += 'M' + x + ' ' + y + 'h1v1h-1z';
      }
    }
    return '<svg class="qr" viewBox="0 0 ' + q.size + ' ' + q.size + '" role="img" aria-label="' + esc(label || 'QR code') + '"' +
      ' shape-rendering="crispEdges" style="width:100%;height:auto;display:block">' +
      '<rect width="' + q.size + '" height="' + q.size + '" fill="#fff"/>' +
      '<path d="' + d + '" fill="#17140f"/></svg>';
  }
  function briefLink(b) {
    const base = location.origin + location.pathname;
    return base + '#/b/' + (b.code || encodeBrief(b));
  }
  function briefText(b) {
    const s = D.style(b.dirs[0]);
    const lines = [];
    lines.push('Style brief for ' + D.SALON.name);
    lines.push('');
    lines.push('Service: ' + serviceName(b.service));
    lines.push('Hair: ' + labelOf(D.LENGTHS, b.answers.len) + ', ' + labelOf(D.HAIR_TYPES, b.answers.hair));
    lines.push('Face: ' + labelOf(D.FACES, b.answers.face) + ' · Morning styling: ' + labelOf(D.TIMES, b.answers.time));
    lines.push('');
    b.dirs.forEach(function (id, i) {
      const st = D.style(id);
      lines.push((i + 1) + '. ' + st.name);
      lines.push('   Say: ' + st.say);
    });
    if (b.answers.note) lines.push('', 'Note: ' + b.answers.note);
    lines.push('', 'Open the brief: ' + briefLink(b));
    return lines.join('\n');
  }

  /* ---------------- helpers ---------------- */
  function labelOf(list, id) {
    const f = list.filter(function (x) { return x.id === id; })[0];
    return f ? f.label : '';
  }
  function serviceName(id) {
    const s = D.SERVICES.filter(function (x) { return x.id === id; })[0];
    return s ? s.name : id;
  }
  function briefById(id) {
    return store.briefs.filter(function (b) { return b.id === id; })[0];
  }
  function isToday(ts) {
    const d = new Date(ts), n = new Date();
    return d.getDate() === n.getDate() && d.getMonth() === n.getMonth() && d.getFullYear() === n.getFullYear();
  }
  function summaryOf(b) {
    return [labelOf(D.LENGTHS, b.answers.len), labelOf(D.HAIR_TYPES, b.answers.hair), labelOf(D.FACES, b.answers.face)]
      .filter(Boolean).join(' · ');
  }
  function refImg(ref, uploads) {
    if (!ref) return '';
    if (ref.indexOf('upload:') === 0) {
      const i = parseInt(ref.split(':')[1], 10);
      const list = uploads || (draft && draft.uploads) || [];
      return list[i] || '';
    }
    const st = D.style(ref);
    return st ? st.img : '';
  }
  function thumbOf(b) {
    if (b.shot) return b.shot;
    if (b.refs && b.refs.length) return refImg(b.refs[0], b.uploads);
    return D.style(b.dirs[0]).img;
  }
  function downscale(file, maxSide) {
    return new Promise(function (res, rej) {
      const fr = new FileReader();
      fr.onload = function () {
        const img = new Image();
        img.onload = function () {
          const s = Math.min(1, maxSide / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * s);
          c.height = Math.round(img.height * s);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          res(c.toDataURL('image/jpeg', 0.78));
        };
        img.onerror = rej;
        img.src = fr.result;
      };
      fr.onerror = rej;
      fr.readAsDataURL(file);
    });
  }

  /* ---------------- shell ---------------- */
  function header(o) {
    o = o || {};
    const n = o.steps || 5;
    const dots = o.step ? '<div class="progress">' + Array.apply(null, Array(n)).map(function (_, i) {
      return '<i class="' + (i === o.step ? 'on' : (i < o.step ? 'done' : '')) + '"></i>';
    }).join('') + '</div>' : '';
    return '<div class="topbar">' +
      (o.back === false ? '<div class="spacer"></div>' : '<button class="back" data-act="back" aria-label="Back"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3L5 8l5 5"/></svg></button>') +
      '<div class="title">' + esc(o.title === undefined ? D.SALON.name : o.title) + '</div>' +
      (o.title ? '<button class="linkbtn" style="font-size:12px;opacity:.75;padding:0 8px" data-act="lang">' + (window.SB_LANG && window.SB_LANG.lang === 'hi' ? 'EN' : 'हिं') + '</button>' : '') +
      (dots || '<div class="spacer"></div>') +
      '</div>';
  }

  function screen(inner, o) {
    o = o || {};
    app.innerHTML = header(o) + '<div class="screen">' + inner + '</div>';
    window.scrollTo(0, 0);
  }

  /* ---------------- views ---------------- */
  /* A review list of every screen, reachable only by typing #/all.
     Deliberately not linked from anywhere a customer or a barber can see. */
  function viewAll() {
    const rows = [
      ['/', 'Welcome'],
      ['/service', 'Pick a service'],
      ['/photo', 'Photo or gallery'],
      ['/cam', 'Camera with live checks'],
      ['/read', 'What the photo shows'],
      ['/q/0', 'Question 1'],
      ['/q/1', 'Question 2'],
      ['/q/2', 'Question 3'],
      ['/q/3', 'What you did not like'],
      ['/note', 'Anything else'],
      ['/photos', 'Reference photos'],
      ['/tryon', 'Your photo beside the style'],
      ['/making', 'Building the brief'],
      ['/brief', 'The brief'],
      ['/barber', 'Barber: today'],
      ['/barber/customer/c1', 'Barber: one customer'],
      ['/portfolio', 'Barber: portfolio'],
      ['/b/demo', 'Shared brief link']
    ];
    screen(
      '<div class="block">' +
        '<h2 class="display">Every screen</h2>' +
        '<p class="lede">For review only. Nothing in the product links here.</p>' +
        '<div style="margin-top:14px">' + rows.map(function (r) {
          return '<button class="opt" style="width:100%;text-align:left;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center" data-act="nav" data-to="' + r[0] + '">' +
            '<span class="lbl" style="margin:0">' + r[1] + '</span><span class="sub" style="margin:0">' + r[0] + '</span></button>';
        }).join('') + '</div>' +
      '</div>',
      { title: 'All screens' }
    );
  }

  function viewWelcome() {
    screen(
      '<div class="welcome">' +
        '<div class="brandmark"><div class="dot">F</div><div class="who"><b>' + D.SALON.name + '</b>' + D.SALON.area + '</div></div>' +
        '<h1 class="display">Say it once,<br>before the chair.</h1>' +
        '<p class="lede">One photo, two quick questions. You get a style brief with three directions, the words to say to the barber, and a preview on your own photo.</p>' +
      '</div>' +
      '<div class="hero-art"><img src="img/salon.jpg" alt="At the chair"></div>' +
      '<div class="block">' +
        '<div class="steps">' +
          '<div class="step"><div class="n">1</div><div><div class="t">One photo</div><div class="d">We read your hair and face from it.</div></div></div>' +
          '<div class="step"><div class="n">2</div><div><div class="t">See it on you</div><div class="d">Your photo, with the cut placed on it.</div></div></div>' +
          '<div class="step"><div class="n">3</div><div><div class="t">Share with the barber</div><div class="d">A brief with the exact words to use.</div></div></div>' +
        '</div>' +
      '</div>' +
      '<div class="grow"></div>' +
      '<div class="footer-actions">' +
        '<button class="btn accent" data-act="nav" data-to="/service">Start my brief</button>' +
        '<div class="small center" style="margin-top:2px">About two minutes · no sign-in</div>' +
        '<button class="linkbtn" style="font-size:13px;opacity:.8" data-act="lang">' +
          (window.SB_LANG && window.SB_LANG.lang === 'hi' ? 'Read the say-lines in English' : 'Say-lines in Hinglish (हिंदी)') + '</button>' +
        '<button class="linkbtn" data-act="nav" data-to="/barber">I am the barber</button>' +
      '</div>',
      { back: false, title: '' }
    );
  }

  function viewService() {
    screen(
      '<div class="block">' +
        '<h2 class="display">What are you here for?</h2>' +
        '<p class="lede">One service at a time. You can do another brief after.</p>' +
        '<div class="opts">' +
          D.SERVICES.map(function (s) {
            return '<button class="opt" data-act="service" data-id="' + s.id + '">' +
              '<div class="art">' + s.art + '</div>' +
              '<div class="lbl">' + s.name + '</div><div class="sub">' + s.sub + '</div></button>';
          }).join('') +
        '</div>' +
      '</div>',
      { title: 'Service', step: 0 }
    );
  }

  const CAM_ART = '<svg viewBox="0 0 48 48" width="42" height="42" fill="none" stroke="#17140f" stroke-width="2"><rect x="6" y="14" width="36" height="26" rx="6"/><circle cx="24" cy="27" r="8"/><path d="M17 14l3-5h8l3 5"/></svg>';
  const GAL_ART = '<svg viewBox="0 0 48 48" width="42" height="42" fill="none" stroke="#17140f" stroke-width="2"><rect x="6" y="10" width="36" height="28" rx="5"/><path d="M6 30l9-8 8 7 6-5 13 11"/><circle cx="32" cy="19" r="3"/></svg>';
  const INFO_ART = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="8" cy="8" r="6.5"/><path d="M8 7v4M8 5.2v.1" stroke-linecap="round"/></svg>';

  /* ---------------- camera with live guidance ---------------- */
  let camStream = null, camTimer = null, camBusy = false;

  function stopCam() {
    if (camTimer) { clearInterval(camTimer); camTimer = null; }
    if (camStream) {
      camStream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
      camStream = null;
    }
  }

  function camRead(video) {
    const w = 240, h = 320;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.drawImage(video, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data;
    let sum = 0, n = 0;
    for (let y = Math.round(h * 0.2); y < h * 0.8; y += 2) {
      for (let x = Math.round(w * 0.25); x < w * 0.75; x += 2) {
        const i = (y * w + x) * 4;
        sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        n++;
      }
    }
    return { brightness: n ? sum / n : 0, canvas: c };
  }

  function camState(m) {
    if (!m) return { ok: false, text: 'Starting the camera…', tone: '' };
    if (m.brightness < 70) return { ok: false, text: 'Too dark. Move towards the light, or face the window.', tone: 'bad' };
    if (m.brightness > 215) return { ok: false, text: 'Too bright. Step out of the direct light.', tone: 'bad' };
    if (m.faceW && m.faceW < 0.18) return { ok: false, text: 'Move a little closer so your head fills the frame.', tone: 'warn' };
    if (m.faceW && m.faceW > 0.72) return { ok: false, text: 'A little further back, so your whole head is in frame.', tone: 'warn' };
    if (m.tilt !== null && Math.abs(m.tilt) > 7) return { ok: false, text: 'Keep your head level.', tone: 'warn' };
    return { ok: true, text: 'Good to shoot.', tone: 'good' };
  }

  function viewCam() {
    if (!draft) return go('/');
    screen(
      '<div class="block" style="padding-bottom:8px">' +
        '<h2 class="display">Line your face up</h2>' +
        '<p class="lede">Stand near a window so the light is on your face, and keep your whole head in the frame.</p>' +
        '<div style="margin-top:14px;border-radius:18px;overflow:hidden;background:#111">' +
          '<video id="cam" playsinline muted autoplay style="width:100%;aspect-ratio:3/4;object-fit:cover;display:block"></video></div>' +
        '<p id="camstate" style="margin-top:10px;font-size:14px;line-height:1.4;text-align:center;color:var(--muted)">Starting the camera…</p>' +
        '<p class="tiny center" style="opacity:.75">The check is advice. You can shoot anyway.</p>' +
      '</div>' +
      '<div class="grow"></div>' +
      '<div class="footer-actions">' +
        '<button class="btn accent" data-act="cam-shoot">Take the photo</button>' +
        '<button class="linkbtn" data-act="cam-gallery">Use a photo from my gallery</button>' +
      '</div>',
      { title: 'Your photo', step: 0, steps: 3 }
    );
    const video = document.getElementById('cam');
    const stateEl = document.getElementById('camstate');
    const paint = function (st) {
      if (!stateEl) return;
      stateEl.textContent = st.text;
      stateEl.style.color = st.tone === 'good' ? '#2f7d32' : (st.tone === 'bad' ? '#b3261e' : (st.tone === 'warn' ? '#8a5a00' : 'var(--muted)'));
    };
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      paint({ ok: false, text: 'This browser cannot open the camera here. Use a photo from your gallery.', tone: 'bad' });
      return;
    }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 } }, audio: false })
      .then(function (stream) {
        camStream = stream;
        if (video) { video.srcObject = stream; video.play().catch(function () {}); }
        let tick = 0, last = null;
        camTimer = setInterval(function () {
          if (!video || !video.videoWidth) return;
          const m = camRead(video);
          last = { brightness: m.brightness, faceW: last ? last.faceW : null, tilt: last ? last.tilt : null };
          tick++;
          if (tick % 4 === 0 && !camBusy && window.SB_READ && window.SB_READ.landmarks) {
            camBusy = true;
            window.SB_READ.landmarks(m.canvas).then(function (lm) {
              if (lm && lm[33] && lm[263]) {
                const dx = lm[263].x - lm[33].x, dy = lm[263].y - lm[33].y;
                last.tilt = Math.atan2(dy, dx) * 180 / Math.PI;
                last.faceW = Math.abs(dx);
              } else { last.tilt = null; last.faceW = null; }
            }).catch(function () {}).then(function () { camBusy = false; });
          }
          paint(camState(last));
        }, 500);
      })
      .catch(function () {
        paint({ ok: false, text: 'The camera did not open. Use a photo from your gallery.', tone: 'bad' });
      });
  }

  function viewPhoto() {
    if (!draft) return go('/');
    screen(
      '<div class="block">' +
        '<h2 class="display">' + (draft.service === 'beard' ? 'One photo, then the beard'
          : (draft.service === 'colour' ? 'One photo, then the colour' : 'One photo, three answers')) + '</h2>' +
        '<p class="lede">' + (draft.service === 'beard'
          ? 'Take a photo of your head and shoulders, facing the light. It goes into your brief so the barber sees the beard he is working with.'
          : (draft.service === 'colour'
            ? 'Take a photo of your head and shoulders, facing the light. It goes into your brief so the barber sees the hair he is colouring.'
            : 'Take a photo of your head and shoulders, facing the light. We read your hair length, how it sits, and your face shape, so you skip three questions.')) + '</p>' +
        '<p class="tiny" style="margin-top:8px">Stand near a window so the light is on your face, and keep your whole head in the frame.</p>' +
        '<div class="opts two" style="margin-top:16px">' +
          '<button class="opt" data-act="read-photo" data-mode="camera"><div class="art" style="min-height:64px">' + CAM_ART + '</div>' +
            '<div class="lbl">Take a photo</div><div class="sub">Front camera</div></button>' +
          '<button class="opt" data-act="read-photo" data-mode="gallery"><div class="art" style="min-height:64px">' + GAL_ART + '</div>' +
            '<div class="lbl">From gallery</div><div class="sub">A photo you already have</div></button>' +
        '</div>' +
        '<div class="notice" style="margin-top:14px">' + INFO_ART +
          '<div>The photo stays on this phone. It is used to read your hair, and later to show a cut on you.</div></div>' +
      '</div>' +
      '<div class="grow"></div>' +
      '<div class="footer-actions">' +
        '<button class="linkbtn" data-act="read-manual">Skip, I will answer instead</button>' +
      '</div>',
      { title: 'Your photo', step: 0, steps: 3 }
    );
  }

  function viewRead() {
    if (!draft) return go('/');
    const r = draft.read;
    const bRead = (r && r.beard && r.beard.ok) ? r.beard : null;
    const rows = draft.service === 'beard'
      ? [{ key: 'blen', label: 'Beard length', list: D.BEARD_LENGTHS, from: 'pick',
           note: bRead ? 'The photo suggests ' + ((D.BEARD_LENGTHS.filter(function (o) { return o.id === bRead.level; })[0] || {}).label || 'nothing') + '. It is a guess from one photo, so pick what is true.'
                       : 'One photo cannot settle this. Pick the closest.' }]
      : [
        { key: 'len', label: 'Length', list: D.LENGTHS, from: 'pick', note: (r && r.lenReason === 'mixed'
          ? 'The photo gives a mixed read on the length. Pick the closest.'
          : 'The hair was hard to see in this photo. Pick the closest.') },
        { key: 'hair', label: 'Hair', list: D.HAIR_TYPES, from: 'pick', note: 'One photo cannot tell this for sure. Pick the closest.' },
        { key: 'face', label: 'Face shape', list: D.FACES, from: 'pick', note: 'One photo cannot tell this for sure. Pick the closest.' }
      ];
    const missing = rows.filter(function (x) { return !draft.answers[x.key]; }).length;
    const fail = draft.readFail;
    screen(
      '<div class="block">' +
        '<h2 class="display">' + (fail ? 'We could not read that photo' : (r ? 'What your photo shows' : 'Reading your photo')) + '</h2>' +
        '<p class="lede">' + (draft.service === 'beard' && r
          ? 'This is what the photo suggests for your beard. Pick what is true; the brief uses your answer, not the guess.'
          : (fail
          ? 'Your face was not clear enough to read. Take another with your whole head in frame, or answer the three questions yourself.'
          : (r ? (draft.answers.len
              ? 'Length comes from the photo. Face shape and hair are close calls on a phone photo, so pick those.'
              : 'The photo could not settle the length, so pick it below. Face shape and hair are picks too, with the photo\'s guess listed first.')
            : 'Finding your face and your hair. This takes a few seconds.'))) + '</p>' +
        (draft.readShot ? '<div class="readshot"><img src="' + draft.readShot + '" alt="">' + (r || fail ? '' : '<span class="readspin"></span>') + '</div>' : '') +
        (r ? '<div class="readlist">' + rows.map(function (x) {
          const cur = draft.answers[x.key];
          const on = draft.readEdit === x.key;
          return '<div class="readrow' + (on ? ' open' : '') + '">' +
            '<div class="rl">' + x.label + '</div>' +
            '<button class="rv" data-act="read-edit" data-key="' + x.key + '">' + (cur ? labelOf(x.list, cur) : 'Set it') +
              '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 3l5 5-5 5"/></svg></button>' +
            (on ? '<div class="chips readpick">' + orderByGuess(x).map(function (o) {
              return '<button class="chip ' + (cur === o.id ? 'sel' : '') + '" data-act="read-set" data-key="' + x.key + '" data-id="' + o.id + '">' + o.label + '</button>';
            }).join('') + '</div>' + (x.note ? '<p class="tiny readnote">' + x.note + '</p>' : '') : '') +
          '</div>';
        }).join('') + '</div>' : '') +
        (r && !missing ? '<p class="tiny" style="margin-top:10px">Read from your photo. You can still change any of it.</p>' : '') +
      '</div>' +
      '<div class="grow"></div>' +
      '<div class="footer-actions">' +
        (fail
          ? '<button class="btn accent" data-act="read-retake">Take another photo</button>' +
            '<button class="linkbtn" data-act="read-manual">Answer the three questions</button>'
          : '<button class="btn accent" data-act="read-confirm">' + (missing ? 'Continue' : 'Looks right, continue') + '</button>' +
            '<button class="linkbtn" data-act="read-manual">Answer the questions myself</button>' +
            (r ? '<button class="linkbtn" data-act="read-retake">Use a different photo</button>' : '')) +
      '</div>',
      { title: 'Your photo', step: 0, steps: 3 }
    );
    if (!r && !fail && draft.selfie) runRead();
  }

  /* the photo's own guess only reorders the choices: it never picks one for the customer */
  function orderByGuess(row) {
    const guess = draft && draft.read
      ? (row.key === 'blen' ? (draft.read.beard && draft.read.beard.ok && draft.read.beard.confidence >= 0.5 ? draft.read.beard.level : null) : draft.read[row.key])
      : null;
    if (!guess) return row.list;
    const hit = row.list.filter(function (o) { return o.id === guess; });
    const rest = row.list.filter(function (o) { return o.id !== guess; });
    return hit.concat(rest);
  }

  function runRead() {
    if (reading || !draft || !draft.selfie) return;
    if (!window.SB_READ) { draft.readFail = 'NO_READER'; saveDraft(); render(); return; }
    reading = true;
    window.SB_READ.analyze(draft.selfie).then(function (res) {
      reading = false;
      if (!draft) return;
      if (!res || !res.ok) {
        draft.readFail = (res && res.reason) || 'FAIL';
        saveDraft();
        render();
        return;
      }
      if (res.len && (res.lenConfidence || 0) >= 0.5) draft.answers.len = res.len;
      else if (res.len) draft.readEdit = 'len';
      /* face shape and hair are only filled in when the reading is sure of itself;
         otherwise the customer picks, with the photo's guess listed first */
      if (res.face && (res.faceConfidence || 0) >= 0.6) draft.answers.face = res.face;
      if (res.hair && (res.hairConfidence || 0) >= 0.6) draft.answers.hair = res.hair;
      if (!draft.answers.len) draft.readEdit = 'len';
      else if (!draft.answers.face) draft.readEdit = 'face';
      else if (!draft.answers.hair) draft.readEdit = 'hair';
      draft.read = { len: res.len, hair: res.hair, face: res.face, beard: res.beard || null, coverage: res.coverage, lenConfidence: res.lenConfidence || 0, lenReason: res.lenReason || null,
                     faceConfidence: res.faceConfidence || 0, hairConfidence: res.hairConfidence || 0 };
      draft.readShot = res.preview || draft.readShot || null;
      draft.readFail = null;
      saveDraft();
      render();
    }).catch(function () {
      reading = false;
      if (!draft) return;
      draft.readFail = 'FAIL';
      saveDraft();
      render();
    });
  }

  /* The last question's chips, ordered by what the photo and the matching cuts say. */
  function suggestDislikes(read, service) {
    const out = [];
    const add = function (id) { if (id && out.indexOf(id) < 0) out.push(id); };
    if (!read) return out;
    if (read.hair === 'curly' || read.hair === 'coily') { add('sidesPuffy'); add('flat'); }
    if (read.len === 'medium' || read.len === 'long') add('frontEyes');
    if (read.len === 'buzz') add('tooShortTop');
    if (read.hair === 'straight' && read.len !== 'buzz') add('flat');
    try {
      const top = recommend({ len: read.len, hair: read.hair, face: read.face, time: 'whatever', dislikes: [] }, service || 'haircut')[0];
      if (top && top.tags) {
        Object.keys(top.tags).sort(function (a, b) { return top.tags[b] - top.tags[a]; }).forEach(add);
      }
    } catch (e) {}
    return out.slice(0, 3);
  }

  function qTitle(i) {
    const QS = (D.questionsFor ? D.questionsFor(draft && draft.service) : D.QUESTIONS);
    if (draft && draft.read) return 'Question ' + (i >= QS.length ? 2 : 1) + ' of 2';
    const n = QS.length + 1;
    return 'Question ' + Math.min(i + 1, n) + ' of ' + n;
  }

  function viewQuestion(i) {
    if (!draft) return go('/');
    const QS = (D.questionsFor ? D.questionsFor(draft.service) : D.QUESTIONS);
    if (i < QS.length) {
      const q = QS[i];
      /* the photo may put the beard-length guess first; it never picks the answer */
      const bRead = (draft.read && draft.read.beard && draft.read.beard.ok && draft.read.beard.confidence >= 0.5) ? draft.read.beard : null;
      const opts = (q.key === 'blen' && bRead)
        ? q.options.slice().sort(function (x, y) { return (y.id === bRead.level ? 1 : 0) - (x.id === bRead.level ? 1 : 0); })
        : q.options;
      const cols = q.cols === 3 ? 'three' : 'two';
      const cur = draft.answers[q.key];
      screen(
        '<div class="block">' +
          '<h2 class="display">' + q.title + '</h2>' +
          '<p class="lede">' + q.sub + '</p>' +
          (q.key === 'blen' && bRead ? '<p class="tiny" style="margin-top:6px;opacity:.8">The photo suggests ' + (D.BEARD_LENGTHS.filter(function (o) { return o.id === bRead.level; })[0] || {}).label + '. It is a guess from one photo, so pick what is true.</p>' : '') +
          '<div class="opts ' + cols + '">' +
            opts.map(function (o) {
              return '<button class="opt ' + (cur === o.id ? 'sel' : '') + '" data-act="answer" data-key="' + q.key + '" data-id="' + o.id + '">' +
                '<span class="tick"><svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6.5l2.5 2.5L10 3.5"/></svg></span>' +
                (o.art ? '<div class="art">' + o.art + '</div>' : '') +
                '<div class="lbl">' + o.label + '</div>' +
                (o.sub ? '<div class="sub">' + o.sub + '</div>' : '') +
                '</button>';
            }).join('') +
          '</div>' +
        '</div>',
        { title: qTitle(i), step: draft.read ? 1 : i, steps: draft.read ? 3 : (QS.length + 1) }
      );
    } else {
      const sel = draft.answers.dislikes || [];
      const LIST = (D.dislikesFor ? D.dislikesFor(draft.service) : D.DISLIKES);
      const sugg = draft.service === 'haircut' ? suggestDislikes(draft.read, draft.service) : [];
      const ordered = sugg.map(function (id) {
        return LIST.filter(function (d) { return d.id === id; })[0];
      }).filter(Boolean).concat(LIST.filter(function (d) { return sugg.indexOf(d.id) < 0; }));
      screen(
        '<div class="block">' +
          '<h2 class="display">' + (draft.service === 'beard' ? 'What did you not like about your last beard trim?'
            : (draft.service === 'colour' ? 'What did you not like about the last colour?' : 'What did you not like about your last cut?')) + '</h2>' +
          '<p class="lede">' + (sugg.length
            ? 'The first ones are picked from your photo. Add anything else that applies.'
            : 'Pick as many as apply. This is the part barbers usually never hear.') + '</p>' +
          '<div class="chips">' +
            ordered.map(function (d) {
              const on = sel.indexOf(d.id) > -1;
              const sg = sugg.indexOf(d.id) > -1;
              return '<button class="chip ' + (on ? 'sel' : '') + (sg ? ' sugg' : '') + '" data-act="dislike" data-id="' + d.id + '">' + d.label + '</button>';
            }).join('') +
          '</div>' +
        '</div>' +
        '<div class="grow"></div>' +
        '<div class="footer-actions"><button class="btn" data-act="nav" data-to="/note">Continue</button></div>',
        { title: qTitle(4), step: draft.read ? 2 : 4, steps: draft.read ? 3 : (D.questionsFor ? D.questionsFor(draft.service).length + 1 : 5) }
      );
    }
  }

  function viewNote() {
    if (!draft) return go('/');
    screen(
      '<div class="block">' +
        '<h2 class="display">Anything else?</h2>' +
        '<p class="lede">One line is enough. An occasion, a photo you saw, something the last barber did.</p>' +
        '<div style="margin-top:18px"><input class="field" id="note" maxlength="120" placeholder="Optional" value="' + esc(draft.answers.note || '') + '"></div>' +
      '</div>' +
      '<div class="grow"></div>' +
      '<div class="footer-actions">' +
        '<button class="btn accent" data-act="note-next">Continue</button>' +
        '<button class="linkbtn" data-act="note-skip">Skip this</button>' +
      '</div>',
      { title: 'Anything else', step: 4 }
    );
  }

  function viewPhotos() {
    if (!draft) return go('/');
    const lib = D.stylesFor(draft.service);
    const refs = draft.refs || [];
    screen(
      '<div class="block">' +
        '<h2 class="display">Show us what you like</h2>' +
        '<p class="lede">Add a photo from your phone, or pick up to three from the salon library.</p>' +
        '<div style="margin-top:16px"><button class="addphoto" data-act="upload-ref">' +
          '<span class="plus"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 3v10M3 8h10"/></svg></span>' +
          '<span style="font-size:14px;font-weight:600">Add a photo from your phone</span>' +
          '<span class="tiny">Screenshots from Instagram work too</span>' +
        '</button></div>' +
        (refs.length ? '<div class="thumbrow">' + refs.map(function (r, i) {
          return '<div class="t"><img src="' + refImg(r) + '" alt=""><button data-act="remove-ref" data-i="' + i + '">×</button></div>';
        }).join('') + '</div>' : '') +
        '<div class="divider"></div>' +
        '<div class="between"><p class="small" style="font-weight:600;color:var(--ink)">From the salon library</p><p class="tiny">' + refs.length + ' of 3 picked</p></div>' +
        '<div class="photo-grid">' +
          lib.map(function (s) {
            const idx = refs.indexOf(s.id);
            return '<button class="pick ' + (idx > -1 ? 'sel' : '') + '" data-act="pick-ref" data-id="' + s.id + '">' +
              '<img src="' + s.img + '" alt="' + s.name + '" loading="lazy">' +
              (idx > -1 ? '<span class="num">' + (idx + 1) + '</span>' : '') +
              '</button>';
          }).join('') +
        '</div>' +
      '</div>' +
      '<div class="grow"></div>' +
      '<div class="footer-actions">' +
        '<button class="btn accent" data-act="nav" data-to="/tryon">Next</button>' +
        '<button class="linkbtn" data-act="nav" data-to="/tryon">Skip, I have nothing to show</button>' +
      '</div>',
      { title: 'Reference photos', step: 4 }
    );
  }

  /* One honest sentence about length: what he has against what the style needs.
     The style's own list of lengths it suits is the source; no invented numbers. */
  function lengthLine(styleId) {
    const have = draft && draft.answers ? draft.answers.len : null;
    const st = D.style(styleId);
    if (!have || !st || !st.len || !st.len.length) return '';
    const order = D.LENGTHS.map(function (l) { return l.id; });
    const rank = function (id) { return order.indexOf(id); };
    const haveLabel = String(labelOf(D.LENGTHS, have)).toLowerCase();
    const need = st.len.slice().sort(function (a, b) { return rank(a) - rank(b); })[0];
    const needLabel = String(labelOf(D.LENGTHS, need)).toLowerCase();
    const gap = rank(need) - rank(have);
    if (gap === 0) return 'You have ' + haveLabel + '. This cut needs ' + needLabel + ', so nothing has to grow in.';
    if (gap > 0) {
      const wait = gap === 1 ? 'about four to six weeks of growth first' : 'a few months of growth first';
      return 'You have ' + haveLabel + '. This cut needs ' + needLabel + ', so it needs ' + wait + '.';
    }
    return 'You have ' + haveLabel + '. This cut needs ' + needLabel + ', so some length comes off.';
  }

  /* When the library cannot do what the customer asked for in one visit, say it rather
     than dressing up the nearest thing as the answer. */
  function unmetTarget(styleId) {
    const a = draft && draft.answers;
    const st = D.style(styleId);
    if (!a || !a.ctarget || !st || !st.ctarget) return '';
    if (st.ctarget.indexOf(a.ctarget) > -1) return '';
    const want = (D.COLOUR_TARGET || []).filter(function (t) { return t.id === a.ctarget; })[0];
    return 'No colour in the library does exactly "' + (want ? want.label.toLowerCase() : 'that') + '" for your hair. This is the closest direction, and the barber will tell you what is possible in one visit.';
  }

  function viewCompare(styles, chosen) {
    const st = D.style(chosen) || {};
    screen(
      '<div class="block" style="padding-bottom:8px">' +
        '<h2 class="display">Your photo, the style</h2>' +
        '<p class="lede">Side by side, cropped to the same frame. Nothing is drawn over your face: a front photo cannot show how a cut would sit on you, so we do not pretend it can.</p>' +
        '<div class="opts two" style="margin-top:16px">' +
          '<div class="opt" style="padding:0;overflow:hidden">' +
            '<img src="' + draft.selfie + '" alt="Your photo" style="width:100%;aspect-ratio:4/5;object-fit:cover;display:block">' +
            '<div class="lbl">You</div></div>' +
          '<div class="opt" style="padding:0;overflow:hidden">' +
            '<img src="' + st.img + '" alt="" style="width:100%;aspect-ratio:4/5;object-fit:cover;display:block">' +
            '<div class="lbl">' + (st.name || 'The style') + '</div></div>' +
        '</div>' +
        (lengthLine(chosen) ? '<p style="margin-top:12px;font-size:15px;line-height:1.5">' + lengthLine(chosen) + '</p>' : '') +
        (unmetTarget(chosen) ? '<p style="margin-top:12px;font-size:15px;line-height:1.5">' + unmetTarget(chosen) + '</p>' : '') +
        (draft.service === 'colour' ? '<p style="margin-top:12px;font-size:15px;line-height:1.5">Colour is decided in the chair. This is the shade direction and the words to say; nobody can tell you how a colour will land on your own hair until it is mixed.</p>' : '') +
        '<p class="tiny center" style="margin-top:8px;opacity:.8">The cut itself is in the style photos, and your barber has the final say.</p>' +
        '<p class="tiny center" style="margin-top:2px;opacity:.8">This is the front only. One photo cannot show the sides or the back, so your barber shapes those.</p>' +
        '<div class="stylerow" style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px;overflow:visible">' + styles.map(function (s) {
          return '<button class="styleswatch ' + (s.id === chosen ? 'sel' : '') + '" style="width:auto;min-width:0;display:flex;flex-direction:column;align-items:stretch" data-act="tryon-style" data-id="' + s.id + '">' +
            '<span class="prev"><img src="' + s.img + '" alt="" style="width:100%;aspect-ratio:1/1;height:auto;object-fit:cover;display:block"></span>' +
            '<span class="nm" style="height:46px;overflow:hidden;display:block;text-align:center">' + s.name + '</span></button>';
        }).join('') + '</div>' +
      '</div>' +
      '<div class="grow"></div>' +
      '<div class="footer-actions">' +
        '<button class="btn accent" data-act="tryon-done">Use this style</button>' +
        '<button class="linkbtn" data-act="selfie-retake">Change photo</button>' +
      '</div>',
      { title: 'Preview', step: 4 }
    );
  }

  function viewTryOn() {
    if (!draft) return go('/');
    const styles = D.stylesFor(draft.service);
    const chosen = draft.tryonStyle || styles[0].id;
    const color = (D.style(chosen) || {}).hairColor || null;
    if (draft.selfie) return viewCompare(styles, chosen);
    screen(
      '<div class="block" style="padding-bottom:8px">' +
        '<h2 class="display">See it on you</h2>' +
        '<p class="lede">Take a photo or pick one from your gallery. We put it next to the style you picked so you can compare.</p>' +
        (draft.selfie ? '' :
          '<div class="opts two" style="margin-top:16px">' +
            '<button class="opt" data-act="selfie" data-mode="camera"><div class="art" style="min-height:64px">' +
              '<svg viewBox="0 0 48 48" width="42" height="42" fill="none" stroke="#17140f" stroke-width="2"><rect x="6" y="14" width="36" height="26" rx="6"/><circle cx="24" cy="27" r="8"/><path d="M17 14l3-5h8l3 5"/></svg></div>' +
              '<div class="lbl">Take a photo</div><div class="sub">Front camera</div></button>' +
            '<button class="opt" data-act="selfie" data-mode="gallery"><div class="art" style="min-height:64px">' +
              '<svg viewBox="0 0 48 48" width="42" height="42" fill="none" stroke="#17140f" stroke-width="2"><rect x="6" y="10" width="36" height="28" rx="5"/><path d="M6 30l9-8 8 7 6-5 13 11"/><circle cx="32" cy="19" r="3"/></svg></div>' +
              '<div class="lbl">From gallery</div><div class="sub">A photo you already have</div></button>' +
          '</div>' +
          '<div class="notice" style="margin-top:14px">' +
            '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="8" cy="8" r="6.5"/><path d="M8 7v4M8 5.2v.1" stroke-linecap="round"/></svg>' +
            '<div>We do not paint the style onto your photo. You compare your own photo with the style photo, and the brief tells your barber what changes.</div>' +
          '</div>'
        ) +
        (draft.selfie ?
          '<div class="tryon-top">' +
            '<button class="chip-toggle" data-act="tryon-toggle" id="tryon-toggle"><span class="dot"></span>Style on</button>' +
          '</div>' +
          '<div class="canvas-wrap" id="canvas-wrap"></div>' +
          '<div class="tryon-tools">' +
            '<button class="btn small soft" data-act="tryon-nudge" data-kind="smaller">− Size</button>' +
            '<button class="btn small soft" data-act="tryon-nudge" data-kind="bigger">+ Size</button>' +
            '<button class="btn small soft" data-act="tryon-nudge" data-kind="ccw">↺</button>' +
            '<button class="btn small soft" data-act="tryon-nudge" data-kind="cw">↻</button>' +
            '<button class="btn small soft" data-act="tryon-reset">Reset</button>' +
          '</div>' +
          '<div class="stylerow">' + styles.map(function (s) {
            return '<button class="styleswatch ' + (s.id === chosen ? 'sel' : '') + '" data-act="tryon-style" data-id="' + s.id + '">' +
              '<span class="prev"><img src="' + s.img + '" alt="" style="width:100%;height:100%;object-fit:cover;display:block"></span>' +
              '<span class="nm">' + s.name + '</span></button>';
          }).join('') + '</div>' +
          '<p class="tiny center" id="tryon-status" style="margin-top:6px">Placing the style over your head…</p>' +
          '<p class="tiny center" id="tryon-note" style="margin-top:4px;opacity:.8">The outline shows the shape of the cut on your own photo. It does not show colour or texture. The cut itself is in the style photos, and your barber has the final say.</p>' +
          '<p class="tiny center" style="margin-top:2px;opacity:.8">This is the front only. One photo cannot show the sides or the back, so your barber shapes those.</p>'
        : '') +
      '</div>' +
      '<div class="grow"></div>' +
      '<div class="footer-actions">' +
        (draft.selfie
          ? '<button class="btn accent" data-act="tryon-done">Use this preview</button>' +
            '<button class="linkbtn" data-act="selfie-retake">Change photo</button>'
          : '<button class="linkbtn" data-act="nav" data-to="/making">Skip the preview</button>') +
      '</div>',
      { title: 'Preview', step: 4 }
    );
    if (draft.selfie) {
      const wrap = document.getElementById('canvas-wrap');
      const statusEl = document.getElementById('tryon-status');
      tryon = window.SB_TRYON.mount(wrap, {
        photo: draft.selfie, styleId: chosen, color: color,
        onStatus: function (st) {
          if (!statusEl || st === 'done') return;
          if (st === 'NO_HAIR') {
            statusEl.textContent = 'We could not find your hair in this photo. Drag the shape onto your head, or use a photo with your hair clearly in frame.';
            return;
          }
          if (st !== 'failed') return;
          statusEl.textContent = 'We could not find your face in this photo. Drag the shape onto your head.';
        },
        onApplied: function (st, mode) {
          const tools = document.querySelector('.tryon-tools');
          if (tools) tools.style.display = (st === 'done') ? 'none' : '';
          const lede = document.querySelector('.lede');
          if (lede && st === 'done') lede.textContent = 'The shape of the cut, drawn on your photo. Style off shows your photo as it is.';
          if (!statusEl) return;
          /* Does this cut need more hair than they have? Then the drawing can only show its
             shape, and the screen has to say the length is not there yet. */
          const rank = { buzz: 0, short: 1, medium: 2, long: 3 };
          /* read the style at call time: the swatch changes it without re-rendering this screen */
          const nowId = draft.tryonStyle || styles[0].id;
          const picked = window.SB_DATA.style(nowId);
          const mine = draft.answers.len;
          let adds = false;
          if (picked && picked.len && picked.len.length && mine && rank[mine] != null) {
            const need = Math.min.apply(null, picked.len.map(function (x) { return rank[x] == null ? 9 : rank[x]; }));
            adds = need > rank[mine];
          }
          statusEl.textContent = st === 'done'
            ? (mode === 'keeps'
              ? (adds
                ? 'This cut needs more hair than you have now. There is nothing to take off yet; the length has to grow in first.'
                : 'This cut keeps the length you have and only changes the shape.')
              : (adds
                ? 'This cut needs more hair than you have now. The line shows where it would end; the length has to grow in first.'
                : 'The line shows where this cut takes hair off. The tinted part comes off.'))
            : (st === 'NO_HAIR'
              ? 'We could not pick out your hair in this photo. Try one with your hair clearly lit.'
              : 'The style could not be applied to this photo. You can still show it to your barber.');
        }
      });
    }
  }

  function viewMaking() {
    if (!draft) return go('/');
    screen(
      '<div class="making">' +
        '<div class="spin"></div>' +
        '<div><h2 class="display">Building your brief</h2><p class="lede" style="margin-top:6px">Matching your answers to the cuts that work for them.</p></div>' +
        '<div class="lines"><div data-line="0">Reading your answers</div><div data-line="1">Matching face shape and hair type</div><div data-line="2">Writing what to say to the barber</div></div>' +
      '</div>',
      { title: 'Style brief', back: false, step: 4 }
    );
    const lines = app.querySelectorAll('.lines div');
    let i = 0;
    const t = setInterval(function () {
      if (i < lines.length) lines[i].classList.add('on');
      i++;
    }, 520);
    setTimeout(function () {
      clearInterval(t);
      finishBrief();
    }, 1750);
  }

  function finishBrief() {
    const dirs = recommend(draft.answers, draft.service).map(function (s) { return s.id; });
    const b = makeBrief({
      customerId: myCustomerId(),
      service: draft.service,
      answers: draft.answers,
      refs: draft.refs,
      uploads: draft.uploads || [],
      selfie: draft.selfie,
      shot: draft.shot,
      read: draft.read || null,
      dirs: dirs,
      status: 'new'
    });
    b.code = encodeBrief(b);
    store.briefs.unshift(b);
    save();
    clearDraft();
    go('/brief/' + b.id);
  }

  function answerChips(b) {
    const items = [
      serviceName(b.service),
      labelOf(D.LENGTHS, b.answers.len),
      labelOf(D.HAIR_TYPES, b.answers.hair),
      labelOf(D.FACES, b.answers.face) + ' face',
      labelOf(D.TIMES, b.answers.time)
    ].filter(Boolean);
    return items.map(function (t) { return '<span class="chip static">' + t + '</span>'; }).join('');
  }

  function dirBlocks(b, opts) {
    opts = opts || {};
    return b.dirs.map(function (id, i) {
      const s = D.style(id);
      return '<div class="dir">' +
        '<div class="top">' +
          '<div class="pic"><img src="' + s.img + '" alt="' + s.name + '"></div>' +
          '<div style="min-width:0">' +
            '<p class="eyebrow">Direction ' + (i + 1) + '</p>' +
            '<p class="name" style="margin-top:4px">' + s.name + '</p>' +
            '<p class="why">' + s.why + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="say"><div class="k">' + esc(window.SB_LANG ? window.SB_LANG.t('sayHeading') : 'Say this to the barber') + '</div><p>' + esc(window.SB_LANG ? window.SB_LANG.say(s) : s.say) + '</p>' +
          (opts.copy === false ? '' : '<div class="copy"><button class="btn small ghost" data-act="copy-say" data-id="' + s.id + '">Copy</button></div>') +
        '</div>' +
      '</div>';
    }).join('');
  }

  function compareStrip(b) {
    const cells = [{ img: b.shot || b.selfie, tag: 'You', you: true }].concat(
      b.dirs.map(function (id) { const s = D.style(id); return { img: s.img, tag: s.name }; })
    );
    if (!b.shot && !b.selfie) return '';
    return '<div class="compare">' + cells.map(function (c) {
      return '<div class="cell ' + (c.you ? 'you' : '') + '"><img src="' + c.img + '" alt=""><span class="tag">' + c.tag + '</span></div>';
    }).join('') + '</div>';
  }

  function dirWord(b) {
    const n = (b.dirs || []).length;
    if (n === 1) return 'One direction';
    if (n === 2) return 'Two directions';
    return 'Three directions';
  }

  function viewBrief(id) {
    const b = briefById(id);
    if (!b) return go('/');
    screen(
      '<div class="block" style="padding-top:14px">' +
        '<p class="eyebrow">' + D.SALON.name + ' · ' + SH.timeLabel(b.createdAt) + '</p>' +
        '<h1 class="display" style="margin-top:6px;font-size:30px">Your style brief</h1>' +
        '<div class="chips">' + answerChips(b) + '</div>' +
        (b.answers.note ? '<p class="small" style="margin-top:12px">Your note: “' + esc(b.answers.note) + '”</p>' : '') +
      '</div>' +
      '<div class="card"><div class="pad">' +
        '<div class="between"><p class="eyebrow">' + dirWord(b) + '</p><p class="tiny">For the barber</p></div>' +
        (b.dirs && b.dirs.length < 3
          ? '<p class="small" style="margin-top:10px">Only ' + (b.dirs.length === 1 ? 'one direction fits' : b.dirs.length + ' directions fit') +
            ' the length and the styling time on this brief, so it shows those rather than filling the space with a cut that would not work.</p>'
          : '') +
        '<div style="margin-top:14px">' + dirBlocks(b) + '</div>' +
      '</div></div>' +
      (b.shot || b.selfie ? '<div class="card" style="margin-top:14px"><div class="pad">' +
        '<p class="eyebrow">Your photo next to the references</p>' +
        compareStrip(b) +
        '<p class="tiny" style="margin-top:10px">Preview is approximate. The final result depends on your hair texture and length.</p>' +
      '</div></div>' : '') +
      '<div class="card" style="margin-top:14px"><div class="pad">' +
        '<p class="eyebrow">What the link carries</p>' +
        '<p class="small" style="margin-top:8px">Your answers and the three directions. ' +
          ((b.shareName || '').trim() ? 'Your name is in it because you typed it below.' : 'Your name and your notes are not in it.') +
          ' Anyone with the link can open the brief - it is not locked.</p>' +
        '<input class="nameinput" data-act="share-name" data-id="' + b.id + '" value="' + esc(b.shareName || '') +
          '" placeholder="Put my name on it (optional)" autocomplete="off" maxlength="30" style="margin-top:12px">' +
        '<p class="tiny" style="margin-top:8px">Leave this empty and the barber sees the brief without your name.</p>' +
      '</div></div>' +
      '<div class="card" style="margin-top:14px"><div class="pad">' +
        '<p class="eyebrow">Scan at the chair</p>' +
        '<p class="small" style="margin-top:8px">Your barber can point his phone at this and the brief opens on his screen. No app, no sign-in.</p>' +
        '<div class="qrwrap">' + qrSVG(briefLink(b), 'Brief link') + '</div>' +
      '</div></div>' +
      '<div class="footer-actions">' +
        '<button class="btn accent" data-act="share-brief" data-id="' + b.id + '">Send to my barber on WhatsApp</button>' +
        '<div class="small center" style="margin-top:2px">Sends the same link. Anyone who gets it can open the brief.</div>' +
        (b.shot || b.selfie ? '<button class="btn ghost" data-act="share-compare" data-id="' + b.id + '">Share the photo comparison</button>' : '') +
        '<div class="row" style="gap:10px">' +
          '<button class="btn ghost" data-act="save-image" data-id="' + b.id + '">Save as image</button>' +
          '<button class="btn ghost" data-act="copy-link" data-id="' + b.id + '">Copy link</button>' +
        '</div>' +
      '</div>' +
      '<div class="footer-note">Show this at the counter, or send it ahead. This brief is saved in this browser on this phone. The barber sees it only through the link you share.</div>',
      { title: 'Style brief', back: false }
    );
  }

  function viewBarber() {
    const groups = customerGroups();
    const today = groups.filter(function (g) { return isToday(g.last); });
    const older = groups.filter(function (g) { return !isToday(g.last); }).slice(0, 8);
    const done = store.briefs.filter(function (b) { return b.before && b.after; });
    function row(g) {
      const v = g.visits[0];
      const status = v.before && v.after ? 'done' : (v.status === 'seen' ? '' : 'new');
      return '<div class="briefrow" data-act="nav" data-to="/barber/customer/' + g.id + '">' +
        '<div class="thumb"><img src="' + thumbOf(v) + '" alt=""></div>' +
        '<div class="meta">' +
          '<div class="ttl">' + esc(g.name) + '</div>' +
          '<div class="sub">' + g.visits.length + (g.visits.length === 1 ? ' visit' : ' visits') +
            ' · ' + D.style(v.dirs[0]).name + ' · ' + summaryOf(v) + '</div>' +
        '</div>' +
        '<div class="time">' + (isToday(g.last) ? SH.timeLabel(g.last) : SH.dateLabel(g.last)) +
          (status === 'new' ? '<div><span class="pill new">New</span></div>' : '') +
          (status === 'done' ? '<div><span class="pill done">Done</span></div>' : '') +
          (v.demo ? '<div><span class="pill demo">Demo</span></div>' : '') +
        '</div>' +
      '</div>';
    }
    screen(
      '<div class="block" style="padding-top:8px">' +
        '<div class="between"><div><p class="eyebrow">' + D.SALON.name + '</p>' +
        '<h1 class="display" style="font-size:28px;margin-top:4px">Today\'s chair</h1></div>' +
        '<div class="pill">' + today.length + ' today</div></div>' +
        '<p class="lede" style="margin-top:10px">Grouped by customer. Open one to see the last photo, the last instructions, and what was cut.</p>' +
      '</div>' +
      (today.length ? '<div class="card"><div class="pad" style="padding-top:4px;padding-bottom:4px">' + today.map(row).join('') + '</div></div>' :
        '<div class="card"><div class="empty"><div class="ico"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#7a7165" stroke-width="1.7"><path d="M5 4h14v16H5z"/><path d="M9 9h6M9 13h4"/></svg></div>' +
        '<p style="font-weight:600;color:var(--ink);margin:0 0 4px">No briefs yet today</p>' +
        '<p class="small">Ask the customer to scan the QR at the counter. Their brief lands here.</p></div></div>') +
      (older.length ? '<div class="block"><p class="eyebrow" style="margin-bottom:6px">Earlier customers</p>' +
        '<div class="card"><div class="pad" style="padding-top:4px;padding-bottom:4px">' + older.map(row).join('') + '</div></div></div>' : '') +
      '<div class="grow"></div>' +
      '<div class="footer-actions">' +
        '<button class="btn soft" data-act="nav" data-to="/portfolio">Salon portfolio · ' + done.length + '</button>' +
        '<button class="linkbtn" data-act="nav" data-to="/">Customer view</button>' +
        '<button class="linkbtn" style="font-size:13px;opacity:.8" data-act="nav" data-to="/owner">Owner view</button>' +
        '<div class="footer-note">History is kept in this browser on this device. A brief reaches you on another device only through the link the customer shares.</div>' +
      '</div>',
      { title: 'Barber view', back: false }
    );
  }

  function visitRow(b) {
    return '<div class="visitrow" data-act="nav" data-to="/barber/b/' + b.id + '">' +
      '<div class="thumb"><img src="' + thumbOf(b) + '" alt=""></div>' +
      '<div class="meta">' +
        '<div class="t">' + D.style(b.dirs[0]).name + ' · ' + serviceName(b.service) + '</div>' +
        '<div class="d">' + SH.dateLabel(b.createdAt) + ' · ' + (b.before && b.after ? 'photos taken' : 'no result photos') + '</div>' +
      '</div>' +
      '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="#b3a999" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3l5 5-5 5"/></svg>' +
    '</div>';
  }

  function viewCustomer(id) {
    const g = customerGroups().filter(function (x) { return x.id === id; })[0];
    if (!g) return go('/barber');
    const c = customerById(id) || {};
    const v = g.visits[0];
    const first = g.visits[g.visits.length - 1];
    const pairs = g.visits.filter(function (b) { return b.before && b.after; });
    const earlier = g.visits.slice(1);
    screen(
      '<div class="block" style="padding-top:10px">' +
        '<p class="eyebrow">Profile</p>' +
        '<input class="nameinput" data-act="name-customer" data-id="' + id + '" value="' + esc(c.name || '') + '" placeholder="Add a name (optional)" autocomplete="off">' +
        '<p class="small" style="margin-top:8px">' + g.visits.length + (g.visits.length === 1 ? ' visit' : ' visits') +
          ' · first seen ' + SH.dateLabel(first.createdAt) + ' · last in ' + SH.dateLabel(v.createdAt) + '</p>' +
      '</div>' +
      '<div class="card"><div class="pad">' +
        '<div class="between"><p class="eyebrow">Last visit · ' + SH.dateLabel(v.createdAt) + '</p>' +
          (v.demo ? '<span class="pill demo">Demo</span>' : '') + '</div>' +
        (v.shot || v.selfie ? '<div class="lastphoto"><img src="' + (v.shot || v.selfie) + '" alt=""></div>' : '') +
        '<div class="chips" style="margin-top:12px">' + answerChips(v) + '</div>' +
        (v.answers.note ? '<p class="small" style="margin-top:10px">“' + esc(v.answers.note) + '”</p>' : '') +
        '<p class="eyebrow" style="margin-top:16px">What they asked for</p>' +
        '<div style="margin-top:10px">' + v.dirs.map(function (sid, i) {
          const st = D.style(sid);
          return '<div class="asked"><div class="n">' + (i + 1) + '</div><div>' +
            '<div class="nm">' + st.name + '</div>' +
            '<div class="say">Say: ' + esc(window.SB_LANG ? window.SB_LANG.say(st) : st.say) + '</div>' +
          '</div></div>';
        }).join('') + '</div>' +
        '<button class="btn soft" style="margin-top:14px" data-act="nav" data-to="/barber/b/' + v.id + '">Open the full brief</button>' +
      '</div></div>' +
      (pairs.length ? '<div class="card" style="margin-top:14px"><div class="pad">' +
        '<div class="between"><p class="eyebrow">Before and after</p><p class="tiny">' + pairs.length + (pairs.length === 1 ? ' pair' : ' pairs') + '</p></div>' +
        pairs.map(function (b) {
          return '<div class="histpair">' +
            '<div class="cap">' + SH.dateLabel(b.createdAt) + ' · ' + D.style(b.dirs[0]).name + '</div>' +
            '<div class="compare" style="grid-template-columns:1fr 1fr">' +
              '<div class="cell"><img src="' + b.before + '" alt=""><span class="tag">' + (b.demo ? 'Photo' : 'Before') + '</span></div>' +
              '<div class="cell"><img src="' + b.after + '" alt=""><span class="tag">' + (b.demo ? 'Style' : 'After') + '</span></div>' +
            '</div>' +
            (b.resultNote ? '<p class="small" style="margin-top:6px">' + esc(b.resultNote) + '</p>' : '') +
          '</div>';
        }).join('') +
      '</div></div>' : '') +
      (earlier.length ? '<div class="block"><p class="eyebrow" style="margin-bottom:4px">Earlier visits</p>' +
        '<div class="card"><div class="pad" style="padding-top:2px;padding-bottom:2px">' + earlier.map(visitRow).join('') + '</div></div></div>' : '') +
      '<div class="grow"></div>' +
      '<div class="footer-actions">' +
        '<button class="btn accent" data-act="nav" data-to="/barber/b/' + v.id + '">Work on this visit</button>' +
        '<div class="footer-note">This history is stored in this browser on this device.</div>' +
      '</div>',
      { title: 'Customer', back: true }
    );
  }

  function viewBarberBrief(id) {
    const b = briefById(id);
    if (!b) return go('/barber');
    const seen = b.status !== 'new';
    const mine = store.briefs.filter(function (x) { return x.customerId && x.customerId === b.customerId; });
    const prev = mine.filter(function (x) { return x.id !== b.id && x.createdAt < b.createdAt; })
      .sort(function (x, y) { return y.createdAt - x.createdAt; })[0];
    screen(
      '<div class="block" style="padding-top:12px">' +
        '<div class="between">' +
          '<div><p class="eyebrow">' + SH.timeLabel(b.createdAt) + ' · ' + serviceName(b.service) + '</p>' +
          '<h1 class="display" style="font-size:26px;margin-top:4px">' + D.style(b.dirs[0]).name + '</h1></div>' +
          (b.demo ? '<span class="pill demo">Demo</span>' : (seen ? '' : '<span class="pill new">New</span>')) +
        '</div>' +
        '<div class="chips">' + answerChips(b) + '</div>' +
        (prev ? '<p class="small" style="margin-top:10px">' + (mine.length > 1 ? 'Visit ' + mine.length + ' · last time, ' + SH.dateLabel(prev.createdAt) + ': ' : 'Last time, ' + SH.dateLabel(prev.createdAt) + ': ') +
          D.style(prev.dirs[0]).name + (prev.answers && prev.answers.len ? ' · ' + labelOf(D.LENGTHS, prev.answers.len) : '') + '. Same again, or something different?</p>' : '') +
      '</div>' +
      '<div class="card"><div class="pad">' +
        '<p class="eyebrow">What they said</p>' +
        '<div class="answer-grid" style="margin-top:12px">' +
          '<div><div class="k">Length now</div><div class="v">' + labelOf(D.LENGTHS, b.answers.len) + '</div></div>' +
          '<div><div class="k">Hair type</div><div class="v">' + labelOf(D.HAIR_TYPES, b.answers.hair) + '</div></div>' +
          '<div><div class="k">Face shape</div><div class="v">' + labelOf(D.FACES, b.answers.face) + '</div></div>' +
          '<div><div class="k">Morning styling</div><div class="v">' + labelOf(D.TIMES, b.answers.time) + '</div></div>' +
        '</div>' +
        (b.answers.dislikes && b.answers.dislikes.length ?
          '<div style="margin-top:14px"><div class="k" style="font-size:11.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);font-weight:600">Did not like last time</div>' +
          '<div class="chips">' + b.answers.dislikes.map(function (d) {
            const f = D.DISLIKES.filter(function (x) { return x.id === d; })[0];
            return '<span class="chip static">' + (f ? f.label : d) + '</span>';
          }).join('') + '</div></div>' : '') +
        (b.answers.note ? '<div style="margin-top:14px"><div class="k" style="font-size:11.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);font-weight:600">Their note</div><p style="margin:6px 0 0;font-size:15px">“' + esc(b.answers.note) + '”</p></div>' : '') +
      '</div></div>' +
      (b.shot || b.selfie || b.refs.length ?
        '<div class="card" style="margin-top:14px"><div class="pad">' +
          '<p class="eyebrow">Their photo and references</p>' +
          compareStrip(b) +
          (b.refs.length ? '<div class="thumbrow">' + b.refs.map(function (r) {
            return '<div class="t"><img src="' + refImg(r, b.uploads) + '" alt=""></div>';
          }).join('') + '</div>' : '') +
        '</div></div>' : '') +
      '<div class="card" style="margin-top:14px"><div class="pad">' +
        '<p class="eyebrow">The brief</p>' +
        '<div style="margin-top:14px">' + dirBlocks(b, { copy: false }) + '</div>' +
      '</div></div>' +
      (b.before && b.after ? '<div class="card" style="margin-top:14px"><div class="pad">' +
        '<p class="eyebrow">' + (b.demo ? 'Sample: photo and style' : 'Before and after') + '</p>' +
        '<div class="compare" style="grid-template-columns:1fr 1fr">' +
          '<div class="cell"><img src="' + b.before + '" alt=""><span class="tag">' + (b.demo ? 'Photo' : 'Before') + '</span></div>' +
          '<div class="cell"><img src="' + b.after + '" alt=""><span class="tag">' + (b.demo ? 'Style' : 'After') + '</span></div>' +
        '</div>' + (b.resultNote ? '<p class="small" style="margin-top:10px">' + esc(b.resultNote) + '</p>' : '') +
      '</div></div>' : '') +
      '<div class="footer-actions">' +
        (b.status === 'new' ? '<button class="btn soft" data-act="mark-seen" data-id="' + b.id + '">Mark as seen</button>' : '') +
        '<button class="btn accent" data-act="nav" data-to="/barber/capture/' + b.id + '">' + (b.before && b.after ? 'Update before and after' : 'Take before and after') + '</button>' +
        (b.before && b.after ? '<button class="btn ghost" data-act="result-card" data-id="' + b.id + '">Send the result card</button>' : '') +
      '</div>',
      { title: 'Brief', back: false }
    );
  }

  function viewCapture(id) {
    const b = briefById(id);
    if (!b) return go('/barber');
    screen(
      '<div class="block" style="padding-top:12px">' +
        '<h1 class="display" style="font-size:26px">' + (b.demo ? 'Sample photos' : 'Before and after') + '</h1>' +
        '<p class="lede">Two photos. They go to the customer and onto the salon portfolio.</p>' +
      '</div>' +
      '<div class="opts two">' +
        photoSlot('before', b.before) +
        photoSlot('after', b.after) +
      '</div>' +
      '<div style="margin-top:14px"><input class="field" id="result-note" maxlength="90" placeholder="One line on what you did (optional)" value="' + esc(b.resultNote || '') + '"></div>' +
      '<div class="grow"></div>' +
      '<div class="footer-actions">' +
        '<button class="btn accent" data-act="save-capture" data-id="' + b.id + '">Save and show the customer</button>' +
      '</div>',
      { title: 'Before and after', back: false }
    );
  }

  function photoSlot(kind, src) {
    return '<div class="opt" style="cursor:default">' +
      '<div class="art" style="height:190px;padding:0;overflow:hidden;' + (src ? '' : 'border:1.5px dashed #cfc4b4;background:#fbf8f2') + '">' +
        (src ? '<img src="' + src + '" alt="" style="width:100%;height:100%;object-fit:cover">' :
          '<div style="display:grid;place-items:center;height:100%;color:var(--muted);font-size:13px">No photo yet</div>') +
      '</div>' +
      '<div class="lbl" style="text-transform:capitalize">' + kind + '</div>' +
      '<button class="btn small soft" data-act="capture-photo" data-kind="' + kind + '">' + (src ? 'Replace' : 'Take or upload') + '</button>' +
    '</div>';
  }

  function viewResult(id) {
    const b = briefById(id);
    if (!b) return go('/portfolio');
    screen(
      '<div class="block" style="padding-top:12px">' +
        '<p class="eyebrow">' + D.SALON.name + ' · ' + SH.dateLabel(b.createdAt) + '</p>' +
        '<h1 class="display" style="font-size:28px;margin-top:4px">' + D.style(b.dirs[0]).name + '</h1>' +
        '<p class="lede">' + summaryOf(b) + '</p>' +
      '</div>' +
      '<div class="compare" style="grid-template-columns:1fr 1fr;gap:8px;margin-top:0">' +
        '<div class="cell"><img src="' + b.before + '" alt=""><span class="tag">' + (b.demo ? 'Photo' : 'Before') + '</span></div>' +
        '<div class="cell"><img src="' + b.after + '" alt=""><span class="tag">' + (b.demo ? 'Style' : 'After') + '</span></div>' +
      '</div>' +
      (b.resultNote ? '<p class="small" style="margin-top:12px">' + esc(b.resultNote) + '</p>' : '') +
      '<div class="footer-actions">' +
        '<button class="btn accent" data-act="share-result" data-id="' + b.id + '">Send to the customer</button>' +
        '<div class="row" style="gap:10px">' +
          '<button class="btn ghost" data-act="save-result" data-id="' + b.id + '">Save image</button>' +
          '<button class="btn ghost" data-act="nav" data-to="/portfolio">Portfolio</button>' +
        '</div>' +
      '</div>',
      { title: 'Result', back: false }
    );
  }

  function viewOwner() {
    const briefs = store.briefs || [];
    const customers = (store.customers || []).filter(function (c) {
      return briefs.some(function (b) { return b.customerId === c.id; });
    });
    const withPhoto = briefs.filter(function (b) { return b.shot || b.selfie; }).length;
    const returned = customers.filter(function (c) {
      return briefs.filter(function (b) { return b.customerId === c.id; }).length > 1;
    }).length;
    const demo = briefs.filter(function (b) { return b.demo; }).length;
    const link = location.origin + location.pathname;
    screen(
      '<div class="block" style="padding-top:12px">' +
        '<p class="eyebrow">Owner view</p>' +
        '<h1 class="display" style="font-size:26px;margin-top:4px">What the salon gets</h1>' +
        '<p class="lede">A customer fills in a brief before the chair. You get the answers in their words, the cut they picked, and the exact lines to say. No sign-in, nothing to install.</p>' +
      '</div>' +
      '<div class="card"><div class="pad">' +
        '<p class="eyebrow">Counts on this device</p>' +
        '<div class="answer-grid" style="margin-top:12px">' +
          '<div><div class="k">Briefs</div><div class="v">' + briefs.length + '</div></div>' +
          '<div><div class="k">Customers</div><div class="v">' + customers.length + '</div></div>' +
          '<div><div class="k">Came back</div><div class="v">' + returned + '</div></div>' +
          '<div><div class="k">With a photo</div><div class="v">' + withPhoto + '</div></div>' +
        '</div>' +
        '<p class="small" style="margin-top:12px">These are counts for this browser on this device. They are not the salon\'s numbers, and no other phone reports into them.</p>' +
        (demo ? '<p class="small" style="margin-top:6px">' + demo + ' of these are the sample briefs that come with the demo. Sample photos are marked in the list.</p>' : '') +
      '</div></div>' +
      '<div class="card" style="margin-top:14px"><div class="pad">' +
        '<p class="eyebrow">The counter code</p>' +
        '<p class="small" style="margin-top:8px">Print this and put it at the counter. A customer scans it, fills in a brief, and shows you the code on their screen.</p>' +
        '<div class="qrwrap">' + qrSVG(link, 'Counter code') + '</div>' +
        '<p class="tiny" style="margin-top:10px">' + esc(link.replace(/^https?:\/\//, '')) + '</p>' +
      '</div></div>' +
      '<div class="card" style="margin-top:14px"><div class="pad">' +
        '<p class="eyebrow">What you cannot see</p>' +
        '<p class="small" style="margin-top:8px">Every brief lives in the browser that made it, on the customer\'s phone. There is no server, so this screen counts only the briefs that were opened on this phone - yours, the chair\'s, or the ones customers sent you a link for. A brief that stays on someone else\'s phone will never appear here, and clearing this browser\'s data clears this list.</p>' +
      '</div></div>' +
      '<div class="footer-actions">' +
        '<button class="btn accent" data-act="nav" data-to="/barber">Open today\'s chair</button>' +
      '</div>' +
      '<div class="footer-note">Nothing here is sent anywhere on its own.</div>',
      { title: 'Owner view', back: false }
    );
  }

  function viewPortfolio() {
    const items = store.briefs.filter(function (b) { return b.before && b.after; })
      .sort(function (a, b) { return b.createdAt - a.createdAt; });
    screen(
      '<div class="block" style="padding-top:8px">' +
        '<div class="between"><div><p class="eyebrow">' + D.SALON.name + '</p>' +
        '<h1 class="display" style="font-size:28px;margin-top:4px">Portfolio</h1></div>' +
        '<div class="pill">' + items.length + ' results</div></div>' +
        '<p class="lede" style="margin-top:10px">Every finished brief with photos, ready to show the next customer.</p>' +
        '<p class="small" style="margin-top:6px;opacity:.75">Sample photos in this demo.</p>' +
      '</div>' +
      (items.length ? '<div class="pf-grid">' + items.map(function (b) {
        return '<div class="pf" data-act="nav" data-to="/result/' + b.id + '">' +
          '<div class="pair">' +
            '<div class="cell"><img src="' + b.before + '" alt=""><span class="tag">Photo</span></div>' +
            '<div class="cell"><img src="' + b.after + '" alt=""><span class="tag">Style</span></div>' +
          '</div>' +
          '<div class="cap"><div class="n">' + D.style(b.dirs[0]).name + '</div>' +
          '<div class="d">' + (b.demo ? 'Sample · ' : '') + SH.dateLabel(b.createdAt) + ' · ' + serviceName(b.service) + '</div></div>' +
        '</div>';
      }).join('') + '</div>' :
        '<div class="card"><div class="empty"><div class="ico">◎</div><p style="font-weight:600;color:var(--ink);margin:0 0 4px">Nothing here yet</p>' +
        '<p class="small">Finish a brief and add before and after photos. They collect here.</p></div></div>') +
      '<div class="grow"></div>' +
      '<div class="footer-actions"><button class="btn soft" data-act="nav" data-to="/barber">Back to today</button></div>',
      { title: 'Portfolio', back: false }
    );
  }

  function viewShared(code) {
    let b = store.briefs.filter(function (x) { return x.code === code; })[0];
    if (!b) {
      const decoded = decodeBrief(code);
      if (!decoded) { toast('That link is not readable.'); return go('/barber'); }
      decoded.code = code;
      decoded.id = 's' + code.slice(0, 6);
      store.briefs.unshift(decoded);
      save();
      b = decoded;
      toast('Brief added to today');
    }
    go('/barber/b/' + b.id);
  }

  /* ---------------- dev: overlay sheet ---------------- */
  function viewOverlays() {
    const ids = window.SB_OVERLAYS.ids;
    screen(
      '<div class="block"><h1 class="display">Overlay sheet</h1>' +
      '<div class="photo-grid">' + ids.map(function (id) {
        return '<div style="position:relative;aspect-ratio:1/1;background:#e9e1d4;border-radius:10px;overflow:hidden">' +
          '<img src="img/curtain.jpg" style="width:100%;height:100%;object-fit:cover;position:absolute;inset:0;opacity:.55">' +
          '<img src="' + window.SB_OVERLAYS.dataURL(id) + '" style="position:absolute;inset:0;width:100%;height:100%">' +
          '<span style="position:absolute;bottom:2px;left:4px;font-size:10px;background:#fff;padding:1px 4px;border-radius:4px">' + id + '</span>' +
        '</div>';
      }).join('') + '</div></div>',
      { title: 'Overlays', back: false }
    );
  }

  /* ---------------- routing ---------------- */
  function go(path) {
    if (('#' + path) === location.hash) { render(); return; }
    location.hash = path;
  }

  function render() {
    const path = (location.hash || '#/').replace(/^#/, '');
    const parts = path.split('/').filter(Boolean);
    tryon = null;
    if (parts[0] !== 'cam') stopCam();
    if (!parts.length) return viewWelcome();
    if (parts[0] === 'service') return viewService();
    if (parts[0] === 'photo') return viewPhoto();
    if (parts[0] === 'all') return viewAll();
    if (parts[0] === 'cam') return viewCam();
    if (parts[0] === 'read') return viewRead();
    if (parts[0] === 'q') return viewQuestion(parseInt(parts[1] || '0', 10));
    if (parts[0] === 'note') return viewNote();
    if (parts[0] === 'photos') return viewPhotos();
    if (parts[0] === 'tryon') return viewTryOn();
    if (parts[0] === 'making') return viewMaking();
    if (parts[0] === 'brief') return viewBrief(parts[1]);
    if (parts[0] === 'barber') {
      if (parts[1] === 'b') return viewBarberBrief(parts[2]);
      if (parts[1] === 'customer') return viewCustomer(parts[2]);
      if (parts[1] === 'capture') return viewCapture(parts[2]);
      return viewBarber();
    }
    if (parts[0] === 'owner') return viewOwner();
    if (parts[0] === 'portfolio') return viewPortfolio();
    if (parts[0] === 'result') return viewResult(parts[1]);
    if (parts[0] === 'b') return viewShared(parts[1]);
    if (parts[0] === '__overlays') return viewOverlays();
    return viewWelcome();
  }

  /* ---------------- actions ---------------- */
  function newDraft(service) {
    return { service: service, answers: { len: null, hair: null, face: null, time: null, dislikes: [], note: '' }, refs: [], selfie: null, shot: null, tryonStyle: null, read: null, readShot: null, readFail: null, readEdit: null };
  }

  document.addEventListener('change', function (e) {
    const sn = e.target.closest('[data-act="share-name"]');
    if (sn) {
      const bb = briefById(sn.getAttribute('data-id'));
      if (bb) {
        bb.shareName = (sn.value || '').trim().slice(0, 30);
        bb.code = encodeBrief(bb);
        save();
        render();
        toast(bb.shareName ? 'Your name will be in the link' : 'Your name is out of the link');
      }
      return;
    }
    const el = e.target.closest('[data-act="name-customer"]');
    if (!el) return;
    const id = el.getAttribute('data-id');
    const c = customerById(id);
    if (!c) return;
    c.name = el.value.trim().slice(0, 40);
    save();
    toast(c.name ? 'Saved as ' + c.name : 'Name cleared');
  });

  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.getAttribute('data-act');
    const id = el.getAttribute('data-id');

    if (act === 'nav') { go(el.getAttribute('data-to')); return; }
    if (act === 'back') { history.length > 1 ? history.back() : go('/'); return; }

    if (act === 'service') {
      draft = newDraft(id);
      saveDraft();
      go('/photo');
      return;
    }
    if (act === 'read-photo') {
      const mode = el.getAttribute('data-mode');
      if (mode === 'camera' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) { go('/cam'); return; }
      pickFile(mode, false, function (dataUrl) {
        if (!draft) return;
        draft.selfie = dataUrl;
        draft.read = null;
        draft.readShot = null;
        draft.readFail = null;
        draft.readEdit = null;
        saveDraft();
        go('/read');
      });
      return;
    }
    if (act === 'cam-gallery') { stopCam(); pickFile('gallery', false, function (dataUrl) {
        if (!draft) return; draft.selfie = dataUrl; draft.read = null; draft.readShot = null;
        draft.readFail = null; draft.readEdit = null; saveDraft(); go('/read');
      }); return; }
    if (act === 'cam-shoot') {
      const video = document.getElementById('cam');
      if (!video || !video.videoWidth) return;
      const c = document.createElement('canvas');
      const scale = Math.min(1, 1024 / Math.max(video.videoWidth, video.videoHeight));
      c.width = Math.round(video.videoWidth * scale);
      c.height = Math.round(video.videoHeight * scale);
      c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
      const url = c.toDataURL('image/jpeg', 0.92);
      stopCam();
      draft.selfie = url; draft.read = null; draft.readShot = null;
      draft.readFail = null; draft.readEdit = null; saveDraft(); go('/read');
      return;
    }
    if (act === 'read-edit') {
      const key = el.getAttribute('data-key');
      draft.readEdit = draft.readEdit === key ? null : key;
      render();
      return;
    }
    if (act === 'read-set') {
      const key = el.getAttribute('data-key');
      draft.answers[key] = id;
      draft.readEdit = null;
      saveDraft();
      render();
      return;
    }
    if (act === 'read-confirm') {
      if (draft.service === 'beard') {
        if (!draft.answers.blen) { draft.readEdit = 'blen'; render(); toast('Pick your beard length'); return; }
        go('/q/1');
        return;
      }
      if (!draft.answers.hair) {
        draft.readEdit = 'hair';
        render();
        toast('Pick how your hair sits');
        return;
      }
      const order = ['len', 'face'];
      for (let k = 0; k < order.length; k++) {
        if (!draft.answers[order[k]]) { go('/q/' + (order[k] === 'len' ? 0 : 2)); return; }
      }
      go('/q/3');
      return;
    }
    if (act === 'read-manual') {
      if (draft) {
        draft.read = null;
        draft.readEdit = null;
        draft.readFail = null;
        saveDraft();
      }
      go('/q/0');
      return;
    }
    if (act === 'read-retake') { go('/photo'); return; }
    if (act === 'answer') {
      const key = el.getAttribute('data-key');
      draft.answers[key] = id;
      saveDraft();
      const idx = (D.questionsFor ? D.questionsFor(draft.service) : D.QUESTIONS).map(function (q) { return q.key; }).indexOf(key);
      setTimeout(function () { go('/q/' + (idx + 1)); }, 140);
      return;
    }
    if (act === 'dislike') {
      const arr = draft.answers.dislikes;
      const i = arr.indexOf(id);
      if (i > -1) arr.splice(i, 1); else arr.push(id);
      saveDraft();
      el.classList.toggle('sel');
      return;
    }
    if (act === 'note-next') {
      const v = document.getElementById('note');
      draft.answers.note = (v && v.value || '').trim().slice(0, 120);
      saveDraft();
      go('/photos');
      return;
    }
    if (act === 'note-skip') { draft.answers.note = ''; saveDraft(); go('/photos'); return; }

    if (act === 'pick-ref') {
      const refs = draft.refs;
      const i = refs.indexOf(id);
      if (i > -1) refs.splice(i, 1);
      else if (refs.length < 3) refs.push(id);
      else { toast('Three is the limit. Tap one to remove it first.'); return; }
      saveDraft();
      render();
      return;
    }
    if (act === 'remove-ref') {
      draft.refs.splice(parseInt(el.getAttribute('data-i'), 10), 1);
      saveDraft();
      render();
      return;
    }
    if (act === 'upload-ref') {
      pickFile('gallery', true, function (dataUrl) {
        draft.uploads = draft.uploads || [];
        draft.uploads.push(dataUrl);
        draft.refs.push('upload:' + (draft.uploads.length - 1));
        saveDraft();
        render();
      });
      return;
    }
    if (act === 'selfie') {
      const mode = el.getAttribute('data-mode');
      pickFile(mode, false, function (dataUrl) {
        draft.selfie = dataUrl;
        saveDraft();
        render();
      });
      return;
    }
    if (act === 'selfie-retake') { draft.selfie = null; saveDraft(); render(); return; }

    if (act === 'tryon-style') {
      draft.tryonStyle = id;
      saveDraft();
      const s = D.style(id);
      if (tryon) tryon.setStyle(s.overlay, s.hairColor || null);
      app.querySelectorAll('.styleswatch').forEach(function (n) {
        n.classList.toggle('sel', n.getAttribute('data-id') === id);
      });
      return;
    }
    if (act === 'tryon-nudge' && tryon) { tryon.nudge(el.getAttribute('data-kind')); return; }
    if (act === 'tryon-toggle' && tryon) {
      const on = tryon.toggle();
      el.innerHTML = '<span class="dot"></span>' + (on ? 'Style on' : 'Style off');
      el.classList.toggle('off', !on);
      return;
    }
    if (act === 'tryon-reset' && tryon) { tryon.reset(); return; }
    if (act === 'tryon-done') {
      if (tryon) draft.shot = tryon.shot();
      saveDraft();
      go('/making');
      return;
    }

    if (act === 'lang') {
      if (window.SB_LANG) { window.SB_LANG.set(window.SB_LANG.lang === 'hi' ? 'en' : 'hi'); render(); }
      return;
    }
    if (act === 'copy-say') {
      const s = D.style(id);
      SH.copy(window.SB_LANG ? window.SB_LANG.say(s) : s.say).then(function () { toast('Copied'); });
      return;
    }
    if (act === 'share-brief') {
      const b = briefById(id);
      shareBrief(b);
      return;
    }
    if (act === 'share-compare') {
      const b = briefById(id);
      toast('Making the card');
      SH.compareCard(b).then(function (url) {
        const text = 'Your photo next to the three references · ' + D.SALON.name + '\n' + briefLink(b);
        SH.nativeShare(text, url).then(function (ok) { if (!ok) SH.download(url, 'style-comparison.jpg'); });
      });
      return;
    }
    if (act === 'copy-link') {
      const b = briefById(id);
      SH.copy(briefLink(b)).then(function () { toast('Link copied'); });
      return;
    }
    if (act === 'save-image') {
      const b = briefById(id);
      toast('Making the image');
      SH.briefCard(b).then(function (url) { SH.download(url, 'style-brief.jpg'); });
      return;
    }
    if (act === 'open-brief') { go('/barber/b/' + id); return; }
    if (act === 'mark-seen') {
      const b = briefById(id);
      b.status = 'seen'; save(); render(); toast('Marked as seen');
      return;
    }
    if (act === 'capture-photo') {
      const kind = el.getAttribute('data-kind');
      pickFile('camera', false, function (dataUrl) {
        const b = briefById(location.hash.split('/').pop());
        if (!b) return;
        b[kind] = dataUrl; save(); render();
      });
      return;
    }
    if (act === 'save-capture') {
      const b = briefById(id);
      const noteEl = document.getElementById('result-note');
      b.resultNote = (noteEl && noteEl.value || '').trim().slice(0, 90);
      if (!b.before || !b.after) { toast('Add both photos first'); return; }
      b.status = 'done';
      save();
      go('/result/' + b.id);
      return;
    }
    if (act === 'share-result') {
      const b = briefById(id);
      toast('Making the card');
      SH.resultCard(b).then(function (url) {
        const text = 'Your cut at ' + D.SALON.name + '. Thanks for the brief.\n' + briefLink(b);
        SH.nativeShare(text, url).then(function (ok) { if (!ok) SH.whatsapp(text); });
      });
      return;
    }
    if (act === 'save-result') {
      const b = briefById(id);
      SH.resultCard(b).then(function (url) { SH.download(url, 'result.jpg'); });
      return;
    }
    if (act === 'result-card') {
      const b = briefById(id);
      SH.resultCard(b).then(function (url) {
        SH.nativeShare('Before and after · ' + D.SALON.name, url).then(function (ok) {
          if (!ok) SH.download(url, 'result.jpg');
        });
      });
      return;
    }
  });

  function shareBrief(b) {
    if (!b) return;
    toast('Making the card');
    SH.briefCard(b).then(function (card) {
      const text = briefText(b);
      SH.nativeShare(text, card).then(function (ok) {
        if (ok) return;
        /* no native share with files: save the card, then open WhatsApp so it can be attached */
        SH.download(card, 'style-brief.jpg');
        toast('Card saved to your photos. Attach it in WhatsApp.');
        SH.whatsapp(text);
      });
    });
  }

  function pickFile(mode, multiple, cb) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (mode === 'camera') input.setAttribute('capture', 'user');
    if (multiple) input.multiple = true;
    input.style.display = 'none';
    document.body.appendChild(input);
    input.addEventListener('change', function () {
      const files = Array.from(input.files || []);
      if (!files.length) { input.remove(); return; }
      const done = files.length;
      let n = 0;
      files.forEach(function (f, i) {
        downscale(f, 1024).then(function (url) {
          cb(url, i);
          n++;
          if (n === done) input.remove();
        }).catch(function () { input.remove(); });
      });
    });
    input.click();
  }

  /* ---------------- boot ---------------- */
  seed();
  window.addEventListener('hashchange', render);
  if (!location.hash) {
    // keep a shared link working: only default to welcome when there is no hash
    location.hash = '/';
  }
  render();
  window.SB_APP = { store: store, go: go, recommend: recommend };
})();
