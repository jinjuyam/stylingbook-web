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

  // phone: the carousel's book in view (snapped to the left) names itself under the cover
  const mName = document.querySelector('.m-name'), mSub = document.querySelector('.m-sub');
  const mDots = [...document.querySelectorAll('.m-dots span')];
  let mIdx = -1;
  function updateCentered() {
    if (!phone.matches || state !== 'lib') return;
    const step = books.length > 1 ? books[1].offsetLeft - books[0].offsetLeft : 1;
    const best = Math.min(books.length - 1, Math.max(0, Math.round(shelf.scrollLeft / step)));
    if (best === mIdx) return;
    mIdx = best;
    const t = window.StylingBook.themes[best];
    mName.textContent = t ? `${t.no} ${t.name}` : '';
    mSub.textContent = t ? t.ko : THEMES[best].ko;
    mDots.forEach((d, n) => d.classList.toggle('on', n === best));
  }
  document.querySelector('.m-open').addEventListener('click', () => { if (mIdx >= 0) { openedByKeyboard = false; openBook(mIdx); } });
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

    if (!useFv()) setNoise(f > 0 ? E_FULL(f) : 0);
  }

  /* =================================================================
     Full view: the open book's spread IS the reader's spread (book.js scene),
     so opening = the whole scene grows from the book's rect to the window
     (SB.frame), and the reader is already in place when it lands.
     ================================================================= */
  const noise = document.getElementById('noise');
  const FV_MS = 900;
  const NOISE = 0.05;
  const SB = window.StylingBook;
  const hasPages = () => SB.has(current);           // themes whose inner pages exist
  const useFv = () => hasPages() && !phone.matches; // desktop: the spread grows into the reader
  const vscs = [...viewer.querySelectorAll('.vsc')]; // [right page, left page (inside of the cover)]

  function setNoise(k) { // k: 0 = normal grain, 1 = hidden (full view)
    noise.style.opacity = String(NOISE * (1 - k));
    noise.classList.toggle('off', k >= 1);
  }

  // draw the reader's spread n into the open book: rendered for a window-wide scene, scaled to the book
  let sceneN = 0;
  function paintScene(n) {
    if (!hasPages() || !g) return;
    sceneN = n;
    const vw = innerWidth, s = (phone.matches ? g.W : 2 * g.W) / vw, h = g.H / s;
    const html = SB.scene(n, h);
    vscs.forEach((el, k) => {
      const right = el.closest('.rpage');
      el.innerHTML = html;
      el.style.width = vw + 'px';
      el.style.height = h + 'px';
      // right page shows the scene's right half, the cover's inside its left half
      el.style.transform = `translateX(${right && !phone.matches ? -g.W : 0}px) scale(${s})`;
    });
  }

  // the open spread's rect on screen (right page + the cover lying open on the left)
  function bookRect() {
    const r = viewer.querySelector('.rpage').getBoundingClientRect();
    return { x: r.left - r.width, y: r.top, w: 2 * r.width, h: r.height };
  }
  const lerpRect = (a, e) => ({ x: lerp(a.x, 0, e), y: lerp(a.y, 0, e), w: lerp(a.w, innerWidth, e), h: lerp(a.h, innerHeight, e) });
  let fvFrom = null; // book rect the current grow/shrink runs from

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
    $('.cimg').src = `assets/book-${i + 1}.png?v=39`;
    viewer.style.setProperty('--paper', SB.has(i) ? SB.themes[i].colors.bg : THEMES[i].paper);
    if (SB.has(i)) { SB.prepare(i); paintScene(0); } // reader built (hidden) + its spread 1 in the book
  }

  function prepare(i) {
    current = i;
    g = layout();
    Object.assign(g, measureBook(i));
    fill(i);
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
    if (phoneRead.matches && SB.has(i)) { mOpen(i); return; } // phones held upright: cover → first page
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
    if (hasPages() && phone.matches) { SB.reveal(); return; } // phones: straight to the pages
    busy = true;
    setState('full');
    if (useFv() && reduce.matches) { setNoise(1); SB.reveal(); busy = false; return; }
    if (useFv()) {
      fvFrom = bookRect();
      SB.frame(fvFrom);                                      // same picture as the book, on top of it
      vposes.forEach((el) => { el.style.opacity = '0'; });
      tween(0, 1, FV_MS, (f) => { const e = E_FLY(f); curF = f; SB.frame(lerpRect(fvFrom, e)); setNoise(e); }, () => {
        SB.frame(null); SB.reveal(); busy = false;           // it already is the reader's spread
      });
      return;
    }
    tween(0, 1, 800, (f) => render(1, f), () => { busy = false; });
  }

  /* ---- phones (upright): the cover grows to fill the screen, then swings open on its left edge ---- */
  const phoneRead = window.matchMedia('(max-width: 768px) and (orientation: portrait)');
  let mOpenNow = false;
  const M_GROW = 500, M_SWING = 700;
  const tf = (x, y, s, a) => `translate(${x}px, ${y}px) scale(${s}) rotateY(${a}deg)`;
  function coverLeaf(i, r) {
    const ov = document.createElement('div');
    ov.className = 'm-cover';
    ov.setAttribute('aria-hidden', 'true');
    ov.innerHTML = `<div class="m-leaf" style="width:${r.width}px;height:${r.height}px"><img src="assets/book-${i + 1}.png?v=39" alt="" draggable="false"><i class="m-shade"></i></div>`;
    document.body.appendChild(ov);
    return [ov, ov.firstElementChild, ov.querySelector('.m-shade')];
  }
  function fullRect(r) { // cover scaled to fill the screen, hinged on the left edge
    const s = Math.max(innerWidth / r.width, innerHeight / r.height);
    return { x: 0, y: (innerHeight - r.height * s) / 2, s };
  }
  function mOpen(i) {
    busy = true; current = i; mOpenNow = true;
    SB.prepare(i);
    setState('full');
    if (reduce.matches) { SB.reveal(); busy = false; return; }
    const r = books[i].querySelector('.art').getBoundingClientRect();
    const [ov, leaf, shade] = coverLeaf(i, r), F = fullRect(r);
    books[i].classList.add('is-chosen');
    leaf.animate([{ transform: tf(r.left, r.top, 1, 0) }, { transform: tf(F.x, F.y, F.s, 0) }],
      { duration: M_GROW, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }).onfinish = () => {
      SB.reveal(); // page 1 waits under the cover
      shade.animate([{ opacity: 0 }, { opacity: 1 }], { duration: M_SWING / 2, fill: 'forwards' });
      leaf.animate([{ transform: tf(F.x, F.y, F.s, 0) }, { transform: tf(F.x, F.y, F.s, -180) }],
        { duration: M_SWING, easing: 'cubic-bezier(0.6, 0.05, 0.25, 1)', fill: 'forwards' }).onfinish = () => {
        ov.remove(); books[i].classList.remove('is-chosen'); busy = false;
      };
    };
  }
  function mClose() {
    busy = true;
    const i = current;
    if (phone.matches) { shelf.scrollLeft = books[i].offsetLeft - 24; mIdx = -1; }
    const done = () => {
      SB.hideNow();
      books.forEach((b) => b.classList.remove('is-chosen'));
      mOpenNow = false; setState('lib'); busy = false;
      updateCentered();
    };
    if (reduce.matches) { done(); return; }
    books[i].classList.add('is-chosen');
    const r = books[i].querySelector('.art').getBoundingClientRect();
    const [ov, leaf, shade] = coverLeaf(i, r), F = fullRect(r);
    shade.style.opacity = '1';
    shade.animate([{ opacity: 1 }, { opacity: 0 }], { duration: M_SWING, fill: 'forwards' });
    leaf.animate([{ transform: tf(F.x, F.y, F.s, -180) }, { transform: tf(F.x, F.y, F.s, 0) }],
      { duration: M_SWING, easing: 'cubic-bezier(0.6, 0.05, 0.25, 1)', fill: 'forwards' }).onfinish = () => {
      SB.hideNow(); setState('lib'); // the library is back behind the closed cover
      leaf.animate([{ transform: tf(F.x, F.y, F.s, 0) }, { transform: tf(r.left, r.top, 1, 0) }],
        { duration: M_GROW, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }).onfinish = () => { ov.remove(); done(); };
    };
  }

  // reader closed (close button / Esc): back to the library
  SB.onClose(() => {
    if (mOpenNow) { if (busy) return false; mClose(); return true; }
    if (state === 'full' && useFv()) { if (busy) return false; closeBook(); return true; } // shrink back into the book
    closeBook();
    return false;
  });
  // last page: jump to another theme's book
  SB.onTheme((n) => {
    if (n === current || !SB.has(n) || busy) return;
    books[current].classList.remove('is-chosen');
    current = n;
    books[n].classList.add('is-chosen');
    fill(n);
    SB.reveal();
  });

  function fromFull(done) {
    const end = () => {
      vposes.forEach((el) => { el.style.opacity = ''; });
      SB.hideNow();
      setNoise(0);
      curF = 0;
      setState('spread');
      done();
    };
    if (!useFv()) { setState('spread'); tween(1, 0, 800, (f) => render(1, f), () => { setNoise(0); done(); }); return; }
    paintScene(SB.index());       // the book now holds the spread being read
    if (reduce.matches) { end(); return; }
    fvFrom = bookRect();
    tween(1, 0, FV_MS, (f) => { const e = E_FLY(f); curF = f; SB.frame(lerpRect(fvFrom, e)); setNoise(e); }, end);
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
    if (mOpenNow) return; // the reader lays itself out
    if (state === 'lib') {
      if (active >= 0) wrap.style.setProperty('--lift', computeLift(active) + 'px');
      updateCentered();
      return;
    }
    const keep = { x0: g.x0, y0: g.y0, s0: g.s0 };
    g = Object.assign(layout(), keep);
    render(curP, useFv() ? 0 : curF); // re-render the current moment of the timeline at the new size
    paintScene(sceneN);
    if (state === 'full' && useFv() && busy) { fvFrom = bookRect(); SB.frame(lerpRect(fvFrom, E_FLY(curF))); }
  });

  /* =================================================================
     Drag (mouse) + circle cursor
     ================================================================= */
  const drag = { on: false, x: 0, left: 0, moved: false, lastX: 0, lastT: 0, v: 0 };

  /* ---- smooth shelf scroll: wheel + drag ease toward a target; a flick keeps gliding ---- */
  let sTarget = 0, sPos = 0, sRaf = 0;
  const clampLeft = (v) => Math.max(0, Math.min(shelf.scrollWidth - shelf.clientWidth, v));
  function shelfTick() {
    sPos += (sTarget - sPos) * (reduce.matches ? 1 : 0.1);
    if (Math.abs(sTarget - sPos) < 0.5) sPos = sTarget;
    shelf.scrollLeft = sPos;
    sRaf = sPos === sTarget ? 0 : requestAnimationFrame(shelfTick);
  }
  function glideTo(x) {
    if (!sRaf) sPos = shelf.scrollLeft;               // start from wherever the shelf is now
    sTarget = clampLeft(x);
    if (!sRaf) sRaf = requestAnimationFrame(shelfTick);
  }
  function stopGlide() { cancelAnimationFrame(sRaf); sRaf = 0; }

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
      if (drag.moved) {
        const now = performance.now(), dt = now - drag.lastT;
        if (dt > 0) drag.v = drag.v * 0.6 + ((e.clientX - drag.lastX) / dt) * 0.4;   // px/ms, smoothed
        drag.lastX = e.clientX; drag.lastT = now;
        glideTo(drag.left - dx);
      }
    }
  });
  document.documentElement.addEventListener('mouseleave', () => { inWindow = false; });
  shelf.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || state !== 'lib') return;
    stopGlide();
    drag.on = true; drag.moved = false; drag.x = drag.lastX = e.clientX; drag.left = shelf.scrollLeft;
    drag.lastT = performance.now(); drag.v = 0;
  });
  window.addEventListener('pointerup', () => {
    if (!drag.on) return;
    drag.on = false; shelf.classList.remove('dragging');
    // flick: keep sliding in the drag direction (ignored if the mouse stopped before letting go)
    if (drag.moved && performance.now() - drag.lastT < 80) glideTo(sTarget - drag.v * 260);
    setTimeout(() => { drag.moved = false; }, 0);
  });
  shelf.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      const d = e.deltaY * (e.deltaMode === 1 ? 40 : 1);   // line-mode wheels (Firefox) report lines
      glideTo((sRaf ? sTarget : shelf.scrollLeft) + d);
    }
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
      prepare(i); render(1, 0); setState(phone.matches ? 'spread' : 'full'); setNoise(phone.matches ? 0 : 1);
      document.getElementById('reader').style.transition = 'none';
      vposes.forEach((el) => { el.style.opacity = phone.matches ? '' : '0'; });
      SB.reveal(); SB.go(Number(q.get('read')));
      document.querySelectorAll('#reader img').forEach((im) => { im.loading = 'eager'; });
    }, 400);
  }
  if (q.has('seek')) {
    setTimeout(() => {
      const i = Number(q.get('book') || 0);
      prepare(i);
      setState(Number(q.get('seek')) >= 1 ? 'spread' : 'opening');
      render(clamp(Number(q.get('seek'))), clamp(Number(q.get('full') || 0)));
    }, 400);
  }
})();
