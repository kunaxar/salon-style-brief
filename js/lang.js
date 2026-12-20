/* Hinglish for the customer side. The say-lines are written to be read aloud to a
   Jaipur barber, not translated word for word. */
(function () {
  const SAY = {
    crop: 'Side aur back pe number one, soft blend, koi hard line nahi. Upar chaar centimetre chhodo, choppy cut karo taaki aage girre. Front square karo par bahut chhota mat karo.',
    fade: 'Mid fade, neeche skin, kaan se do ungli upar tak blend. Upar paanch centimetre texture ke saath. Point cut karo, thinning mat karo.',
    wavysweep: 'Side short rakho, soft taper, hard line nahi. Upar paanch centimetre chhodo taaki apne aap peeche chala jaaye. Scissors se cut karo, thinning mat karo, wave ko weight chahiye.',
    sidepart: 'Upar scissors se cut, left side pe parting. Side clipper se taper par itna chhodo ki comb ho sake. Edges line karo, parting machine se mat banao.',
    quiff: 'Side short with taper. Front pe chhe saat centimetre, crown ki taraf chhota taaki upar uthhe. Finish se pehle blow dry upar aur peeche.',
    curlytop: 'Side pe low fade. Upar se length mat lo, dry scissors se shape do taaki curls gol baithen. Front thoda lamba chhodo.',
    coily: 'Side one number se utaar do. Upar do centimetre rakho aur hairline saaf shape karo. Corners gol, bahut square mat karo.',
    curtain: 'Length rakho taaki cheekbone tak aaye, beech me parting, ends pe layer taaki bhaari na lage. Side patla karo sirf agar phoole hue hon.',
    long: 'Ends trim karo aur jaw se neeche long layers. Front chhota rakho taaki aankhon pe na aaye, back se length bilkul mat lo.',
    boxed: 'Aath millimetre pe rakho, cheek line yahan tak, sideburns ko beard me fade karo. Neck jaw ke neeche saaf karo, upar nahi.',
    full: 'Length rakho, bas barabar karo. Sideburns ko beard me fade, corners gol, cheek line natural. Tez line nahi chahiye.',
    stubble: 'Sab two number pe trim, cheek aur neck sharp line, moustache shape karo taaki honth pe na baithe.',
    beardfade: 'Sideburns ko beard me fade karo, chin cheeks se bhara rakho, neck line curve me, seedhi nahi.',
    global: 'Mere natural shade se match karo, roots pe ek level dark taaki regrowth na dikhe. Laal mat daalo, neutral rakho.',
    greyblend: 'Grey chhupao mat, blend karo. Temples aur side ek shade dark karo taaki even lage, upar jaisa hai waisa rakho.',
    highlights: 'Sirf upar fine highlights, base se ek shade lighter, blonde nahi. Side dark rakho taaki stripes na lagein.',
    fashion: 'Sirf upar colour, side dark, swatch se ek shade lighter. Thoda purana lage, fresh painted nahi.'
  };
  const T = {
    sayLabel: { en: 'SAY THIS TO THE BARBER', hi: 'BARBER SE YEH KAHO' },
    sayHeading: { en: 'Say this', hi: 'Yeh kaho' },
    brief: { en: 'Style brief', hi: 'Style brief' },
    dirs: { en: 'Directions', hi: 'Directions' }
  };
  let lang = 'en';
  try { lang = localStorage.getItem('sb.lang') || 'en'; } catch (e) {}
  function set(next) {
    lang = next === 'hi' ? 'hi' : 'en';
    try { localStorage.setItem('sb.lang', lang); } catch (e) {}
  }
  function t(key) {
    const row = T[key];
    return row ? (row[lang] || row.en) : key;
  }
  function say(style) {
    if (!style) return '';
    return (lang === 'hi' && SAY[style.id]) ? SAY[style.id] : style.say;
  }
  window.SB_LANG = { get lang() { return lang; }, set: set, t: t, say: say, SAY: SAY, T: T };
})();
