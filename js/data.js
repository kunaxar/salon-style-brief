/* Content for the demo salon and the style library. All copy is written for the customer. */
(function () {
  const SALON = {
    id: 'fade-room',
    name: 'Fade Room',
    area: 'C-Scheme, Jaipur',
    hours: 'Open today until 9 pm',
    counter: 'Counter QR · Chair 2'
  };

  const ink = '#17140f';
  const art = {
    haircut: '<svg viewBox="0 0 120 96" fill="none"><path d="M40 26l40 40M80 26L40 66" stroke="' + ink + '" stroke-width="2.6" stroke-linecap="round"/><circle cx="34" cy="72" r="7" stroke="' + ink + '" stroke-width="2.6"/><circle cx="86" cy="72" r="7" stroke="' + ink + '" stroke-width="2.6"/><path d="M46 52c0-14 6-24 14-24s14 10 14 24" stroke="' + ink + '" stroke-width="2.6" stroke-linecap="round" stroke-opacity=".35"/></svg>',
    beard: '<svg viewBox="0 0 120 96" fill="none"><path d="M32 40c0-13 9-22 22-22s22 9 22 22" stroke="' + ink + '" stroke-width="2.6" stroke-linecap="round"/><path d="M44 46c0 24 6 38 16 38s16-14 16-38c-4 9-9 13-16 13s-12-4-16-13z" fill="' + ink + '" fill-opacity=".18" stroke="' + ink + '" stroke-width="2.6" stroke-linejoin="round"/><path d="M50 34c3-4 6-6 10-6s7 2 10 6" stroke="' + ink + '" stroke-width="2.6" stroke-linecap="round"/><path d="M56 62c3-2 6-2 8 0" stroke="' + ink + '" stroke-width="2.4" stroke-linecap="round"/></svg>',
    colour: '<svg viewBox="0 0 120 96" fill="none"><path d="M40 44c0-14 9-24 20-24s20 10 20 24c-5-8-11-11-20-11s-15 3-20 11z" fill="' + ink + '" fill-opacity=".2" stroke="' + ink + '" stroke-width="2.6" stroke-linejoin="round"/><path d="M50 44c0-9 4-15 10-15s10 6 10 15" stroke="' + ink + '" stroke-width="2.6"/><rect x="84" y="46" width="16" height="22" rx="4" stroke="' + ink + '" stroke-width="2.6"/><path d="M88 52h8M88 58h8M88 64h8" stroke="' + ink + '" stroke-width="2.2" stroke-linecap="round"/><path d="M92 68v10" stroke="' + ink + '" stroke-width="2.6" stroke-linecap="round"/></svg>'
  };

  const SERVICES = [
    { id: 'haircut', name: 'Haircut', sub: 'Cut, shape, styling', art: art.haircut },
    { id: 'beard', name: 'Beard', sub: 'Trim, shape, line-up', art: art.beard },
    { id: 'colour', name: 'Colour', sub: 'Grey cover, tone, highlights', art: art.colour }
  ];

  /* ---- visual art for the questions ---- */
  function head(hairPath, extra) {
    return '<svg viewBox="0 0 120 92" fill="none">' +
      '<ellipse cx="60" cy="50" rx="19" ry="24" fill="#efe8dc" stroke="' + ink + '" stroke-width="2.2"/>' +
      '<path d="' + hairPath + '" fill="' + ink + '" fill-opacity=".88" stroke="none"/>' +
      (extra || '') + '</svg>';
  }

  const LENGTHS = [
    { id: 'buzz', label: 'Buzz cut', sub: 'Clipper short', art: head('M43 44c0-12 7-18 17-18s17 6 17 18c-4-5-10-7-17-7s-13 2-17 7z') },
    { id: 'short', label: 'Short', sub: 'Above the ears', art: head('M39 52c0-17 9-26 21-26s21 9 21 26c0 4-1 6-1 6-3-9-10-14-20-14s-17 5-20 14c0 0-1-2-1-6z') },
    { id: 'medium', label: 'Medium', sub: 'Covers the ears', art: head('M37 54c0-19 10-29 23-29s23 10 23 29c0 7-1 11-2 14-3-11-11-17-21-17s-18 6-21 17c-1-3-2-7-2-14z') + '<path d="M38 56c-2 8-2 14 0 18 3-2 4-8 4-14zM82 56c2 8 2 14 0 18-3-2-4-8-4-14z" fill="#17140f" fill-opacity=".88"/>' },
    { id: 'long', label: 'Long', sub: 'Past the jaw', art: head('M36 52c0-20 10-31 24-31s24 11 24 31c0 8-1 13-2 17-3-12-11-18-22-18s-19 6-22 18c-1-4-2-9-2-17z') + '<path d="M36 58c-3 16-3 26-1 34 4-4 6-14 6-26zM84 58c3 16 3 26 1 34-4-4-6-14-6-26z" fill="#17140f" fill-opacity=".88"/>' }
  ];

  const HAIR_TYPES = [
    { id: 'straight', label: 'Straight', sub: 'Falls flat', art: '<svg viewBox="0 0 120 92" fill="none" stroke="' + ink + '" stroke-width="2.2" stroke-linecap="round"><path d="M34 34h52M34 46h52M34 58h52"/><path d="M44 34v34M60 34v34M76 34v34" stroke-opacity=".35"/></svg>' },
    { id: 'wavy', label: 'Wavy', sub: 'Soft bends', art: '<svg viewBox="0 0 120 92" fill="none" stroke="' + ink + '" stroke-width="2.2" stroke-linecap="round"><path d="M32 36c6-6 12-6 18 0s12 6 18 0 12-6 18 0"/><path d="M32 50c6-6 12-6 18 0s12 6 18 0 12-6 18 0"/><path d="M32 64c6-6 12-6 18 0s12 6 18 0 12-6 18 0"/></svg>' },
    { id: 'curly', label: 'Curly', sub: 'Loose rings', art: '<svg viewBox="0 0 120 92" fill="none" stroke="' + ink + '" stroke-width="2.2"><circle cx="44" cy="40" r="9"/><circle cx="62" cy="34" r="10"/><circle cx="80" cy="42" r="9"/><circle cx="52" cy="58" r="10"/><circle cx="72" cy="60" r="10"/></svg>' },
    { id: 'coily', label: 'Coily', sub: 'Tight curls', art: '<svg viewBox="0 0 120 92" fill="none" stroke="' + ink + '" stroke-width="2"><circle cx="42" cy="34" r="6"/><circle cx="54" cy="28" r="6"/><circle cx="68" cy="28" r="6"/><circle cx="80" cy="35" r="6"/><circle cx="38" cy="48" r="6"/><circle cx="50" cy="42" r="6"/><circle cx="64" cy="42" r="6"/><circle cx="76" cy="46" r="6"/><circle cx="46" cy="58" r="6"/><circle cx="60" cy="56" r="6"/><circle cx="74" cy="58" r="6"/></svg>' }
  ];

  function face(shape) {
    const shapes = {
      oval: '<ellipse cx="60" cy="48" rx="17" ry="23"/>',
      round: '<circle cx="60" cy="48" r="21"/>',
      square: '<rect x="40" y="28" width="40" height="42" rx="12"/>',
      heart: '<path d="M60 70c-11-6-19-14-19-24 0-9 7-15 15-15 2 0 3 1 4 2 1-1 2-2 4-2 8 0 15 6 15 15 0 10-8 18-19 24z"/>',
      long: '<rect x="45" y="24" width="30" height="50" rx="15"/>'
    };
    return '<svg viewBox="0 0 120 92" fill="none"><g stroke="' + ink + '" stroke-width="2.2">' + shapes[shape] +
      '<path d="M42 46h-3M81 46h3" stroke-linecap="round"/></g></svg>';
  }

  const FACES = [
    { id: 'oval', label: 'Oval', sub: 'Balanced, slightly longer', art: face('oval') },
    { id: 'round', label: 'Round', sub: 'Fuller cheeks', art: face('round') },
    { id: 'square', label: 'Square', sub: 'Strong jaw', art: face('square') },
    { id: 'heart', label: 'Heart', sub: 'Wider forehead', art: face('heart') },
    { id: 'long', label: 'Long', sub: 'Narrow, longer face', art: face('long') }
  ];

  const TIMES = [
    { id: 'under2', label: 'Under 2 min', sub: 'Out of bed and go', art: '<svg viewBox="0 0 120 92" fill="none" stroke="' + ink + '" stroke-width="2.2"><circle cx="60" cy="46" r="20"/><path d="M60 34v12l8 5" stroke-linecap="round"/><path d="M54 18h12" stroke-linecap="round"/></svg>' },
    { id: '2to5', label: '2–5 min', sub: 'A little product', art: '<svg viewBox="0 0 120 92" fill="none" stroke="' + ink + '" stroke-width="2.2"><circle cx="60" cy="46" r="20"/><path d="M60 34v12l-9 6" stroke-linecap="round"/><path d="M54 18h12" stroke-linecap="round"/><circle cx="88" cy="26" r="4"/></svg>' },
    { id: '5to15', label: '5–15 min', sub: 'Drying and styling', art: '<svg viewBox="0 0 120 92" fill="none" stroke="' + ink + '" stroke-width="2.2"><circle cx="60" cy="46" r="20"/><path d="M60 34v12l9 9" stroke-linecap="round"/><path d="M54 18h12" stroke-linecap="round"/><path d="M26 30l6 4M94 30l-6 4" stroke-linecap="round"/></svg>' },
    { id: 'whatever', label: 'As long as it takes', sub: 'I will put the work in', art: '<svg viewBox="0 0 120 92" fill="none" stroke="' + ink + '" stroke-width="2.2"><circle cx="60" cy="46" r="20"/><path d="M60 34v14" stroke-linecap="round"/><path d="M50 56h20" stroke-linecap="round"/><path d="M54 18h12" stroke-linecap="round"/><path d="M34 66l-4 6M86 66l4 6" stroke-linecap="round"/></svg>' }
  ];

  const DISLIKES = [
    { id: 'tooShortTop', label: 'Too short on top' },
    { id: 'sidesPuffy', label: 'Sides puffed out' },
    { id: 'fadeUneven', label: 'Fade was not blended' },
    { id: 'frontEyes', label: 'Front kept falling in my eyes' },
    { id: 'flat', label: 'Looked flat' },
    { id: 'slowStyle', label: 'Took ages to style' },
    { id: 'notWhatAsked', label: 'Was not what I asked for' },
    { id: 'nothing', label: 'Nothing, last cut was fine' }
  ];

  const QUESTIONS = [
    { key: 'len', title: 'How long is your hair right now?', sub: 'Pick the closest one. No need to measure.', options: LENGTHS, cols: 2 },
    { key: 'hair', title: 'How does your hair usually sit?', sub: 'Straight from the wash, without product.', options: HAIR_TYPES, cols: 2 },
    { key: 'face', title: 'Which face shape is closest?', sub: 'Look at the jaw and the forehead.', options: FACES, cols: 3 },
    { key: 'time', title: 'How long will you spend on it each morning?', sub: 'Be honest. This decides how much styling the cut needs.', options: TIMES, cols: 2 }
  ];



  /* small line drawings for the beard questions: a jaw outline plus the beard mass */
  function bface(inner) {
    return '<svg viewBox="0 0 120 96" fill="none" stroke="' + ink + '" stroke-width="2.4" stroke-linejoin="round">' +
      '<path d="M36 34c0-11 10-19 24-19s24 8 24 19" stroke-linecap="round"/>' +
      '<path d="M36 34c0 26 10 44 24 44s24-18 24-44"/>' + inner + '</svg>';
  }
  const BEARD_ART = {
    clean: bface('<path d="M44 52c6 6 26 6 32 0" stroke-opacity=".25"/>'),
    stubble: bface('<path d="M40 46c2 20 10 30 20 30s18-10 20-30c-5 9-11 13-20 13s-15-4-20-13z" fill="' + ink + '" fill-opacity=".12"/>'),
    short: bface('<path d="M38 44c1 22 11 34 22 34s21-12 22-34c-5 10-12 15-22 15s-17-5-22-15z" fill="' + ink + '" fill-opacity=".26"/>'),
    full: bface('<path d="M36 40c0 28 12 40 24 40s24-12 24-40c-6 12-13 18-24 18s-18-6-24-18z" fill="' + ink + '" fill-opacity=".42"/>'),
    patchy: bface('<circle cx="50" cy="58" r="4" fill="' + ink + '" fill-opacity=".3"/><circle cx="64" cy="52" r="3" fill="' + ink + '" fill-opacity=".3"/><circle cx="72" cy="62" r="4" fill="' + ink + '" fill-opacity=".3"/><circle cx="58" cy="70" r="3" fill="' + ink + '" fill-opacity=".3"/>'),
    even: bface('<path d="M38 44c1 22 11 34 22 34s21-12 22-34c-5 10-12 15-22 15s-17-5-22-15z" fill="' + ink + '" fill-opacity=".3"/>'),
    strong: bface('<path d="M34 38c0 30 13 44 26 44s26-14 26-44c-6 13-14 19-26 19s-20-6-26-19z" fill="' + ink + '" fill-opacity=".5"/>'),
    cheekhigh: bface('<path d="M38 40c6 6 14 9 22 9s16-3 22-9" stroke-width="3"/><path d="M40 46c1 22 10 32 20 32s19-10 20-32" fill="' + ink + '" fill-opacity=".18"/>'),
    cheeknatural: bface('<path d="M38 48c6 4 14 6 22 6s16-2 22-6" stroke-width="3" stroke-dasharray="3 4"/><path d="M40 52c1 20 10 28 20 28s19-8 20-28" fill="' + ink + '" fill-opacity=".18"/>'),
    necksharp: bface('<path d="M40 44c1 20 9 28 20 28s19-8 20-28" fill="' + ink + '" fill-opacity=".18"/><path d="M40 72h40" stroke-width="3"/>')
  };


  const BEARD_DISLIKES = [
    { id: 'bcheeks', label: 'Too much off the cheeks' },
    { id: 'bline', label: 'Line was uneven' },
    { id: 'bneck', label: 'Neck line too high' },
    { id: 'bpatch', label: 'Patchy spots showed' },
    { id: 'bnothing', label: 'Nothing, last one was fine' }
  ];

  const COLOUR_DISLIKES = [
    { id: 'cwarm', label: 'Came out too warm' },
    { id: 'cgrey', label: 'Grey showed through' },
    { id: 'cdark', label: 'Came out too dark' },
    { id: 'cfade', label: 'Faded within a fortnight' },
    { id: 'cnothing', label: 'Nothing, last one was fine' }
  ];

  function dislikesFor(service) {
    if (service === 'beard') return BEARD_DISLIKES;
    if (service === 'colour') return COLOUR_DISLIKES;
    return DISLIKES;
  }

  const BEARD_LENGTHS = [
    { id: 'clean', art: BEARD_ART.clean, label: 'Clean shaven', sub: 'Or a day of stubble' },
    { id: 'stubble', art: BEARD_ART.stubble, label: 'Stubble', sub: 'Under a week' },
    { id: 'short', label: 'Short beard', sub: 'Trimmed close' },
    { id: 'full', art: BEARD_ART.full, label: 'Full beard', sub: 'A few centimetres or more' }
  ];

  const BEARD_GROWTH = [
    { id: 'patchy', art: BEARD_ART.patchy, label: 'Patchy', sub: 'Thin on the cheeks or chin' },
    { id: 'even', art: BEARD_ART.even, label: 'Even', sub: 'Covers without gaps' },
    { id: 'strong', art: BEARD_ART.strong, label: 'Strong', sub: 'Dense and fast growing' }
  ];

  const BEARD_LINES = [
    { id: 'cheekhigh', art: BEARD_ART.cheekhigh, label: 'Cheek line high', sub: 'Sharper, higher on the cheek' },
    { id: 'cheeknatural', art: BEARD_ART.cheeknatural, label: 'Cheek line natural', sub: 'Follow how it grows' },
    { id: 'necksharp', art: BEARD_ART.necksharp, label: 'Neck line sharp', sub: 'Clean line under the jaw' }
  ];

  const BEARD_QUESTIONS = [
    { key: 'blen', title: 'How much beard do you have now?', sub: 'Pick the closest one.', options: BEARD_LENGTHS, cols: 2 },
    { key: 'grow', title: 'How does your beard grow?', sub: 'Patchy is common. It changes what is worth doing.', options: BEARD_GROWTH, cols: 2 },
    { key: 'line', title: 'Where do you want the lines?', sub: 'The cheek and the neck decide how the beard reads.', options: BEARD_LINES, cols: 2 }
  ];



  /* colour swatches: one circle, with the grey share drawn as a wedge of the actual size */
  function swatch(dark, light, frac, extra) {
    const r = 30, cx = 60, cy = 48;
    let wedge = '';
    if (frac > 0) {
      const a = frac * Math.PI * 2 - Math.PI / 2;
      const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
      const large = frac > 0.5 ? 1 : 0;
      wedge = '<path d="M' + cx + ' ' + cy + ' L' + cx + ' ' + (cy - r) +
        ' A' + r + ' ' + r + ' 0 ' + large + ' 1 ' + x.toFixed(1) + ' ' + y.toFixed(1) +
        ' Z" fill="' + light + '"/>';
    }
    return '<svg viewBox="0 0 120 96" fill="none">' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + dark + '"/>' +
      wedge + (extra || '') +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" stroke="' + ink + '" stroke-width="2.4"/></svg>';
  }
  const GREY_ART = {
    none: swatch('#2b2118', '#cfc7bd', 0),
    some: swatch('#2b2118', '#cfc7bd', 0.3),
    half: swatch('#2b2118', '#cfc7bd', 0.5),
    most: swatch('#2b2118', '#cfc7bd', 0.85)
  };
  const HIST_ART = {
    never: swatch('#2b2118', '#cfc7bd', 0, '<circle cx="60" cy="48" r="8" fill="none" stroke="#f7f3ec" stroke-width="2.4"/>'),
    box: swatch('#2b2118', '#cfc7bd', 0.5, '<path d="M40 40h40" stroke="#f7f3ec" stroke-width="3"/>'),
    salon: swatch('#2b2118', '#cfc7bd', 0.5, '<path d="M40 38h40M40 58h40" stroke="#f7f3ec" stroke-width="3"/>'),
    unsure: swatch('#2b2118', '#cfc7bd', 0.5, '<text x="60" y="58" text-anchor="middle" font-size="26" fill="#f7f3ec" font-family="Georgia,serif">?</text>')
  };
  const TARGET_ART = {
    cover: swatch('#2b2118', '#2b2118', 0),
    blend: swatch('#5a534c', '#cfc7bd', 0.5),
    darker: swatch('#171310', '#171310', 0),
    brighter: swatch('#8a5a33', '#c8935a', 0.5)
  };
  const COLOUR_GREY = [
    { id: 'none', art: GREY_ART.none, label: 'No grey', sub: 'Still fully dark' },
    { id: 'some', art: GREY_ART.some, label: 'A little grey', sub: 'Temples or sides' },
    { id: 'half', art: GREY_ART.half, label: 'Half and half', sub: 'Evenly mixed' },
    { id: 'most', art: GREY_ART.most, label: 'Mostly grey', sub: 'More grey than dark' }
  ];

  const COLOUR_HISTORY = [
    { id: 'never', art: HIST_ART.never, label: 'Never coloured', sub: 'First time' },
    { id: 'box', art: HIST_ART.box, label: 'Box dye at home', sub: 'From a packet' },
    { id: 'salon', art: HIST_ART.salon, label: 'Salon colour before', sub: 'Done in a chair' },
    { id: 'unsure', art: HIST_ART.unsure, label: 'Not sure', sub: 'Cannot remember' }
  ];

  const COLOUR_TARGET = [
    { id: 'cover', art: TARGET_ART.cover, label: 'Cover the grey', sub: 'One even shade' },
    { id: 'blend', art: TARGET_ART.blend, label: 'Blend it in', sub: 'Soften, do not hide' },
    { id: 'darker', art: TARGET_ART.darker, label: 'Go darker', sub: 'Deepen the shade' },
    { id: 'brighter', art: TARGET_ART.brighter, label: 'Lighter or brighter', sub: 'Lift or add tone' }
  ];

  const COLOUR_QUESTIONS = [
    { key: 'cgrey', title: 'How much grey do you have?', sub: 'This decides whether it gets covered or blended.', options: COLOUR_GREY, cols: 2 },
    { key: 'chist', title: 'Have you coloured it before?', sub: 'Old colour changes what a salon can do in one visit.', options: COLOUR_HISTORY, cols: 2 },
    { key: 'ctarget', title: 'What do you want from the colour?', sub: 'Pick the one that matters most.', options: COLOUR_TARGET, cols: 2 }
  ];

  function questionsFor(service) {
    if (service === 'beard') return BEARD_QUESTIONS;
    if (service === 'colour') return COLOUR_QUESTIONS;
    return QUESTIONS;
  }

  /* ---- style library ---- */
  const STYLES = [
    {
      id: 'crop', name: 'Textured crop', service: 'haircut', img: 'img/crop.jpg', overlay: 'crop', family: 'short',
      faces: ['oval', 'round', 'square'], hair: ['straight', 'wavy'], len: ['short', 'medium'], time: ['under2', '2to5'],
      why: 'Short sides and a slightly forward top keep the shape tidy, and it grows out for about six weeks before it needs a touch-up.',
      say: 'Number one on the sides and back, blended soft, no hard line. Leave about four centimetres on top, cut it choppy so it sits forward. Square the front off but do not take it too short.',
      tags: { flat: 2, slowStyle: 2 }
    },
    {
      id: 'fade', name: 'Mid fade, textured top', service: 'haircut', img: 'img/fade.jpg', overlay: 'fade', family: 'short',
      faces: ['oval', 'square', 'long'], hair: ['straight', 'wavy', 'curly'], len: ['short', 'medium'], time: ['2to5', 'under2'],
      why: 'The fade takes the weight off the sides so the top reads fuller, and the line stays sharp for a good three weeks.',
      say: 'Mid fade, skin at the bottom, blended up to two fingers above the ear. Keep five centimetres on top with texture. Point-cut it, do not thin it out.',
      tags: { sidesPuffy: 2, fadeUneven: 1 }
    },
    {
      id: 'sidepart', name: 'Classic side part', service: 'haircut', img: 'img/sidepart.jpg', overlay: 'sidepart', family: 'short',
      faces: ['oval', 'long', 'square'], hair: ['straight', 'wavy'], len: ['short', 'medium'], time: ['2to5', '5to15'],
      why: 'A clean part gives the face a strong line, and the same cut works for a shirt or a t-shirt.',
      say: 'Scissor cut on top with a side part on the left. Taper the sides with clippers but leave enough to comb over. Line the edges, do not shave the part in.',
      tags: { flat: 1 }
    },
    {
      id: 'quiff', name: 'Modern quiff', service: 'haircut', img: 'img/quiff.jpg', overlay: 'quiff', family: 'short',
      faces: ['oval', 'round', 'long'], hair: ['straight', 'wavy'], len: ['short', 'medium'], time: ['5to15', '2to5'],
      why: 'Lift at the front adds length to the face and makes the cut look sharper than its actual length.',
      say: 'Short on the sides with a taper. Keep six or seven centimetres at the front, shorter towards the crown so it sweeps up. Blow-dry it up and back before you finish.',
      tags: { flat: 2, tooShortTop: 1 }
    },
    {
      id: 'curlytop', name: 'Curly top, low fade', service: 'haircut', img: 'img/curlytop.jpg', overlay: 'curlytop', family: 'short',
      faces: ['round', 'square', 'oval'], hair: ['curly', 'coily'], len: ['short', 'medium'], time: ['under2', '2to5'],
      why: 'The curls keep their own volume on top while the low fade stops the sides from widening the head.',
      say: 'Low fade on the sides. Do not take length off the top, just shape it dry with scissors so the curls sit round. Leave the front a little longer than the rest.',
      tags: { sidesPuffy: 2, slowStyle: 1 }
    },
    {
      id: 'coily', name: 'Coily shape-up', service: 'haircut', img: 'img/coily.jpg', overlay: 'coily', family: 'short',
      faces: ['oval', 'round', 'square'], hair: ['coily', 'curly'], len: ['buzz', 'short'], time: ['under2'],
      why: 'A shaped outline makes the hairline look deliberate, and the cut stays sharp for weeks with almost no styling.',
      say: 'Take the sides down with a one. Keep the top at about two centimetres and shape the hairline clean. Round the corners, do not square them off too hard.',
      tags: { slowStyle: 2 }
    },
    {
      id: 'curtain', name: 'Middle-part curtain', service: 'haircut', img: 'img/curtain.jpg', overlay: 'curtain', family: 'mid',
      faces: ['oval', 'long', 'heart'], hair: ['straight', 'wavy'], len: ['medium', 'long'], time: ['2to5', '5to15'],
      why: 'It frames the face on both sides, which softens a wide forehead and works with the hair\u2019s natural fall.',
      say: 'Keep the length so it falls to the cheekbone, part it in the middle, and layer the ends so it does not sit heavy. Thin the sides only if they puff out.',
      tags: { tooShortTop: 2, frontEyes: 1 }
    },
    {
      id: 'long', name: 'Long layers', service: 'haircut', img: 'img/long.jpg', overlay: 'long', family: 'long',
      faces: ['oval', 'long', 'heart'], hair: ['straight', 'wavy', 'curly'], len: ['long', 'medium'], time: ['under2', '2to5'],
      why: 'Layers take the weight out so the hair falls instead of spreading, and it needs almost nothing in the morning.',
      say: 'Trim the ends and add long layers from the jaw down. Keep the front shorter so it does not cover the eyes, and do not take any length off the back.',
      tags: { tooShortTop: 2, slowStyle: 1 }
    },
    {
      id: 'boxed', name: 'Short boxed beard', service: 'beard', img: 'img/boxed.jpg', overlay: 'boxed', family: 'beard-short',
      blen: ['stubble', 'short'], grow: ['even', 'strong'], line: ['cheekhigh', 'necksharp'],
      faces: ['oval', 'long', 'heart'], hair: ['straight', 'wavy', 'curly', 'coily'], len: ['buzz', 'short', 'medium', 'long'], time: ['under2', '2to5'],
      why: 'A defined cheek line and a trimmed neck make the jaw look sharper without adding bulk.',
      say: 'Keep it at about eight millimetres, take the cheek line down to here, and fade the sideburns into the beard. Clean the neck under the jaw, not above it.',
      tags: {}
    },
    {
      id: 'full', name: 'Full beard, soft fade', service: 'beard', img: 'img/full.jpg', overlay: 'full', family: 'beard-full',
      blen: ['short', 'full'], grow: ['even', 'strong'], line: ['cheeknatural', 'necksharp'],
      faces: ['oval', 'round', 'long'], hair: ['straight', 'wavy', 'curly', 'coily'], len: ['short', 'medium', 'long'], time: ['2to5', '5to15'],
      why: 'Fuller growth covers a soft jawline, and the fade keeps it from looking heavy at the cheeks.',
      say: 'Leave the length, just even it out. Fade the sideburns into the beard, round the corners, and line the cheek but keep it natural. No sharp line.',
      tags: {}
    },
    {
      id: 'stubble', name: 'Stubble, sharp lines', service: 'beard', img: 'img/stubble.jpg', overlay: 'stubble', family: 'beard-short',
      blen: ['clean', 'stubble'], grow: ['patchy', 'even', 'strong'], line: ['cheekhigh', 'necksharp'],
      faces: ['oval', 'square', 'heart'], hair: ['straight', 'wavy', 'curly'], len: ['buzz', 'short', 'medium'], time: ['under2'],
      why: 'A three-day shadow with a clean outline reads as groomed rather than unshaven.',
      say: 'Trim everything to a two, line the cheeks and the neck sharp, and shape the moustache so it does not sit on the lip.',
      tags: { slowStyle: 1 }
    },
    {
      id: 'beardfade', name: 'Tapered beard fade', service: 'beard', img: 'img/beardfade.jpg', overlay: 'beardfade', family: 'beard-full',
      blen: ['stubble', 'short', 'full'], grow: ['patchy', 'even', 'strong'], line: ['cheeknatural', 'necksharp'],
      faces: ['round', 'square', 'long'], hair: ['straight', 'wavy', 'curly', 'coily'], len: ['short', 'medium', 'long'], time: ['2to5', '5to15'],
      why: 'The fade from skin to beard connects the sides and the beard into one shape instead of two separate halves.',
      say: 'Fade the sideburns down into the beard, keep the chin fuller than the cheeks, and line the neck in a curve, not straight across.',
      tags: {}
    },
    {
      id: 'global', name: 'All-over colour', service: 'colour',
      cgrey: ['some', 'half', 'most'], ctarget: ['cover', 'darker'], chist: ['never', 'box', 'salon', 'unsure'], img: 'img/global.jpg', overlay: 'crop', hairColor: '#2a1f18', family: 'colour-even',
      faces: ['oval', 'round', 'square', 'heart', 'long'], hair: ['straight', 'wavy', 'curly', 'coily'], len: ['buzz', 'short', 'medium', 'long'], time: ['under2', '2to5', '5to15', 'whatever'],
      why: 'One even tone covers the grey and makes the cut look fresher, with no visible regrowth line at the roots.',
      say: 'Match my natural shade, one level darker at the roots so the regrowth does not show. No red in it, keep it neutral.',
      tags: {}
    },
    {
      id: 'greyblend', name: 'Grey blending', service: 'colour',
      cgrey: ['some', 'half', 'most'], ctarget: ['blend'], chist: ['never', 'salon', 'unsure'], img: 'img/greyblend.jpg', overlay: 'fade', hairColor: '#4a4a4c', family: 'colour-blend',
      faces: ['oval', 'round', 'square', 'heart', 'long'], hair: ['straight', 'wavy', 'curly'], len: ['buzz', 'short', 'medium'], time: ['under2', '2to5'],
      why: 'Softening the grey keeps the character of it but takes away the patchy look at the temples.',
      say: 'Do not cover the grey, blend it. Take the temples and the sides down a shade so it looks even, and leave the top mostly as it is.',
      tags: {}
    },
    {
      id: 'highlights', name: 'Subtle highlights', service: 'colour',
      cgrey: ['none', 'some'], ctarget: ['brighter'], chist: ['never', 'salon', 'box'], img: 'img/highlights.jpg', overlay: 'quiff', hairColor: '#6b4426', family: 'colour-light',
      faces: ['oval', 'round', 'long'], hair: ['straight', 'wavy', 'curly'], len: ['short', 'medium', 'long'], time: ['2to5', '5to15'],
      why: 'Fine pieces through the top add depth, so the hair stops looking flat under salon light.',
      say: 'Fine highlights through the top only, one shade lighter than my base, not blonde. Keep the sides dark so it does not look striped.',
      tags: { flat: 1 }
    },
    {
      id: 'fashion', name: 'Bold colour on top', service: 'colour',
      cgrey: ['none', 'some', 'half'], ctarget: ['brighter'], chist: ['never', 'salon', 'box'], img: 'img/fashion.jpg', overlay: 'curlytop', hairColor: '#2f6f6a', family: 'colour-bold',
      faces: ['oval', 'round', 'square'], hair: ['straight', 'wavy', 'curly', 'coily'], len: ['short', 'medium'], time: ['5to15', 'whatever'],
      why: 'One strong tone on top with the sides left dark reads deliberate rather than loud.',
      say: 'Colour the top only, keep the sides dark, and go one shade lighter than the swatch. I want it to look worn in, not freshly painted.',
      tags: {}
    }
  ];

  const byId = {};
  STYLES.forEach(function (s) { byId[s.id] = s; });

  window.SB_DATA = {
    SALON: SALON,
    SERVICES: SERVICES,
    QUESTIONS: QUESTIONS,
    BEARD_QUESTIONS: BEARD_QUESTIONS,
    BEARD_LENGTHS: BEARD_LENGTHS,
    BEARD_GROWTH: BEARD_GROWTH,
    BEARD_LINES: BEARD_LINES,
    questionsFor: questionsFor,
    COLOUR_QUESTIONS: COLOUR_QUESTIONS,
    COLOUR_GREY: COLOUR_GREY,
    COLOUR_HISTORY: COLOUR_HISTORY,
    COLOUR_TARGET: COLOUR_TARGET,
    BEARD_DISLIKES: BEARD_DISLIKES,
    COLOUR_DISLIKES: COLOUR_DISLIKES,
    dislikesFor: dislikesFor,
    LENGTHS: LENGTHS,
    HAIR_TYPES: HAIR_TYPES,
    FACES: FACES,
    TIMES: TIMES,
    DISLIKES: DISLIKES,
    STYLES: STYLES,
    style: function (id) { return byId[id]; },
    stylesFor: function (service) { return STYLES.filter(function (s) { return s.service === service; }); }
  };
})();
