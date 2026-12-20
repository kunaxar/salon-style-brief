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
      id: 'wavysweep', name: 'Short wavy sweep', service: 'haircut', img: 'data:image/jpeg;base64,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', overlay: 'crop', family: 'short',
      faces: ['oval', 'round', 'square'], hair: ['wavy', 'straight'], len: ['short', 'medium'], time: ['under2', '2to5'],
      why: 'Short on the sides, just long enough on top to sweep back with its own bend, so the wave shows without much product.',
      say: 'Short on the sides, tapered in soft, no hard line. Leave about five centimetres on top so it sweeps back on its own. Cut it with scissors and do not thin it out, the wave needs the weight.',
      tags: { flat: 1, slowStyle: 1 }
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
