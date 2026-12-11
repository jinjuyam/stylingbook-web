/*
  Styling book reader: 6 spreads per theme, from the Figma "책 내지" frames (1440x900).

  One layout (buildSpread) + one data object per theme (THEMES). A theme supplies
  colours, text and its photos; each photo's crop ({x, y, w, h}: the image box inside
  its Figma frame, in Figma px) is data too, because every theme crops differently.

  Pages, not a stage: the window is split exactly 50:50 into a left and a right page.
  Each page draws its half of the Figma frame (720x900) as a group that is
    - pinned --page-pad from the page's outer edge (window edge),
    - kept at least GUTTER (32px) clear of the spine, and
    - scaled with one factor per spread so both pages share the same type size.
  Full-bleed photos fill their page edge to edge (they may touch the spine).

  Turning (desktop): only two base pages + one leaf exist. Next: base = cur.left |
  next.right, leaf front = cur.right, leaf back = next.left, hinged on the spine.
  commitFlip() runs exactly once and redraws the static spread.
  Phones (<=768px): one page per screen, native swipe (scroll-snap).
*/
(() => {
  const V = 'v=39';
  const img = (theme, n) => `assets/book/${theme}/${String(n).padStart(2, '0')}.webp?${V}`;
  const GUTTER = 32;           // min clearance from the spine, both pages (px)
  const FLIP_MS = 800;         // keep in step with .leaf transition in style.css

  const THEMES = [
    {
      // page 04 hotspots: x / y = % of the photo itself (adjust freely); product = index in products(t)
      hotspots: [{ photo: 's2-r', product: 0, x: 35, y: 44 }, { photo: 's2-r', product: 1, x: 61, y: 44 }, { photo: 's2-r', product: 2, x: 58, y: 53 }],
      key: 'wood', no: 'No.1', mpos: {"1":"48% 60%","3":"52% 42%","7":"43% 50%","11":"50% 44%"}, lines: ['Warm', 'Wood'], name: 'Warm Wood', paper: '#eae3cf',
      ko: '따뜻한 우드 주방', fin: '일상의 주방에 자연스럽게 스며드는 온기',
      spine: 0.12, highlight: 0.04,
      colors: { bg: '#efe8d3', title: '#231815', body: '#4a4544', kick: '#3c3938cc', meta: '#524c4b', metaSoft: '#524c4bcc', line: 'rgba(0,0,0,0.1)', onPhoto: '#ffffff' },
      captions: ['뚜껑을 여는 순간, 주방에 온기가 번져요.', '바쁜 아침에도 한 끼는 정성스럽게', '세 가지면 충분한 우드 주방', ['자주 쓰는 건 손 닿는 곳에,', '꺼내 두어도 예쁘게'], '물이 끓는 동안, 잠깐 쉬어가는 오후'],
      // [spread][photo] crops, in Figma px inside each frame
      photos: [
        [{ x: 0, y: -213, w: 746, h: 1114 }],
        [{ x: -35, y: 1, w: 561, h: 561 }, { x: -35, y: -17, w: 745, h: 1118 }],
        [{ x: 0, y: -89, w: 370, h: 555 }, { x: 1, y: -2, w: 314, h: 471 }, { x: 0, y: -67, w: 490, h: 735 }],
        [{ x: -115, y: -11, w: 962, h: 642 }, { x: -56, y: -109, w: 373, h: 560 }, { x: -154, y: -83, w: 885, h: 590 }, { x: -36, y: 0, w: 306, h: 306 }],
        [{ x: 0, y: -23, w: 710, h: 1065 }, { x: -6, y: -42, w: 585, h: 585 }],
        [{ x: -77, y: 0, w: 572, h: 572 }],
      ],
    },
    {"hotspots":[{"photo":"s2-r","product":0,"x":45,"y":48},{"photo":"s2-r","product":1,"x":65,"y":52},{"photo":"s2-r","product":2,"x":54,"y":63}],"key":"green","mpos":{"1":"48% 41%","3":"56% 50%","7":"43% 50%","11":"50% 44%"},"no":"No.2","lines":["Sage","Green"],"name":"Sage Green","paper":"#ccd3b9","ko":"싱그러운 세이지 주방","fin":"일상의 주방에 자연스럽게 스며드는 온기","spine":0.12,"highlight":0.04,"colors":{"bg":"#ccd3b9","title":"#231815","body":"#4a4544","kick":"#3c3938cc","meta":"#524c4b","metaSoft":"#524c4bcc","line":"rgba(0,0,0,0.1)","onPhoto":"#ffffff"},"captions":["싱그러운 색감으로 채우는 일상의 여유","자연의 색을 담은 따뜻한 한 끼","싱그러운 색감으로 완성하는 식탁",["편안한 색감,","한결 여유로운 주방"],"물이 끓는 동안, 잠깐 쉬어가는 오후"],"photos":[[{"x":0,"y":0,"w":746,"h":1114}],[{"x":-15,"y":-78,"w":453,"h":680},{"x":-432,"y":-17,"w":1416,"h":944}],[{"x":-31,"y":0,"w":472,"h":472},{"x":1,"y":-2,"w":314,"h":471},{"x":-230,"y":-131,"w":1039,"h":693}],[{"x":-115,"y":-11,"w":962,"h":642},{"x":-3,"y":-19,"w":295,"h":442},{"x":-5,"y":-30,"w":438,"h":438},{"x":-24,"y":-11,"w":294,"h":441}],[{"x":0,"y":-23,"w":710,"h":1065},{"x":-6,"y":-95,"w":585,"h":585}],[{"x":-77,"y":0,"w":572,"h":572}]]},
    {"hotspots":[{"photo":"s2-r","product":0,"x":30,"y":63},{"photo":"s2-r","product":1,"x":61,"y":67},{"photo":"s2-r","product":2,"x":72,"y":43}],"key":"white","mpos":{"1":"50% 55%","3":"52% 59%","7":"45% 47%","11":"50% 50%"},"no":"No.3","lines":["Clean","White"],"name":"Clean White","paper":"#f2f2f2","ko":"단정한 화이트 주방","fin":"일상의 주방에 자연스럽게 스며드는 온기","spine":0.12,"highlight":0.04,"colors":{"bg":"#f2f2f2","title":"#231815","body":"#4a4544","kick":"#3c3938cc","meta":"#524c4b","metaSoft":"#524c4bcc","line":"rgba(0,0,0,0.1)","onPhoto":"#ffffff"},"captions":["깨끗한 색감 위에 더해지는 맛있는 일상.","깨끗한 색감에 온기를 더한 한 끼","세 가지 아이템으로 완성한 정돈된 주방",["자주 쓰는 건 손 닿는 곳에,","꺼내 두어도 예쁘게"],"물이 끓는 동안, 잠깐 쉬어가는 오후"],"photos":[[{"x":-54,"y":-111,"w":819,"h":1023}],[{"x":-16,"y":-71,"w":470,"h":705},{"x":-35,"y":-206,"w":745,"h":1118}],[{"x":-19,"y":-32,"w":354,"h":531},{"x":-42,"y":0,"w":520,"h":780},{"x":0,"y":-136,"w":490,"h":735}],[{"x":-41,"y":-48,"w":756,"h":756},{"x":-15,"y":-109,"w":373,"h":560},{"x":-369,"y":-112,"w":885,"h":590},{"x":-70,"y":-31,"w":401,"h":267}],[{"x":0,"y":-82,"w":710,"h":1065},{"x":-60,"y":-115,"w":658,"h":658}],[{"x":-77,"y":0,"w":572,"h":572}]]},
    {"hotspots":[{"photo":"s2-r","product":0,"x":44,"y":57},{"photo":"s2-r","product":1,"x":56,"y":67},{"photo":"s2-r","product":2,"x":28,"y":66}],"key":"charcoal","mpos":{"1":"50% 50%","3":"47% 55%","7":"58% 50%","11":"50% 53%"},"no":"No.4","lines":["Quiet","Charcoal"],"name":"Quiet Charcoal","paper":"#545454","ko":"차분한 차콜 주방","fin":"일상의 주방에 자연스럽게 스며드는 온기","spine":0.32,"highlight":0.06,"dark":true,"colors":{"bg":"#545454","title":"#ffffff","body":"#ffffffe0","kick":"#ffffffcc","meta":"#ffffff","metaSoft":"#ffffffcc","line":"rgba(255,255,255,0.1)","onPhoto":"#ffffff"},"captions":["뚜껑을 여는 순간, 주방에 온기가 번져요.","차분한 공간에서 즐기는 요리의 순간","깊이 있는 색감으로 완성하는 식탁",["쓰임새는 편안하게,","공간은 한층 더 세련되게"],"물이 끓는 동안, 잠깐 쉬어가는 오후"],"photos":[[{"x":-9,"y":1,"w":728,"h":910}],[{"x":-13,"y":-74,"w":464,"h":696},{"x":-364,"y":-112,"w":1536,"h":1024}],[{"x":0,"y":-89,"w":370,"h":555},{"x":1,"y":-2,"w":314,"h":471},{"x":-246,"y":-84,"w":982,"h":654}],[{"x":-256,"y":-11,"w":962,"h":642},{"x":-12,"y":-26,"w":317,"h":476},{"x":-117,"y":-64,"w":662,"h":441},{"x":-8,"y":-141,"w":269,"h":403}],[{"x":0,"y":-113,"w":710,"h":1065},{"x":-40,"y":-81,"w":602,"h":602}],[{"x":-48,"y":-6,"w":574,"h":574}]]},
  ];

  // names for the theme list on the last page (all four, even before their pages exist)
  const THEMES_ALL = [
    { key: 'wood', name: 'Warm Wood' }, { key: 'green', name: 'Sage Green' },
    { key: 'white', name: 'Clean White' }, { key: 'charcoal', name: 'Quiet Charcoal' },
  ];

  /* ---------------- products for the page-04 hotspots ----------------
     Placeholder copy per theme until real product data is supplied (t.products overrides). */
  function products(t) {
    if (t.products) return t.products;
    return [
      { cat: 'Casserole', name: '세라믹 양수냄비 20cm', price: '59,000원', img: [3, 0],
        desc: `${t.ko}에 어울리는 ${t.name} 컬러의 양수냄비예요. 넉넉한 깊이로 국물 요리와 찜 요리에 두루 쓰기 좋아요. (자리표시 설명)`,
        tags: [t.name, '인덕션 사용', '세라믹 코팅'] },
      { cat: 'Saucepan', name: '세라믹 편수냄비 18cm', price: '45,000원', img: [3, 0],
        desc: `한 손으로 가볍게 쓰는 편수냄비예요. 우드 손잡이가 ${t.name} 주방의 분위기를 살려줘요. (자리표시 설명)`,
        tags: [t.name, '우드 손잡이', '1-2인 요리'] },
      { cat: 'Fry Pan', name: '세라믹 프라이팬 28cm', price: '39,000원', img: [3, 0],
        desc: `매일 쓰는 프라이팬도 꺼내 두고 싶게. 고르게 열이 전달돼 굽기와 볶음에 좋아요. (자리표시 설명)`,
        tags: [t.name, '논스틱', '인덕션 사용'] },
    ];
  }
  // a hotspot sits on the photo: desktop = Figma px inside the photo box; phones = placed by placeSpots()
  const HS_IMG = { 's2-r': 3, 's4-a': 7, 's4-b': 8, 's4-c': 9, 's4-d': 10 };
  const HS_BOX = { 's2-r': [710, 912], 's4-a': [636, 619], 's4-b': [292, 423], 's4-c': [427, 377], 's4-d': [261, 222] };
  const spotBtn = (t, h, style) => `<button type="button" class="hs" data-product="${h.product}" aria-label="${esc(products(t)[h.product].name)} 정보 보기" style="${style}"><i></i></button>`;
  function spotsFor(t, cls, crop) {
    const [bw, bh] = cls === 's2-r' ? [710, Math.min(912, crop.y + crop.h)] : HS_BOX[cls];
    return (t.hotspots || []).filter((h) => h.photo === cls).map((h) => {
      const x = crop.x + (h.x / 100) * crop.w, y = crop.y + (h.y / 100) * crop.h;
      if (x < 16 || x > bw - 16 || y < 16 || y > bh - 16) return ''; // not in the visible part
      return spotBtn(t, h, `left:calc(${x}px + ${cls === 's4-a' ? 'var(--el, 0px)' : '0px'});top:${y}px`);
    }).join('');
  }

  /* ---------------- the one layout ----------------
     Positions are Figma px inside a 720x900 half frame: left page = Figma x,
     right page = Figma x - 720 (see .pl / .pr rules in style.css). */
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const lines = (a) => (Array.isArray(a) ? a.map(esc).join('<br>') : esc(a));

  let measuring = false; // while measuring, photos get no src (nothing is downloaded)
  function photo(t, n, crop, cls, eager, extra = '') {
    const c = crop, src = measuring ? '' : `src="${img(t.key, n)}"`;
    return `<div class="ph ${cls}"><img ${src} alt="" draggable="false" ${eager ? '' : 'loading="lazy" '}decoding="async"
      style="left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px">${extra}</div>`;
  }
  const atm = (t) => `<p class="bl l-atm">Atmosphere</p><p class="bl l-theme">${esc(t.name)}</p>`;
  const kit = '<p class="bl l-kit">Kitchen Styling Book</p>';
  const logo = (t) => `<img class="b-logo" src="assets/book/${t.dark ? 'logo-light' : 'logo'}.svg?${V}" alt="Kitchenart" width="125" height="21">`;
  const pnL = (a) => `<p class="pn pn-l">${a}</p>`;
  const pnR = (b, white) => `<p class="pn pn-r${white ? ' on-photo' : ''}">${b}</p>`;

  // each spread: { left, right } page contents, plus an optional full-bleed photo per page
  function buildSpread(t, i) {
    const P = t.photos;
    switch (i) {
      case 0: return { // cover spread: big theme name left, main photo right
        left: `${logo(t)}
          <p class="kick t-kick">Kitchen Styling Book · ${esc(t.no)}</p>
          <h2 class="cv-title t-title">${t.lines.map(esc).join('<br>')}</h2>
          <p class="cv-ko t-ko">${esc(t.ko)}</p>
          <span class="b-line fluid t-line"></span>
          <dl class="info i-1 t-i1"><dt>Page</dt><dd class="num">01</dd></dl>
          <dl class="info i-2 t-i2"><dt>On the table</dt><dd>Casserole · Saucepan · Fry Pan</dd></dl>`,
        right: '', bleedR: [1, P[0][0], true] };
      case 1: return { // product shot left / kitchen right
        left: `${atm(t)}${photo(t, 2, P[1][0], 's2-a')}<p class="cap s2-cap">${lines(t.captions[0])}</p>${pnL('03')}`,
        right: pnR('04', true), bleedR: [3, P[1][1], false, 's2-r'] };
      case 2: return { // three-photo grid
        left: `${atm(t)}${photo(t, 4, P[2][0], 's3-a')}${photo(t, 5, P[2][1], 's3-b')}<p class="cap s3-cap1">${lines(t.captions[1])}</p>${pnL('05')}`,
        right: `${kit}${photo(t, 6, P[2][2], 's3-c')}<p class="cap s3-cap2">${lines(t.captions[2])}</p>${pnR('06')}` };
      case 3: return { // big photo + small collage
        left: `${atm(t)}${photo(t, 7, P[3][0], 's4-a edge-l', false, spotsFor(t, 's4-a', P[3][0]))}${pnL('07')}`,
        right: `${kit}${photo(t, 8, P[3][1], 's4-b', false, spotsFor(t, 's4-b', P[3][1]))}${photo(t, 9, P[3][2], 's4-c', false, spotsFor(t, 's4-c', P[3][2]))}${photo(t, 10, P[3][3], 's4-d', false, spotsFor(t, 's4-d', P[3][3]))}<p class="cap s4-cap">${lines(t.captions[3])}</p>${pnR('08')}` };
      case 4: return { // kettle spread
        left: `${atm(t)}${pnL('09')}`,
        right: `${kit}${photo(t, 12, P[4][1], 's5-b')}<p class="cap s5-cap">${lines(t.captions[4])}</p>${pnR('10')}`, bleedL: [11, P[4][0]] };
      default: return { // last page
        left: `${logo(t)}
          <p class="kick">Kitchen Styling Book · Fin</p>
          <div class="fin"><h2 class="fin-title">Everyday objects,<br>timeless style</h2><p class="fin-ko">${esc(t.fin)}</p></div>
          <span class="b-line fluid"></span>
          <dl class="info i-1"><dt>Page</dt><dd class="num">${esc(t.name)} (${esc(t.no)})</dd></dl>
          <dl class="info i-2"><dt>Credits</dt><dd>Art Direction &amp; Styling</dd></dl>`,
        right: `<span class="b-line b-line-r fluid"></span>${photo(t, 13, P[5][0], 's6-a')}
          <nav class="themes" aria-label="Themes">${THEMES_ALL.map((x, n) =>
            `<button type="button" class="${x.key === t.key ? 'is-cur' : ''}" data-theme="${n}"${x.key === t.key ? ' aria-current="true"' : ''}${THEMES[n] ? '' : ' disabled'}>${String(n + 1).padStart(2, '0')} ${esc(x.name)}</button>`).join('')}</nav>` };
    }
  }
  const SPREAD_COUNT = 6;

  // running heads (.bl) and page numbers (.pn) live on the page, not in the scaled group
  const LBL = /<p class="(?:bl|pn)\b[^"]*">[^<]*<\/p>/g;
  const split = (h) => ({ grp: h.replace(LBL, ''), lbl: (h.match(LBL) || []).join('') });
  const LBL_H = 16, LBL_GAP = 24; // label line height; min space between labels and the photos

  /* ---------------- phones (portrait): one page at a time, re-flowed ----------------
     Page n = spread n >> 1, left (even) / right (odd). Photos stack vertically (24px side
     margins, 12px gaps); full-page photos run edge to edge with a per-photo object-position
     (theme data: mpos) so the product stays in frame. Content lives between the top bar
     (top 76px) and the bottom bar (bottom 88px), see .mpg-in in style.css. */
  // Figma box of every photo (for its default object-position = centre of the designer's crop)
  const BOX = { 1: [710, 912], 2: [438, 562], 3: [710, 912], 4: [315, 466], 5: [315, 466], 6: [490, 562], 7: [597, 619],
    8: [292, 423], 9: [427, 377], 10: [261, 222], 11: [710, 901], 12: [538, 476], 13: [495, 562] };
  const PHOTO_AT = { 1: [0, 0], 2: [1, 0], 3: [1, 1], 4: [2, 0], 5: [2, 1], 6: [2, 2], 7: [3, 0], 8: [3, 1], 9: [3, 2], 10: [3, 3], 11: [4, 0], 12: [4, 1], 13: [5, 0] };
  function mpos(t, n) {
    if (t.mpos && t.mpos[n]) return t.mpos[n];
    const [s, k] = PHOTO_AT[n], c = t.photos[s][k], [bw, bh] = BOX[n];
    const p = (v) => Math.round(Math.min(1, Math.max(0, v)) * 100);
    return `${p((-c.x + bw / 2) / c.w)}% ${p((-c.y + bh / 2) / c.h)}%`;
  }
  function mphoto(t, n, full) {
    const src = measuring ? '' : `src="${img(t.key, n)}"`;
    const [s, k] = PHOTO_AT[n], c = t.photos[s][k];
    const spots = (t.hotspots || []).filter((h) => HS_IMG[h.photo] === n)
      .map((h) => spotBtn(t, h, '').replace('<button ', `<button data-ix="${h.x / 100}" data-iy="${h.y / 100}" data-ar="${c.w / c.h}" `)).join('');
    return `<div class="m-ph${full ? ' full' : ''}"><img ${src} alt="" draggable="false" ${n === 1 ? '' : 'loading="lazy" '}decoding="async" style="object-position:${mpos(t, n)}">${spots}</div>`;
  }
  // phones: a spot follows its point on the photo through object-fit: cover + object-position
  function placeSpots(root) {
    root.querySelectorAll('.m-ph .hs').forEach((b) => {
      const box = b.parentElement, bw = box.clientWidth, bh = box.clientHeight, ar = +b.dataset.ar;
      const [px, py] = getComputedStyle(box.querySelector('img')).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
      const s = Math.max(bw / ar, bh), iw = s * ar, ih = s;   // displayed image size (height = s)
      const x = (bw - iw) * px + b.dataset.ix * iw, y = (bh - ih) * py + b.dataset.iy * ih;
      const ok = x >= 16 && x <= bw - 16 && y >= 16 && y <= bh - 16;
      b.style.left = x + 'px'; b.style.top = y + 'px'; b.hidden = !ok;
    });
  }
  const mcap = (a) => `<p class="m-cap">${lines(a)}</p>`;
  function phonePage(t, n) {
    const C = t.captions;
    const stack = (ns, cap) => `<div class="m-stack">${ns.map((k) => mphoto(t, k)).join('')}</div>${cap === undefined ? '' : mcap(cap)}`;
    switch (n) {
      case 0: return `<div class="m-text">${logo(t)}<p class="m-kick">Kitchen Styling Book · ${esc(t.no)}</p><span class="m-fill"></span>
        <h2 class="m-title">${t.lines.map(esc).join('<br>')}</h2><p class="m-ko">${esc(t.ko)}</p><span class="m-line"></span>
        <dl class="m-info"><div><dt>Page</dt><dd>01</dd></div><div><dt>On the table</dt><dd>Casserole · Saucepan · Fry Pan</dd></div></dl></div>`;
      case 1: return mphoto(t, 1, true);
      case 2: return stack([2], C[0]);
      case 3: return mphoto(t, 3, true);
      case 4: return stack([4, 5], C[1]);
      case 5: return stack([6], C[2]);
      case 6: return mphoto(t, 7, true);
      case 7: return stack([8, 9, 10], C[3]);
      case 8: return mphoto(t, 11, true);
      case 9: return stack([12], C[4]);
      case 10: return `<div class="m-text">${logo(t)}<p class="m-kick">Kitchen Styling Book · Fin</p><span class="m-fill"></span>
        <h2 class="m-fin">Everyday objects,<br>timeless style</h2><p class="m-ko">${esc(t.fin)}</p><span class="m-line"></span>
        <dl class="m-info"><div><dt>Page</dt><dd>${esc(t.name)} (${esc(t.no)})</dd></div><div><dt>Credits</dt><dd>Art Direction &amp; Styling</dd></div></dl></div>`;
      default: return `${stack([13])}<nav class="themes m-themes" aria-label="Themes">${THEMES_ALL.map((x, k) =>
        `<button type="button" class="${x.key === t.key ? 'is-cur' : ''}" data-theme="${k}"${x.key === t.key ? ' aria-current="true"' : ''}${THEMES[k] ? '' : ' disabled'}>${String(k + 1).padStart(2, '0')} ${esc(x.name)}</button>`).join('')}</nav>`;
    }
  }
  const mpgHTML = (n) => `<div class="mpg-in">${phonePage(THEMES[theme], n)}</div>`;

  /* ---------------- reader DOM ---------------- */
  const reader = document.getElementById('reader');
  const book = reader.querySelector('.rd-book');
  const btnPrev = reader.querySelector('.rd-prev');
  const btnNext = reader.querySelector('.rd-next');
  const btnClose = reader.querySelector('.rd-close');
  const phone = window.matchMedia('(max-width: 768px) and (orientation: portrait)');
  const coarse = window.matchMedia('(pointer: coarse)');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  let theme = -1, idx = 0, open = false, isFlipping = false;
  let onClose = null, onTheme = null;
  let VW = 0, VH = 0;  // virtual window size while the reader is framed into the open book (0 = real window)
  let ext = [];       // per spread: { lMax, rMin } content extents in half-frame px (measured)
  let baseL, baseR, leaf;

  function themeStyle(t) { // the same variables, inline, for a scene drawn outside the reader
    const c = t.colors;
    return Object.entries({ bg: c.bg, title: c.title, body: c.body, kick: c.kick, meta: c.meta, 'meta-soft': c.metaSoft, line: c.line, 'on-photo': c.onPhoto })
      .map(([k, v]) => `--b-${k}:${v}`).join(';') + `;--spine-strength:${t.spine};--highlight:${t.highlight};--page-pad:${padPx()}px`;
  }
  function themeVars(t) {
    const c = t.colors;
    Object.entries({ bg: c.bg, title: c.title, body: c.body, kick: c.kick, meta: c.meta, 'meta-soft': c.metaSoft, line: c.line, 'on-photo': c.onPhoto })
      .forEach(([k, v]) => reader.style.setProperty('--b-' + k, v));
    reader.style.setProperty('--spine-strength', t.spine);
    reader.style.setProperty('--highlight', t.highlight);
    reader.classList.toggle('is-dark', !!t.dark); // Quiet Charcoal: light-on-dark glass controls
  }

  /* measure each page's content once per theme (no transforms, no images) */
  function measure(t) {
    const box = document.createElement('div');
    box.className = 'rd-measure';
    reader.appendChild(box);
    measuring = true;
    ext = [];
    for (let i = 0; i < SPREAD_COUNT; i++) {
      const s = buildSpread(t, i);
      const L = split(s.left), R = split(s.right), lbl = L.lbl + R.lbl;
      box.innerHTML = `<div class="grp pl">${L.grp}</div><div class="grp pr">${R.grp}</div>`;
      const [gl, gr] = box.children;
      const rl = gl.getBoundingClientRect(), rr = gr.getBoundingClientRect();
      let lMax = 60, rMin = 660; // Figma margins: 60 from the outer edge
      const comp = (g, r) => { let a = 1e9, b = -1e9; g.querySelectorAll(":scope > .ph:not(.edge-l), :scope > .cap, :scope > .themes").forEach((el) => { const q = el.getBoundingClientRect(); a = Math.min(a, q.left - r.left); b = Math.max(b, q.right - r.left); }); return a < b ? [a, b] : [360, 360]; };
      const cl = comp(gl, rl), cr = comp(gr, rr);
      [...gl.children].forEach((el) => { if (!el.classList.contains('fluid')) lMax = Math.max(lMax, el.getBoundingClientRect().right - rl.left); });
      [...gr.children].forEach((el) => { if (!el.classList.contains('fluid')) rMin = Math.min(rMin, el.getBoundingClientRect().left - rr.left); });
      let tMin = 1e9, bMax = -1e9; // vertical extent of the content (both pages), Figma px
      [gl, gr].forEach((g, k) => [...g.children].forEach((el) => { const q = el.getBoundingClientRect(), r0 = k ? rr : rl; tMin = Math.min(tMin, q.top - r0.top); bMax = Math.max(bMax, q.bottom - r0.top); }));
      ext.push({ lMax, rMin, cl, cr, tMin, bMax, top: lbl.includes('class="bl'), bot: lbl.includes('class="pn') });
    }
    measuring = false;
    box.remove();
  }

  function padPx() { // --page-pad (clamp in CSS), rounded to a multiple of 4
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;visibility:hidden;width:var(--page-pad)';
    reader.appendChild(probe);
    const v = probe.offsetWidth; // layout px: unaffected while the reader is scaled into the book
    probe.remove();
    return Math.round(v / 4) * 4 || 60;
  }

  /* geometry of spread i: page width P, one scale for both pages, group offsets */
  function geom(i) {
    const vw = VW || innerWidth, vh = VH || innerHeight;
    const P = phone.matches ? vw : vw / 2;
    const pad = padPx();
    const g = phone.matches ? pad : GUTTER;
    const e = ext[i] || { lMax: 660, rMin: 60, cl: [360, 360], cr: [360, 360], tMin: 124, bMax: 848, top: false, bot: false };
    // the group fits between the running heads and the page numbers (or the page margins)
    const padY = phone.matches || (coarse.matches && vh <= 540) ? 24 : 60; // phones (also sideways): 24
    const top0 = padY + (e.top ? LBL_H + LBL_GAP : 0), bot0 = padY + (e.bot ? LBL_H + LBL_GAP : 0);
    const availH = vh - top0 - bot0, ch = e.bMax - e.tMin;
    const sp = Math.min(
      P / 720, vh / 900,
      (P - g - pad) / (e.lMax - 60),        // left page: outer pad … spine gutter
      (P - pad - g) / (660 - e.rMin),       // right page: spine gutter … outer pad
      e.top || e.bot ? availH / ch : vh / 900, // never into the labels / page numbers (cover + last page: the Figma frame)
    );
    const py = e.top || e.bot
      ? top0 + (availH - ch * sp) / 2 - e.tMin * sp // centred between the running heads and the page numbers
      : (vh - 900 * sp) / 2;                        // cover + last page: Figma positions, frame centred
    return {
      P, vh, pad, padY, sp, py,
      lx: pad - 60 * sp,                    // Figma x 60 → pad (both pages; right-hand items use right: 60)
      gw: (P - 2 * (pad - 60 * sp)) / sp,   // group spans the page: margins pad … pad
      el: Math.max(0, pad - 60 * sp) / sp,  // left-edge photo grows back to the window edge
      lineW: (P - 2 * pad) / sp,            // rules: pad … pad inside their page
    };
  }

  /* one page of spread i ('l' | 'r'), laid out for the current window */
  function pageGeo(i, side) {
    const t = THEMES[theme], s = buildSpread(t, i), G = geom(i);
    const left = side === 'l';
    // centre the photo composition in the page, but keep it clear of the margins and the spine gutter
    const e = ext[i] || { cl: [360, 360], cr: [360, 360] }, [c0, c1] = left ? e.cl : e.cr;
    const g = phone.matches ? G.pad : GUTTER;
    const inL = left ? G.pad : g, inR = left ? G.P - g : G.P - G.pad;
    const lo = (inL - G.lx) / G.sp - c0, hi = (inR - G.lx) / G.sp - c1;
    let cx = (G.gw - c0 - c1) / 2;
    cx = lo > hi ? (left ? hi : lo) : Math.min(hi, Math.max(lo, cx));
    const vars = `--page-pad-y:${G.padY}px;--pp:${G.pad}px;--sp:${G.sp};--gx:${G.lx}px;--gw:${G.gw}px;--cx:${cx}px;--gy:${G.py}px;--el:${G.el}px;--line-w:${G.lineW}px`;
    const bl = left ? s.bleedL : s.bleedR;
    let bst = '';
    if (bl) { // fill the page edge to edge: Figma frame (710 x 912/901), scaled to cover, hinged at the spine
      const c = bl[1], fh = Math.min(left ? 901 : 912, c.y + c.h); // the photo may end before the box
      const k = Math.max(G.P / 710, G.vh / fh);
      const x = left ? G.P - 710 * k : 0;
      bst = `left:${x}px;top:${(G.vh - fh * k) / 2}px;height:${fh}px;transform:scale(${k});--hs-k:${1 / k}`;
    }
    return { t, s, left, vars, bl, bst };
  }
  function pageHTML(i, side) {
    const { t, s, left, vars, bl, bst } = pageGeo(i, side);
    const bleed = bl ? `<div class="bleed ${left ? 'bleed-l' : 'bleed-r t-photo'}" style="${bst}">${photo(t, bl[0], bl[1], 'fill', bl[2], bl[3] ? spotsFor(t, bl[3], bl[1]) : '')}</div>` : '';
    const c = split(left ? s.left : s.right);
    return `<div class="page-in" data-spread="${i}" style="${vars}">${bleed}<div class="grp ${left ? 'pl' : 'pr'}">${c.grp}</div>${c.lbl}</div>`;
  }
  // re-lay the shown spread for the current (virtual) window without rebuilding it (no image reloads)
  function applyLayout() {
    [baseL, baseR].forEach((pg) => {
      const pi = pg && pg.firstElementChild;
      if (!pi || !pi.dataset.spread) return;
      const p = pageGeo(+pi.dataset.spread, pg === baseL ? 'l' : 'r');
      pi.style.cssText = p.vars;
      const bl = pi.querySelector(':scope > .bleed');
      if (bl) bl.style.cssText = p.bst;
    });
  }

  /* ---------------- desktop: two base pages + one leaf ---------------- */
  function mountDesktop() {
    book.innerHTML = `<div class="page base-l"></div><div class="page base-r"></div>
      <div class="leaf" aria-hidden="true"><div class="face face-f"></div><div class="face face-b"></div></div>`;
    [baseL, baseR, leaf] = book.children;
  }

  function renderStaticSpread(i) {
    baseL.innerHTML = pageHTML(i, 'l');
    baseR.innerHTML = pageHTML(i, 'r');
    replayIntro();
  }

  // .t-* elements: if an entry animation is attached to them (class .t-in), play it again
  function replayIntro() {
    book.querySelectorAll('.base-l [class*="t-"], .base-r [class*="t-"]').forEach((el) => {
      el.classList.remove('t-in'); void el.offsetWidth; el.classList.add('t-in');
    });
  }

  let flipTimer = 0, flipEnd = null, committed = true;
  function flip(dir) {
    if (isFlipping || !open) return;
    closePanel();
    const to = idx + dir;
    if (to < 0 || to >= count()) return;
    if (phone.matches) { if (reduce.matches) show(to); else pushPhone(to, dir); return; }
    if (reduce.matches) { idx = to; renderStaticSpread(to); sync(); return; }
    isFlipping = true;
    const cur = idx, next = dir > 0;
    const [ff, fb] = leaf.children;
    if (next) { // base: cur.left | to.right; leaf: front cur.right, back to.left, hinged on its left edge
      baseL.innerHTML = pageHTML(cur, 'l'); baseR.innerHTML = pageHTML(to, 'r');
      ff.innerHTML = pageHTML(cur, 'r'); fb.innerHTML = pageHTML(to, 'l');
    } else {    // mirror: base to.left | cur.right; leaf: front cur.left, back to.right, hinged on its right edge
      baseL.innerHTML = pageHTML(to, 'l'); baseR.innerHTML = pageHTML(cur, 'r');
      ff.innerHTML = pageHTML(cur, 'l'); fb.innerHTML = pageHTML(to, 'r');
    }
    ff.className = `face face-f ${next ? 'is-r' : 'is-l'}`;
    fb.className = `face face-b ${next ? 'is-l' : 'is-r'}`;
    leaf.className = `leaf on ${next ? 'leaf-next' : 'leaf-prev'}`;
    void leaf.offsetWidth;            // start from 0deg
    leaf.classList.add('go');         // → -180deg (next) / 180deg (prev)
    idx = to; sync();

    committed = false;
    flipEnd = (e) => { if (e.target === leaf && e.propertyName === 'transform') commitFlip(); };
    leaf.addEventListener('transitionend', flipEnd);
    flipTimer = setTimeout(commitFlip, FLIP_MS + 400);
  }

  function commitFlip() {
    if (committed) return;            // exactly once, whichever fires first
    committed = true;
    clearTimeout(flipTimer);
    leaf.removeEventListener('transitionend', flipEnd);
    renderStaticSpread(idx);
    leaf.className = 'leaf';
    leaf.children[0].innerHTML = ''; leaf.children[1].innerHTML = '';
    isFlipping = false;
  }

  /* ---------------- phones: one page per screen ---------------- */
  let mcur = null;
  function mountPhone() {
    book.innerHTML = '<section class="mpg"></section>';
    mcur = book.firstElementChild;
  }
  function paintPhone(n) {
    mcur.className = `mpg ${n % 2 ? 'is-r' : 'is-l'}`;
    mcur.innerHTML = mpgHTML(n);
    placeSpots(mcur);
  }
  // push transition: the new page slides in, the old one slides out with a shadow passing its edge (300ms)
  const PUSH_MS = 300;
  let pushTimer = 0;
  function pushPhone(to, dir) {
    isFlipping = true;
    const out = mcur, inn = document.createElement('section');
    inn.className = `mpg ${to % 2 ? 'is-r' : 'is-l'}`;
    inn.innerHTML = mpgHTML(to);
    inn.style.transform = `translateX(${dir * 100}%)`;
    book.appendChild(inn);
    placeSpots(inn);
    out.classList.add(dir > 0 ? 'out-l' : 'out-r');
    void inn.offsetWidth;
    book.classList.add('pushing');
    inn.style.transform = 'translateX(0)';
    out.style.transform = `translateX(${-dir * 100}%)`;
    mcur = inn;
    idx = to; sync();
    pushTimer = setTimeout(() => { out.remove(); book.classList.remove('pushing'); isFlipping = false; }, PUSH_MS + 20);
  }

  /* ---------------- build / layout ---------------- */
  function build(i) {
    theme = i;
    const t = THEMES[i];
    themeVars(t);
    reader.querySelector('.rd-head').textContent = `Kitchen Styling Book · ${t.name}`;
    measure(t);
    if (phone.matches) mountPhone(); else { mountDesktop(); renderStaticSpread(idx); }
  }
  function count() { return phone.matches ? SPREAD_COUNT * 2 : SPREAD_COUNT; }

  function show(n, instant) {
    closePanel();
    idx = n;
    if (phone.matches) {
      if (isFlipping) { clearTimeout(pushTimer); book.querySelectorAll('.mpg').forEach((el) => { if (el !== mcur) el.remove(); }); mcur.style.transform = ''; book.classList.remove('pushing'); isFlipping = false; }
      paintPhone(n);
    } else {
      if (isFlipping) commitFlip();
      renderStaticSpread(n);
    }
    sync();
  }

  function sync() {
    btnPrev.hidden = idx <= 0;
    btnNext.hidden = idx >= count() - 1;
    reader.querySelector('.rd-pno').textContent = String(idx + 1).padStart(2, '0');
    reader.querySelector('.rd-count').textContent = `${String(idx + 1).padStart(2, '0')} / ${String(count()).padStart(2, '0')}`;
    const atCover = phone.matches ? idx <= 1 : idx === 0;
    reader.classList.toggle('at-cover', atCover);
    if (open) preload(phone.matches ? idx >> 1 : idx);
  }

  // lazy images: once the book is open, fetch the neighbouring spreads' photos
  function preload(n) {
    [n - 1, n + 1].forEach((k) => {
      if (k < 0 || k >= SPREAD_COUNT) return;
      const s = buildSpread(THEMES[theme], k);
      (s.left + s.right).replace(/src="([^"]+\.webp[^"]*)"/g, (_, u) => { new Image().src = u; return _; });
      [s.bleedL, s.bleedR].forEach((b) => { if (b) new Image().src = img(THEMES[theme].key, b[0]); });
    });
  }

  function relayout() {
    if (theme < 0 || VH) return;
    if (phone.matches) { if (mcur) placeSpots(mcur); return; }
    if (!baseL || !baseL.isConnected) return; // phones: CSS flow layout; mid-rotation: the change handler rebuilds
    if (isFlipping) commitFlip(); else renderStaticSpread(idx);
  }

  /* ---------------- product panel (page 04 hotspots) ---------------- */
  const panel = reader.querySelector('.rd-panel'), dim = reader.querySelector('.rd-dim');
  let panelOpen = false, panelFrom = null;
  function openPanel(k, from) {
    const t = THEMES[theme], p = products(t)[k];
    if (!p) return;
    const im = panel.querySelector('.pnl-img img'), h = (t.hotspots || []).find((x) => x.product === k);
    im.style.visibility = '';
    im.onerror = () => { im.style.visibility = 'hidden'; }; // a light grey box stays
    im.src = img(t.key, h ? HS_IMG[h.photo] : 7);
    im.style.objectPosition = h ? `${h.x}% ${h.y}%` : '';
    panel.querySelector('.pnl-cat').textContent = `${t.name} · ${p.cat}`;
    panel.querySelector('.pnl-name').textContent = p.name;
    panel.querySelector('.pnl-price').textContent = p.price;
    panel.querySelector('.pnl-desc').textContent = p.desc;
    panel.querySelector('.pnl-tags').innerHTML = p.tags.map((x) => `<li>${esc(x)}</li>`).join('');
    panelOpen = true; panelFrom = from || null;
    reader.classList.add('panel-open');
    panel.setAttribute('aria-hidden', 'false');
    panel.querySelector('.pnl-close').focus({ preventScroll: true });
  }
  function closePanel() {
    if (!panelOpen) return;
    panelOpen = false;
    reader.classList.remove('panel-open');
    panel.setAttribute('aria-hidden', 'true');
    if (panelFrom && panelFrom.isConnected) panelFrom.focus({ preventScroll: true }); else reader.focus({ preventScroll: true });
    panelFrom = null;
  }
  // one listener for the whole reader: hotspots (event delegation), not while a page is turning
  reader.addEventListener('click', (e) => {
    const spot = e.target.closest('[data-product]');
    if (!spot || !open || isFlipping || panelOpen) return;
    openPanel(Number(spot.dataset.product), spot);
  });
  panel.querySelector('.pnl-close').addEventListener('click', closePanel);
  dim.addEventListener('click', closePanel);

  /* ---------------- input (ignored while a leaf is turning) ---------------- */
  btnPrev.addEventListener('click', () => flip(-1));
  btnNext.addEventListener('click', () => flip(1));
  btnClose.addEventListener('click', () => { if (!isFlipping) close(); });
  book.addEventListener('click', (e) => {
    const b = e.target.closest('.themes button');
    if (b && onTheme && !isFlipping) onTheme(Number(b.dataset.theme));
  });

  window.addEventListener('keydown', (e) => {
    if (!open) return;
    if (panelOpen) { // the panel takes Esc; arrows don't turn pages behind it
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePanel(); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') e.preventDefault();
      return;
    }
    if (e.key === 'ArrowRight') { e.preventDefault(); flip(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); flip(-1); }
    else if (e.key === 'Escape') { e.preventDefault(); if (!isFlipping) close(); }
  }, true);

  // trackpad: one horizontal swipe = one page
  let wx = 0, wlock = 0;
  reader.addEventListener('wheel', (e) => {
    if (!open || phone.matches) return;
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    const now = performance.now();
    if (now < wlock || isFlipping) return;
    wx += e.deltaX;
    if (Math.abs(wx) > 40) { flip(wx > 0 ? 1 : -1); wx = 0; wlock = now + FLIP_MS + 100; }
  }, { passive: false });

  // touch / pen swipe on tablets (phones use native scroll-snap)
  let sx = null, sy = 0;
  reader.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { sx = e.clientX; sy = e.clientY; } });
  reader.addEventListener('pointercancel', () => { sx = null; });
  // touch: a tap on a reader button acts on release (a click can be swallowed right after a swipe)
  let tapAt = 0, tapBtn = null;
  reader.addEventListener('pointerup', (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { flip(dx < 0 ? 1 : -1); return; }
    const btn = Math.abs(dx) < 8 && Math.abs(dy) < 8 && e.target.closest('button, .rd-dim');
    if (btn && !btn.disabled) { tapAt = performance.now(); tapBtn = btn; btn.click(); }
  });
  reader.addEventListener('click', (e) => { // drop the browser's own click that may follow
    if (e.isTrusted && tapBtn && performance.now() - tapAt < 400) { e.stopPropagation(); e.preventDefault(); } // the tap's own late click (may land on what it opened)
  }, true);

  window.addEventListener('resize', relayout);
  phone.addEventListener('change', () => {
    if (theme < 0) return;
    const keep = phone.matches ? idx * 2 : idx >> 1;
    if (isFlipping) { if (phone.matches) commitFlip(); else { clearTimeout(pushTimer); isFlipping = false; } }
    build(theme); show(Math.min(keep, count() - 1), true);
  });
  if (document.fonts) document.fonts.ready.then(() => { if (theme >= 0) { measure(THEMES[theme]); relayout(); } });

  /* ---------------- API for main.js ---------------- */
  function prepare(i) { // render (hidden) so main.js can measure the cover spread
    idx = 0;
    if (isFlipping) commitFlip();
    build(i);
    show(0, true);
    reader.classList.add('measuring');
  }
  function reveal() {
    reader.classList.remove('measuring');
    reader.classList.add('on');
    document.body.classList.add('is-reading');
    reader.setAttribute('aria-hidden', 'false');
    open = true;
    sync();
    reader.focus({ preventScroll: true }); // keyboard users land in the reader (arrows / Esc work)
  }
  function close() {
    if (!open) return;
    closePanel();
    open = false;
    if (isFlipping) commitFlip();
    document.body.classList.remove('is-reading');
    if (onClose && onClose(idx) === true) return; // main.js shrinks the spread into the book, then calls hideNow()
    hideNow();
  }
  function hideNow() {
    closePanel();
    open = false;
    if (VH) frame(null);
    document.body.classList.remove('is-reading');
    reader.classList.remove('on', 'measuring', 'framing');
    reader.setAttribute('aria-hidden', 'true');
  }
  /* frame the reader into a screen rect {x, y, w, h}: laid out for a window of
     innerWidth x (h / s) and scaled by s = w / innerWidth, so it is the very same
     picture as the scene drawn in the open book. null = back to the whole window. */
  const FX = '<div class="rd-fx" aria-hidden="true"><span class="curl-l"></span><span class="curl-r"></span><span class="spine"></span><span class="hl-l"></span><span class="hl-r"></span></div>';
  function frame(r) {
    if (!r) {
      VH = 0;
      reader.classList.remove('framing');
      reader.style.removeProperty('height');
      reader.style.removeProperty('transform');
      if (!phone.matches) applyLayout();
      return;
    }
    const s = r.w / innerWidth;
    VH = r.h / s;
    reader.classList.remove('measuring');
    reader.classList.add('framing', 'on');
    reader.style.height = VH + 'px';
    reader.style.transform = `translate(${r.x}px, ${r.y}px) scale(${s})`;
    applyLayout();
  }
  // spread n of the current theme as a standalone scene, laid out for a window innerWidth x h
  function scene(n, h) {
    VH = h;
    const t = THEMES[theme];
    const html = phone.matches
      ? `<div class="page base-l solo">${pageHTML(n, 'l')}</div>`
      : `<div class="page base-l">${pageHTML(n, 'l')}</div><div class="page base-r">${pageHTML(n, 'r')}</div>${FX}`;
    VH = 0;
    return `<div class="rd-scene${t.dark ? ' is-dark' : ''}" style="${themeStyle(t)}">${html}</div>`;
  }

  window.StylingBook = {
    themes: THEMES,
    has: (i) => !!THEMES[i],
    prepare, reveal, close, hideNow, frame, scene,
    index: () => idx,
    isOpen: () => open,
    go: (n) => show(n, true),
    cover: (i) => img(THEMES[i].key, 1),
    onClose: (f) => { onClose = f; },
    onTheme: (f) => { onTheme = f; },
  };
})();
