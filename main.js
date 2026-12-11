(() => {
  const root = document.documentElement;
  const shelf = document.getElementById('shelf');
  const wrap = document.getElementById('books');
  const books = [...wrap.querySelectorAll('.book')];
  const titleRow = document.querySelector('.title-row');
  const phone = window.matchMedia('(max-width: 768px)');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  const viewer = document.getElementById('viewer');
  const vposes = [...viewer.querySelectorAll('.vpos')];   // [page layer, cover layer] move together
  const vbooks = [...viewer.querySelectorAll('.vbook')];
  const cover = viewer.querySelector('.cover');
  const $ = (sel) => viewer.querySelector(sel);

  const RATIO = 808 / 1256; // cover width / height (the cover part of the PNG, see .art in style.css)
  const GAP = 24;          // space between a lifted book and the title
  const BOTTOM_MARGIN = 24;

  const THEMES = [
    { lines: ['Warm', 'Wood'],      ko: '따뜻한 우드 주방',   no: 'No.1', paper: '#eae3cf' },
    { lines: ['Sage', 'Green'],     ko: '싱그러운 그린 주방', no: 'No.2', paper: '#e6e8d2' },
    { lines: ['Clean', 'White'],    ko: '깨끗한 화이트 주방', no: 'No.3', paper: '#f0eee6' },
    { lines: ['Quiet', 'Charcoal'], ko: '차분한 차콜 주방',   no: 'No.4', paper: '#e4e2db' },
  ];

  /* state: lib | opening | spread | full | closing */
  let state = 'lib';
  let busy = false;
  let current = -1;
  let openedByKeyboard = false;
  let active = -1;

  /* =================================================================
     Library: hover lifts a book out of the shelf
     ================================================================= */

  // Lift enough to show the whole book (+24px), but never so high that it
  // touches the title (when it sits under it) or the header.
  function computeLift(i) {
    const b = books[i];
    const s = shelf.getBoundingClientRect();
    const top = s.top + b.offsetTop;
    const bottom = top + b.offsetHeight;
    const left = s.left + b.offsetLeft - shelf.scrollLeft;
    const right = left + b.offsetWidth;

    const t = titleRow.getBoundingClientRect();
    const underTitle = right > t.left && left < t.right;
    const limitTop = Math.max(s.top, underTitle ? t.bottom + GAP : 84 + GAP / 2);

    const wanted = Math.max(24, bottom - innerHeight + BOTTOM_MARGIN);
    const allowed = Math.max(0, top - limitTop);
    return Math.min(wanted, allowed);
  }

  // Book size rule: a lifted book must be fully visible and clear of the title.
  //   26 + 631k <= innerHeight - bottomMargin - (titleBottom + GAP)
  function fit() {
    if (phone.matches) { root.style.setProperty('--k', 1); return; }
    const t = titleRow.getBoundingClientRect();
    const avail = innerHeight - BOTTOM_MARGIN - (t.bottom + GAP) - 26;
    const k = Math.min(1, Math.max(0.3, avail / 631));
    root.style.setProperty('--k', k.toFixed(4));
  }
  fit();

  function setActive(i) {
    if (state !== 'lib') return; // frozen while a book is open
    if (i === active) return;
    active = i;
    wrap.classList.toggle('has-active', i >= 0);
    if (i >= 0) wrap.style.setProperty('--lift', computeLift(i) + 'px');
    books.forEach((b, n) => b.classList.toggle('is-active', n === i));
  }

  books.forEach((b, i) => {
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !phone.matches) setActive(i); });
    b.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !phone.matches) setActive(-1); });
    b.addEventListener('focus', () => setActive(i));
    b.addEventListener('blur', () => { if (!phone.matches) setActive(-1); });
  });

  // phone: the book nearest the centre is the active one
  function updateCentered() {
    if (!phone.matches || state !== 'lib') return;
    const mid = shelf.scrollLeft + shelf.clientWidth / 2;
    let best = 0, dist = Infinity;
    books.forEach((b, i) => {
      const d = Math.abs(b.offsetLeft + b.offsetWidth / 2 - mid);
      if (d < dist) { dist = d; best = i; }
    });
    setActive(best);
  }
  shelf.addEventListener('scroll', updateCentered, { passive: true });
  phone.addEventListener('change', () => { fit(); if (state === 'lib') { setActive(-1); updateCentered(); } });
  updateCentered();

  /* =================================================================
     One timeline for the whole open / close motion
       T = p * 1.2s
       0   – 0.5s   other books drop out, title fades, the chosen book is
                    pulled up, flies to the centre and grows (tilts -8deg
                    on the way, back to 0)
       0.35 – 1.2s  cover swings -180deg about the spine, lifting 20px
                    mid-way; the book slides right by half a page so the
                    spread ends up centred; shadows follow the angle
     Closing is the same timeline played backwards.
     ================================================================= */
  const DUR = 1200;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  function bezier(x1, y1, x2, y2) {
    const X = (m) => 3 * (1 - m) * (1 - m) * m * x1 + 3 * (1 - m) * m * m * x2 + m * m * m;
    const Y = (m) => 3 * (1 - m) * (1 - m) * m * y1 + 3 * (1 - m) * m * m * y2 + m * m * m;
    return (t) => {
      if (t <= 0) return 0;
      if (t >= 1) return 1;
      let lo = 0, hi = 1;
      for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (X(m) < t) lo = m; else hi = m; }
      return Y((lo + hi) / 2);
    };
  }
  const E_FLY = bezier(0.22, 1, 0.36, 1);
  const E_OPEN = bezier(0.6, 0.05, 0.25, 1);
  const E_FULL = bezier(0.65, 0, 0.35, 1);
  const E_FV = bezier(0.76, 0, 0.24, 1);

  /* geometry of the viewer book (measured when it opens / on resize) */
  let g = null;

  function layout() {
    const vw = innerWidth, vh = innerHeight;
    let H, top;
    if (phone.matches) {
      H = Math.min(vh * 0.62, (vw - 56) / RATIO);
      top = Math.max(70, (vh - H) / 2 + 12);
    } else {
      // the spread fills the area under the header: 48px above and below, centred;
      // if that is wider than 85% of the window, the width wins (keeps the ratio)
      const HEADER = 84, MARGIN = 48;
      H = Math.min(Math.max(240, vh - HEADER - 2 * MARGIN), (vw * 0.85) / (2 * RATIO));
      top = HEADER + (vh - HEADER - H) / 2;
    }
    const W = H * RATIO;
    viewer.style.setProperty('--W', W + 'px');
    viewer.style.setProperty('--H', H + 'px');
    viewer.style.setProperty('--u', W / 426 + 'px');
    return { vw, vh, W, H, top, cx: (vw - W) / 2 };
  }

  function measureBook(i) {
    const r = books[i].querySelector('.art').getBoundingClientRect();
    return { x0: r.left, y0: r.top, s0: r.width / g.W };
  }

  function fullPose() {
    // scale about the spine so the spread fills the window
    const s = phone.matches ? Math.min(g.vw / g.W, g.vh / g.H) : Math.min(g.vw / (2 * g.W), g.vh / g.H);
    return { s, x: g.vw / 2 - (s * g.W) / 2, y: g.vh / 2 - (s * g.H) / 2 };
  }

  let startOpacity = [];

  let curP = 0, curF = 0;
  function render(p, f = 0) {
    curP = p; curF = f;
    const T = (p * DUR) / 1000;
    const e1 = E_FLY(clamp(T / 0.5));
    const e2 = E_OPEN(clamp((T - 0.35) / 0.85));
    const arc = Math.sin(Math.PI * e1);

    // --- the book: fly to the centre, tilt, grow
    let x = lerp(g.x0, g.cx, e1);
    let y = lerp(g.y0, g.top, e1) - 26 * arc;
    let s = lerp(g.s0, 1, e1);
    if (f > 0 && !useFv()) {
      const F = fullPose(), ef = E_FULL(f);
      x = lerp(x, F.x, ef); y = lerp(y, F.y, ef); s = lerp(s, F.s, ef);
    }
    const tilt = phone.matches ? 0 : -8 * arc;
    const poseTf =
      `translate(${x}px, ${y}px) scale(${s}) translate(${g.W / 2}px, ${g.H / 2}px) rotateY(${tilt}deg) translate(${-g.W / 2}px, ${-g.H / 2}px)`;
    vposes.forEach((el) => { el.style.transform = poseTf; });

    // --- the cover swings open about the spine; the book recentres by half a page
    if (phone.matches) {
      vbooks.forEach((el) => { el.style.transform = 'none'; });
      cover.style.transform = `translateX(${-135 * e2}%)`;
      cover.style.opacity = String(1 - e2);
    } else {
      const shiftTf = `translateX(${(g.W / 2) * e2}px)`;
      vbooks.forEach((el) => { el.style.transform = shiftTf; });
      cover.style.transform = `translateZ(${20 * Math.sin(Math.PI * e2)}px) rotateY(${-180 * e2}deg)`;
      cover.style.opacity = '';
    }

    // --- light and shadow follow the angle (darkest at 90deg, gone at the end)
    viewer.style.setProperty('--open', e2.toFixed(4));
    viewer.style.setProperty('--cs', (0.9 * Math.sin(Math.PI * e2)).toFixed(4));
    viewer.style.setProperty('--fs', clamp(e2 * 2).toFixed(4));
    viewer.style.setProperty('--bs', clamp(2 * (1 - e2)).toFixed(4));

    // --- everything else leaves
    books.forEach((b, n) => {
      if (n === current) return;
      b.style.transform = `translateY(${120 * e1}%)`;
      b.style.opacity = String((startOpacity[n] ?? 1) * (1 - e1));
    });
    titleRow.style.opacity = String(1 - e1);

    renderFv(f);
  }

  /* =================================================================
     Full view (Warm Wood): the spread box grows to the window, FLIP-style:
     real left/top/width/height + font sizes, never scale
     ================================================================= */
  const fview = document.getElementById('fview');
  const noise = document.getElementById('noise');
  const headerEl = document.querySelector('.header');
  const FV_MS = 900;
  const NOISE = 0.05;
  const SB = window.StylingBook;
  const hasPages = () => SB.has(current);           // themes whose inner pages exist
  const useFv = () => hasPages() && !phone.matches; // desktop: the spread grows into the reader
  let fvm = null;

  function measureFv() {
    const R = (sel) => viewer.querySelector(sel).getBoundingClientRect();
    const S = (sel) => parseFloat(getComputedStyle(viewer.querySelector(sel)).fontSize);
    const u = g.W / 426, vw = innerWidth, vh = innerHeight;
    // targets = the reader's cover spread, measured where it will appear (book.js lays it out hidden)
    const s = SB.scale(), B = SB.rect;
    const t = (sel, lh0, tsel, fs1, lh1) => {
      const r = R(sel), b = B(tsel);
      return { a: { l: r.left, t: r.top, fs: S(sel), lh: lh0 }, b: { l: b.left, t: b.top, fs: fs1 * s, lh: lh1 } };
    };
    const li = R('.linfo'), bl = B('.t-line');
    const c1 = R('.linfo > div:nth-child(1)'), c2 = R('.linfo > div:nth-child(2)');
    const b1 = B('.t-i1'), b2 = B('.t-i2');
    const dt = S('.linfo dt'), dd = S('.linfo dd');
    const ph = R('.rphoto'), bp = B('.t-photo');
    return {
      c: { l: g.cx - g.W / 2, t: g.top, w: 2 * g.W, h: g.H },
      kick: t('.lkicker', 1.4, '.t-kick', 20, 1.2),
      title: t('.ltitle', 0.94, '.t-title', 124, 110 / 124),
      ko: t('.lko', 1.4, '.t-ko', 18, 24 / 18),
      line: { a: { l: li.left, t: li.top, w: li.width }, b: { l: bl.left, t: bl.top, w: bl.width } },
      i1: { a: { l: c1.left, t: c1.top, dt, dd, gap: 3 * u }, b: { l: b1.left, t: b1.top, dt: 14 * s, dd: 14 * s, gap: 6 * s } },
      i2: { a: { l: c2.left, t: c2.top, dt, dd, gap: 3 * u }, b: { l: b2.left, t: b2.top, dt: 14 * s, dd: 14 * s, gap: 6 * s } },
      photo: { a: { l: ph.left, t: ph.top, r: ph.right, b: ph.bottom }, b: { l: Math.max(0, bp.left), t: Math.max(0, bp.top), r: Math.min(vw, bp.right), b: Math.min(vh, bp.bottom) } },
    };
  }

  function setNoise(k) { // k: 0 = normal grain, 1 = hidden (full view)
    noise.style.opacity = String(NOISE * (1 - k));
    noise.classList.toggle('off', k >= 1);
  }

  function renderFv(f) {
    if (!(f > 0) || !useFv() || !fvm) {
      fview.style.display = 'none';
      headerEl.style.zIndex = '';
      vposes.forEach((el) => { el.style.opacity = ''; });
      setNoise(f > 0 ? E_FULL(f) : 0);
      return;
    }
    const m = fvm, ef = E_FV(f), vw = innerWidth, vh = innerHeight;
    setNoise(ef);
    const L = m.c.l * (1 - ef), T = m.c.t * (1 - ef);
    const set = (el, o) => Object.assign(el.style, o);
    set(fview, { display: 'block', left: L + 'px', top: T + 'px', width: lerp(m.c.w, vw, ef) + 'px', height: lerp(m.c.h, vh, ef) + 'px' });
    const k = reduce.matches ? 1 : clamp(f * 10); // quick hand-over from the real spread
    fview.style.opacity = String(k);
    vposes.forEach((el) => { el.style.opacity = String(1 - k); });
    const c0 = rgb(THEMES[current].paper), c1 = rgb(SB.themes[current].colors.bg);
    fview.style.background = 'rgb(' + c0.map((v, n) => Math.round(lerp(v, c1[n], ef))).join(', ') + ')';
    fview.style.setProperty('--fe', (1 - ef).toFixed(4));

    const text = (sel, it) => {
      set(fview.querySelector(sel), {
        left: lerp(it.a.l, it.b.l, ef) - L + 'px', top: lerp(it.a.t, it.b.t, ef) - T + 'px',
        fontSize: lerp(it.a.fs, it.b.fs, ef) + 'px', lineHeight: String(lerp(it.a.lh, it.b.lh, ef)),
      });
    };
    text('.fk', m.kick); text('.fh', m.title); text('.fko', m.ko);
    set(fview.querySelector('.fline'), {
      left: lerp(m.line.a.l, m.line.b.l, ef) - L + 'px', top: lerp(m.line.a.t, m.line.b.t, ef) - T + 'px',
      width: lerp(m.line.a.w, m.line.b.w, ef) + 'px',
    });
    [['.fi1', m.i1], ['.fi2', m.i2]].forEach(([sel, it]) => {
      const el = fview.querySelector(sel);
      set(el, { left: lerp(it.a.l, it.b.l, ef) - L + 'px', top: lerp(it.a.t, it.b.t, ef) - T + 'px' });
      el.querySelector('dt').style.fontSize = lerp(it.a.dt, it.b.dt, ef) + 'px';
      el.querySelector('dd').style.fontSize = lerp(it.a.dd, it.b.dd, ef) + 'px';
      el.style.setProperty('--fgap', lerp(it.a.gap, it.b.gap, ef) + 'px');
    });
    const p = m.photo;
    set(fview.querySelector('.fphoto'), {
      left: lerp(p.a.l, p.b.l, ef) - L + 'px', top: lerp(p.a.t, p.b.t, ef) - T + 'px',
      width: lerp(p.a.r - p.a.l, p.b.r - p.b.l, ef) + 'px', height: lerp(p.a.b - p.a.t, p.b.b - p.b.t, ef) + 'px',
    });
  }

  /* ---- tween helpers (rAF) ---- */
  let rafId = 0;
  function tween(from, to, ms, onFrame, done) {
    cancelAnimationFrame(rafId);
    const t0 = performance.now();
    const step = (now) => {
      const k = ms ? clamp((now - t0) / ms) : 1;
      onFrame(from + (to - from) * k);
      if (k < 1) rafId = requestAnimationFrame(step);
      else if (done) done();
    };
    rafId = requestAnimationFrame(step);
  }
  const setState = (s) => {
    state = s; viewer.dataset.state = s;
    const b = document.body.classList;
    b.toggle('is-library', s === 'lib');
    b.toggle('is-book-open', s === 'opening' || s === 'spread' || s === 'closing');
    b.toggle('is-fullview', s === 'full');
  };

  function fill(i) {
    const t = THEMES[i];
    $('.cimg').src = `assets/book-${i + 1}.png?v=26`;
    $('.rphoto').src = `assets/photo-${i + 1}.jpg`;
    $('.lkicker').textContent = `Kitchen Styling Book · ${t.no}`;
    $('.ltitle').innerHTML = t.lines.join('<br>');
    $('.lko').textContent = t.ko;
    $('.lno').textContent = t.no;
    $('.lset').textContent = '3 Pieces Set';
    viewer.style.setProperty('--paper', t.paper);
    if (SB.has(i)) { // the full view grows into this theme's cover spread
      const b = SB.themes[i];
      fview.querySelector('.fk').textContent = `Kitchen Styling Book · ${b.no}`;
      fview.querySelector('.fh').innerHTML = b.lines.join('<br>');
      fview.querySelector('.fko').textContent = b.ko;
      fview.querySelector('.fphoto').src = SB.cover(i);
      fview.style.setProperty('--fv-title', b.colors.title);
      fview.style.setProperty('--fv-kick', b.colors.kick);
      fview.style.setProperty('--fv-body', b.colors.body);
      fview.style.setProperty('--fv-meta', b.colors.meta);
      fview.style.setProperty('--fv-meta-soft', b.colors.metaSoft);
    }
  }
  const rgb = (hex) => [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16));

  function prepare(i) {
    current = i;
    fill(i);
    g = layout();
    Object.assign(g, measureBook(i));
    startOpacity = books.map((b) => parseFloat(getComputedStyle(b).opacity) || 1);
    viewer.classList.toggle('rm', reduce.matches);
    viewer.classList.add('on');
    viewer.setAttribute('aria-hidden', 'false');
    books[i].classList.add('is-chosen'); // the viewer copy takes its place
    wrap.classList.add('is-open');       // books animate via render()
  }

  function cleanup() {
    viewer.classList.remove('on', 'rm');
    viewer.setAttribute('aria-hidden', 'true');
    books.forEach((b) => { b.style.transform = ''; b.style.opacity = ''; });
    titleRow.style.opacity = '';
    books[current].classList.remove('is-chosen');
    wrap.classList.remove('is-open');
  }

  /* =================================================================
     Open / close
     ================================================================= */
  function openBook(i) {
    if (busy || state !== 'lib') return;
    busy = true;
    prepare(i);
    setState('opening');

    const finish = () => { setState('spread'); busy = false; };
    if (reduce.matches) {
      render(1);
      setTimeout(finish, 320);
    } else {
      render(0);
      tween(0, 1, DUR, (p) => render(p), finish);
    }
  }

  function toFull() {
    if (busy || state !== 'spread') return;
    if (hasPages() && phone.matches) { SB.prepare(current); SB.reveal(); return; } // phones: straight to the pages
    busy = true;
    setState('full');
    if (useFv()) { SB.prepare(current); fvm = measureFv(); }
    const ms = useFv() ? (reduce.matches ? 200 : FV_MS) : 800;
    tween(0, 1, ms, (f) => render(1, f), () => {
      busy = false;
      if (useFv()) SB.reveal(); // hand over to the reader (its cover spread is the same picture)
    });
  }

  // reader closed (close button / Esc): back to the library
  SB.onClose(() => { closeBook(); });
  // last page: jump to another theme's book
  SB.onTheme((n) => {
    if (n === current || !SB.has(n) || busy) return;
    books[current].classList.remove('is-chosen');
    current = n;
    books[n].classList.add('is-chosen');
    fill(n);
    SB.prepare(n);
    SB.reveal();
  });

  function fromFull(done) {
    setState('spread');
    tween(1, 0, useFv() ? (reduce.matches ? 200 : FV_MS) : 800, (f) => render(1, f), done);
  }

  function closeBook() {
    if (busy || (state !== 'spread' && state !== 'full')) return;
    busy = true;

    const run = () => {
      setState('closing');
      Object.assign(g, measureBook(current)); // where the book has to land
      const finish = () => {
        cleanup();
        setState('lib');
        busy = false;
        // release the frozen hover; re-apply it if the pointer is over a book
        const b = books[current];
        active = -2;
        setActive(-1);
        if (!phone.matches) {
          const hit = document.elementFromPoint(px, py);
          const over = hit && hit.closest ? hit.closest('.book') : null;
          if (over) setActive(books.indexOf(over));
        }
        if (openedByKeyboard) b.focus({ preventScroll: true });
        updateCentered();
      };
      if (reduce.matches) {
        viewer.classList.remove('on');
        setTimeout(finish, 320);
      } else {
        tween(1, 0, DUR, (p) => render(p), finish); // the same timeline, backwards
      }
    };

    if (state === 'full') fromFull(run); else run();
  }

  window.addEventListener('keydown', (e) => {
    if (SB.isOpen()) return; // the reader handles its own keys
    if (e.key === 'Escape') {
      if (state === 'full') { if (!busy) { busy = true; fromFull(() => { busy = false; }); } } // full view -> open book
      else closeBook();
    }
    // Enter / Space on the book = Open (buttons handle their own Enter)
    if ((e.key === 'Enter' || e.key === ' ') && state === 'spread' && !busy && !e.target.closest('button')) {
      e.preventDefault();
      toFull();
    }
  });

  viewer.addEventListener('click', (e) => {
    if (busy) return;
    if (e.detail > 0 && e.clientY <= document.querySelector('.header').getBoundingClientRect().bottom) return; // header area: no action
    if (state === 'spread') {
      if (e.target.closest('.vbook')) toFull();           // "Open": on the book
      else closeBook();                                   // "Back": outside the book
    } else if (state === 'full') {
      busy = true; fromFull(() => { busy = false; });      // "Back" from full view: reverse to the open book
    }
  });

  window.addEventListener('resize', () => {
    fit();
    if (state === 'lib') {
      if (active >= 0) wrap.style.setProperty('--lift', computeLift(active) + 'px');
      updateCentered();
      return;
    }
    const keep = { x0: g.x0, y0: g.y0, s0: g.s0 };
    g = Object.assign(layout(), keep);
    render(curP, curF); // re-render the current moment of the timeline at the new size
    if (curF > 0 && useFv()) { fvm = measureFv(); renderFv(curF); }
  });

  /* =================================================================
     Drag (mouse) + circle cursor
     ================================================================= */
  const drag = { on: false, x: 0, left: 0, moved: false };

  /* ---- circle cursor (spread / full view): follows the mouse with a light lerp ---- */
  const cursorEl = document.getElementById('cursor');
  const header = document.querySelector('.header');
  const ctarget = { x: -100, y: -100 };
  const cpos = { x: -100, y: -100 };
  let inWindow = false, cmode = null, cShown = false;
  const fine = window.matchMedia('(hover: hover)');

  function cursorTick() {
    requestAnimationFrame(cursorTick);
    const on = viewer.classList.contains('on') && inWindow && fine.matches && !phone.matches && !SB.isOpen();
    if (!on) {
      if (cShown) { cursorEl.classList.remove('show'); cShown = false; cmode = null; }
      viewer.classList.remove('over-header');
      return;
    }
    const overHeader = ctarget.y <= header.getBoundingClientRect().bottom;
    viewer.classList.toggle('over-header', overHeader);

    let mode = null;
    if (!overHeader) {
      if (state === 'full') mode = 'back';
      else {
        const el = document.elementFromPoint(ctarget.x, ctarget.y);
        mode = el && el.closest && el.closest('.vbook') ? 'open' : 'back';
      }
    }
    if (mode !== cmode) {
      if (mode && cmode && !reduce.matches) {            // quick shrink-and-return on a state change
        cursorEl.classList.remove('bump'); void cursorEl.offsetWidth; cursorEl.classList.add('bump');
      }
      cmode = mode;
      if (mode) cursorEl.dataset.mode = mode;
    }
    const show = mode !== null;
    if (show && !cShown) { cpos.x = ctarget.x; cpos.y = ctarget.y; } // appear in place, don't fly in
    cShown = show;
    cursorEl.classList.toggle('show', show);
    cursorEl.classList.toggle('busy', busy || state === 'opening' || state === 'closing');

    cpos.x += (ctarget.x - cpos.x) * 0.2;
    cpos.y += (ctarget.y - cpos.y) * 0.2;
    cursorEl.style.transform = `translate(${cpos.x}px, ${cpos.y}px)`;
  }
  requestAnimationFrame(cursorTick);
  let px = 0, py = 0;

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    px = e.clientX; py = e.clientY;
    ctarget.x = px; ctarget.y = py; inWindow = true;

    if (drag.on) {
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 5) {
        drag.moved = true; shelf.classList.add('dragging');
      }
      if (drag.moved) shelf.scrollLeft = drag.left - dx;
    }
  });
  document.documentElement.addEventListener('mouseleave', () => { inWindow = false; });
  shelf.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || state !== 'lib') return;
    drag.on = true; drag.moved = false; drag.x = e.clientX; drag.left = shelf.scrollLeft;
  });
  window.addEventListener('pointerup', () => {
    if (!drag.on) return;
    drag.on = false; shelf.classList.remove('dragging');
    setTimeout(() => { drag.moved = false; }, 0);
  });
  shelf.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { shelf.scrollLeft += e.deltaY; e.preventDefault(); }
  }, { passive: false });

  /* ---- click a book: open it ---- */
  books.forEach((b, i) => {
    b.addEventListener('click', (e) => {
      if (drag.moved) { e.preventDefault(); return; }
      openedByKeyboard = e.detail === 0;
      openBook(i);
    });
  });

  /* ---- dev hook: ?seek=0.5[&book=2][&full=0.5] freezes the timeline at a moment (for screenshots) ---- */
  const q = new URLSearchParams(location.search);
  // ?read=<spread 0-5>[&book=0]: open the reader directly (for screenshots)
  if (q.has('read')) {
    setTimeout(() => {
      const i = Number(q.get('book') || 0);
      prepare(i); render(1, 0); setState(phone.matches ? 'spread' : 'full');
      document.getElementById('reader').style.transition = 'none';
      SB.prepare(i); SB.reveal(); SB.go(Number(q.get('read')));
      document.querySelectorAll('#reader img').forEach((im) => { im.loading = 'eager'; });
    }, 400);
  }
  if (q.has('seek')) {
    setTimeout(() => {
      const i = Number(q.get('book') || 0);
      prepare(i);
      setState(Number(q.get('seek')) >= 1 ? 'spread' : 'opening');
      if (Number(q.get('full') || 0) > 0 && useFv()) { render(1, 0); fvm = measureFv(); setState('full'); }
      render(clamp(Number(q.get('seek'))), clamp(Number(q.get('full') || 0)));
    }, 400);
  }
})();
