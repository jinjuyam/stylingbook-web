/*
  Styling book reader: 6 spreads per theme, from the Figma "책 내지" frames (1440x900).

  One layout (SPREADS below) + one data object per theme (THEMES). A theme only
  supplies colours, text and its photos; each photo's crop ({x, y, w, h}: the image box
  inside its Figma frame, in Figma px) is data too, because every theme's photos are
  cropped differently. Frame boxes and text positions live in style.css (.sp ...).

  Desktop: the 1440x900 spread is scaled uniformly to fit the window and centred;
  the full-bleed photo panels grow to reach the window edges (see layout()).
  Phones (<=768px): one page (half a spread) per screen, native swipe (scroll-snap).
*/
(() => {
  const V = 'v=24';
  const img = (theme, n) => `assets/book/${theme}/${String(n).padStart(2, '0')}.webp?${V}`;

  const THEMES = [
    {
      key: 'wood', no: 'No.1', lines: ['Warm', 'Wood'], name: 'Warm Wood', paper: '#eae3cf',
      ko: '따뜻한 우드 주방', fin: '일상의 주방에 자연스럽게 스며드는 온기',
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
  ];

  /* ---------------- the one layout ---------------- */
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const lines = (a) => (Array.isArray(a) ? a.map(esc).join('<br>') : esc(a));

  function photo(t, n, crop, cls, eager) {
    const c = crop;
    return `<div class="ph ${cls}"><img src="${img(t.key, n)}" alt="" draggable="false" ${eager ? '' : 'loading="lazy" '}decoding="async"
      style="left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px"></div>`;
  }
  const top3 = (t, kit) => `<p class="bl l-atm L">Atmosphere</p><p class="bl l-theme L">${esc(t.name)}</p>${kit ? '<p class="bl l-kit R">Kitchen Styling Book</p>' : ''}`;
  const pnum = (a, b, bWhite) => `<p class="pn pn-l L">${a}</p><p class="pn pn-r R${bWhite ? ' on-photo' : ''}">${b}</p>`;
  const logo = '<img class="b-logo L" src="assets/book/logo.svg?' + V + '" alt="Kitchenart" width="125" height="21">';

  const SPREADS = [
    // 1. cover spread: big theme name left, main photo right
    (t, P) => `
      ${logo}
      <p class="kick t-kick L">Kitchen Styling Book · ${esc(t.no)}</p>
      <h2 class="cv-title t-title L">${t.lines.map(esc).join('<br>')}</h2>
      <p class="cv-ko t-ko L">${esc(t.ko)}</p>
      <span class="b-line b-line-page t-line L"></span>
      <dl class="info i-1 t-i1 L"><dt>Page</dt><dd class="num">01</dd></dl>
      <dl class="info i-2 t-i2 L"><dt>On the table</dt><dd>Casserole · Saucepan · Fry Pan</dd></dl>
      <div class="bleed bleed-r t-photo">${photo(t, 1, P[0][0], 'fill', true)}</div>`,
    // 2. product shot left / kitchen right
    (t, P) => `
      <div class="bleed bleed-r">${photo(t, 3, P[1][1], 'fill')}</div>
      ${top3(t, false)}
      ${photo(t, 2, P[1][0], 's2-a L')}
      <p class="cap s2-cap L">${lines(t.captions[0])}</p>
      ${pnum('03', '04', true)}`,
    // 3. three-photo grid
    (t, P) => `
      ${top3(t, true)}
      ${photo(t, 4, P[2][0], 's3-a L')}${photo(t, 5, P[2][1], 's3-b L')}
      <p class="cap s3-cap1 L">${lines(t.captions[1])}</p>
      ${photo(t, 6, P[2][2], 's3-c R')}
      <p class="cap s3-cap2 R">${lines(t.captions[2])}</p>
      ${pnum('05', '06')}`,
    // 4. big photo + small collage
    (t, P) => `
      ${top3(t, true)}
      ${photo(t, 8, P[3][1], 's4-b R')}${photo(t, 9, P[3][2], 's4-c R')}${photo(t, 10, P[3][3], 's4-d R')}
      <p class="cap s4-cap R">${lines(t.captions[3])}</p>
      ${photo(t, 7, P[3][0], 's4-a L edge-l')}
      ${pnum('07', '08')}`,
    // 5. kettle spread
    (t, P) => `
      <div class="bleed bleed-l">${photo(t, 11, P[4][0], 'fill')}</div>
      ${photo(t, 12, P[4][1], 's5-b R')}
      <p class="cap s5-cap R">${lines(t.captions[4])}</p>
      ${top3(t, true)}
      ${pnum('09', '10')}`,
    // 6. last page
    (t, P) => `
      ${logo}
      <p class="kick L">Kitchen Styling Book · Fin</p>
      <div class="fin L">
        <h2 class="fin-title">Everyday objects,<br>timeless style</h2>
        <p class="fin-ko">${esc(t.fin)}</p>
      </div>
      <span class="b-line b-line-full L"></span>
      <dl class="info i-1 L"><dt>Page</dt><dd class="num">${esc(t.name)} (${esc(t.no)})</dd></dl>
      <dl class="info i-2 L"><dt>Credits</dt><dd>Art Direction &amp; Styling</dd></dl>
      ${photo(t, 13, P[5][0], 's6-a R')}
      <nav class="themes R" aria-label="Themes">${THEMES_ALL.map((x, n) =>
        `<button type="button" class="${x.key === t.key ? 'is-cur' : ''}" data-theme="${n}"${x.key === t.key ? ' aria-current="true"' : ''}${THEMES[n] ? '' : ' disabled'}>${String(n + 1).padStart(2, '0')} ${esc(x.name)}</button>`).join('')}</nav>`,
  ];

  // names for the theme list on the last page (all four, even before their pages exist)
  const THEMES_ALL = [
    { key: 'wood', name: 'Warm Wood' }, { key: 'green', name: 'Sage Green' },
    { key: 'white', name: 'Clean White' }, { key: 'charcoal', name: 'Quiet Charcoal' },
  ];

  /* ---------------- reader ---------------- */
  const reader = document.getElementById('reader');
  const book = reader.querySelector('.rd-book');
  const btnPrev = reader.querySelector('.rd-prev');
  const btnNext = reader.querySelector('.rd-next');
  const btnClose = reader.querySelector('.rd-close');
  const phone = window.matchMedia('(max-width: 768px)');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  let theme = -1, idx = 0, open = false, turning = false;
  let onClose = null, onTheme = null;
  let spreads = [];

  function themeVars(t) {
    const c = t.colors;
    Object.entries({ bg: c.bg, title: c.title, body: c.body, kick: c.kick, meta: c.meta, 'meta-soft': c.metaSoft, line: c.line, 'on-photo': c.onPhoto })
      .forEach(([k, v]) => reader.style.setProperty('--b-' + k, v));
  }

  function build(i) {
    const t = THEMES[i];
    theme = i;
    themeVars(t);
    book.innerHTML = SPREADS.map((f, n) =>
      `<section class="sp sp${n + 1}" data-n="${n}" aria-label="${n + 1} / ${SPREADS.length}"><div class="st">${f(t, t.photos)}</div></section>`).join('');
    spreads = [...book.querySelectorAll('.sp')];
    if (phone.matches) toPages();
    layout();
  }

  // phones: split every spread into its two pages (a page = the spread clipped to one half)
  function toPages() {
    const pages = [];
    spreads.forEach((sp) => {
      ['l', 'r'].forEach((side, k) => {
        const p = document.createElement('section');
        p.className = `pg pg-${side}`;
        p.dataset.n = String(spreads.indexOf(sp) * 2 + k);
        p.appendChild(sp.firstElementChild.cloneNode(true));
        pages.push(p);
      });
    });
    book.innerHTML = '';
    pages.forEach((p) => book.appendChild(p));
    spreads = pages;
  }

  /* desktop: scale the 1440x900 spread to fit; phones: scale one 720x900 page to fit */
  function layout() {
    if (theme < 0) return;
    const vw = innerWidth, vh = innerHeight;
    const W = phone.matches ? 720 : 1440, H = 900;
    const s = Math.min(vw / W, vh / H);
    const ex = (vw / s - W) / 2, ey = (vh / s - H) / 2; // spare room around the stage, in Figma px
    const k = Math.max(1, (710 + ex) / 710, (900 + 2 * ey) / 900);
    reader.style.setProperty('--s', s);
    reader.style.setProperty('--ox', ex * s + 'px');
    reader.style.setProperty('--oy', ey * s + 'px');
    reader.style.setProperty('--k', k);

    // Page margins: left-page content sits --page-pad from the window's left edge, right-page
    // content --page-pad from its right edge, whatever the letterbox and the stage scale.
    // (translate, in stage px; the Figma margins are 60 on both sides of the 1440 frame)
    const pad = parseFloat(getComputedStyle(reader).getPropertyValue('--page-pad')) || 60;
    const ox = ex * s;
    let dl = 0, dr = 0, el = 0, lineW = 610, lineFull = 1320;
    if (!phone.matches) {
      dl = (pad - ox - 60 * s) / s;
      dr = (vw - pad - ox - 1380 * s) / s;
      el = Math.max(0, pad - 60 * s) / s;                  // left-bleed photos grow back to the edge
      const photoLeft = ox + 730 * s * 1;                  // .bleed-r left edge (spine side, fixed)
      lineW = (photoLeft - 2 * pad) / s;                   // cover rule: pad … pad before the photo
      lineFull = (vw - 2 * pad) / s;                       // last page rule: pad … pad
    }
    reader.style.setProperty('--dl', dl + 'px');
    reader.style.setProperty('--dr', dr + 'px');
    reader.style.setProperty('--rx', dr * s + 'px');
    reader.style.setProperty('--el', el + 'px');
    reader.style.setProperty('--line-w', lineW + 'px');
    reader.style.setProperty('--line-full', lineFull + 'px');
  }

  // lazy images: once the book is open, fetch the neighbours of the page in view
  function warm(n) {
    [n - 1, n, n + 1, n + 2].forEach((k) => {
      const el = spreads[k];
      if (el) el.querySelectorAll('img[loading="lazy"]').forEach((im) => { im.loading = 'eager'; });
    });
  }

  function show(n, instant) {
    idx = n;
    warm(n);
    if (phone.matches) {
      const el = spreads[n];
      if (el) book.scrollTo({ left: el.offsetLeft, behavior: instant || reduce.matches ? 'auto' : 'smooth' });
    } else {
      spreads.forEach((sp, k) => sp.classList.toggle('is-cur', k === n));
    }
    sync();
  }

  function count() { return spreads.length; }
  function sync() {
    btnPrev.hidden = idx <= 0;
    btnNext.hidden = idx >= count() - 1;
    reader.querySelector('.rd-count').textContent = `${idx + 1} / ${count()}`;
    reader.classList.toggle('at-cover', phone.matches ? idx <= 1 : idx === 0);
    if (open) warm(idx);
  }

  /* page turn (desktop): the right half of the current spread is a leaf that swings over
     the spine; its back is the left half of the next spread. Going back is the mirror. */
  function turn(dir) {
    if (turning || !open) return;
    const to = idx + dir;
    if (to < 0 || to >= count()) return;
    if (phone.matches) { show(to); return; }
    if (reduce.matches) { show(to); return; }
    turning = true;
    const cur = spreads[idx], nxt = spreads[to];
    const clone = (sp, half) => {
      const c = document.createElement('div');
      c.className = `half half-${half}`;
      c.appendChild(sp.firstElementChild.cloneNode(true));
      return c;
    };
    const fx = document.createElement('div');
    fx.className = 'turn';
    // underneath: the halves that stay still
    const under = dir > 0 ? [clone(cur, 'l'), clone(nxt, 'r')] : [clone(nxt, 'l'), clone(cur, 'r')];
    const leaf = document.createElement('div');
    leaf.className = `leaf leaf-${dir > 0 ? 'r' : 'l'}`;
    const front = clone(cur, dir > 0 ? 'r' : 'l'); front.classList.add('face-f');
    const back = clone(nxt, dir > 0 ? 'l' : 'r'); back.classList.add('face-b');
    leaf.append(front, back);
    fx.append(...under, leaf);
    book.appendChild(fx);
    spreads.forEach((sp) => sp.classList.remove('is-cur'));
    idx = to; sync();
    requestAnimationFrame(() => requestAnimationFrame(() => fx.classList.add('go')));
    // finish exactly once, whichever comes first (transitionend or the fallback timer);
    // a late timer from an earlier turn can no longer touch this one
    let finished = false;
    const onEnd = (e) => { if (e.target === leaf) done(); };
    const timer = setTimeout(() => done(), 1200);
    function done() {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      leaf.removeEventListener('transitionend', onEnd);
      spreads.forEach((sp) => sp.classList.remove('is-cur'));
      spreads[idx].classList.add('is-cur'); // idx is the target of the latest turn: always exactly one
      fx.remove();
      turning = false;
    }
    leaf.addEventListener('transitionend', onEnd);
  }

  /* ---------------- input ---------------- */
  btnPrev.addEventListener('click', () => turn(-1));
  btnNext.addEventListener('click', () => turn(1));
  btnClose.addEventListener('click', () => close());
  book.addEventListener('click', (e) => {
    const b = e.target.closest('.themes button');
    if (b && onTheme) onTheme(Number(b.dataset.theme));
  });

  window.addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); turn(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); turn(-1); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  }, true);

  // trackpad: one horizontal swipe = one page
  let wx = 0, wlock = 0;
  reader.addEventListener('wheel', (e) => {
    if (!open || phone.matches) return;
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    const now = performance.now();
    if (now < wlock) return;
    wx += e.deltaX;
    if (Math.abs(wx) > 40) { turn(wx > 0 ? 1 : -1); wx = 0; wlock = now + 900; }
  }, { passive: false });

  // touch / pen swipe on tablets (phones use native scroll-snap)
  let sx = null, sy = 0;
  reader.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' && !phone.matches) { sx = e.clientX; sy = e.clientY; } });
  reader.addEventListener('pointerup', (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) turn(dx < 0 ? 1 : -1);
  });

  // phones: keep idx in step with the swipe position
  book.addEventListener('scroll', () => {
    if (!phone.matches || !open) return;
    const n = Math.round(book.scrollLeft / book.clientWidth);
    if (n !== idx) { idx = n; sync(); }
  }, { passive: true });

  window.addEventListener('resize', layout);
  phone.addEventListener('change', () => { if (theme >= 0) { const keep = phone.matches ? idx * 2 : Math.floor(idx / 2); build(theme); show(Math.min(keep, count() - 1), true); } });

  /* ---------------- API for main.js ---------------- */
  function prepare(i) { // render (hidden) so main.js can measure the cover spread
    if (i !== theme || !spreads.length) build(i);
    show(0, true);
    reader.classList.add('measuring');
  }
  function reveal() {
    reader.classList.remove('measuring');
    reader.classList.add('on');
    document.body.classList.add('is-reading');
    reader.setAttribute('aria-hidden', 'false');
    open = true;
    reader.focus({ preventScroll: true }); // keyboard users land in the reader (arrows / Esc work)
  }
  function close() {
    if (!open || turning) return;
    open = false;
    show(0, true);
    document.body.classList.remove('is-reading');
    reader.classList.remove('on');
    reader.setAttribute('aria-hidden', 'true');
    if (onClose) onClose();
  }
  function hideNow() {
    open = false;
    document.body.classList.remove('is-reading');
    reader.classList.remove('on', 'measuring');
    reader.setAttribute('aria-hidden', 'true');
  }

  window.StylingBook = {
    themes: THEMES,
    has: (i) => !!THEMES[i],
    prepare, reveal, close, hideNow,
    isOpen: () => open,
    go: (n) => show(n, true),
    cover: (i) => img(THEMES[i].key, 1),
    onClose: (f) => { onClose = f; },
    onTheme: (f) => { onTheme = f; },
    rect: (sel) => reader.querySelector(`.sp1 ${sel}`).getBoundingClientRect(),
    scale: () => parseFloat(reader.style.getPropertyValue('--s')) || 1,
  };
})();
