(() => {
  const root = document.documentElement;
  const shelf = document.getElementById('shelf');
  const wrap = document.getElementById('books');
  const pill = document.getElementById('pill');
  const books = [...wrap.querySelectorAll('.book')];
  const titleRow = document.querySelector('.title-row');
  const phone = window.matchMedia('(max-width: 768px)');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  const viewer = document.getElementById('viewer');
  const vpos = document.getElementById('vpos');
  const backBtn = document.getElementById('backBtn');
  const $ = (sel) => viewer.querySelector(sel);

  const RATIO = 426 / 646; // cover width / height
  const GAP = 24;          // space between a lifted book and the title
  const BOTTOM_MARGIN = 24;

  const THEMES = [
    { lines: ['Warm', 'Wood'],     ko: '따뜻한 우드 주방',   no: 'No.1', paper: '#eae3cf', edge: '#cdb27c' },
    { lines: ['Sage', 'Green'],    ko: '싱그러운 그린 주방', no: 'No.2', paper: '#e6e8d2', edge: '#a9be72' },
    { lines: ['Clean', 'White'],   ko: '깨끗한 화이트 주방', no: 'No.3', paper: '#f0eee6', edge: '#d9d6cb' },
    { lines: ['Quiet', 'Charcoal'], ko: '차분한 차콜 주방',  no: 'No.4', paper: '#e4e2db', edge: '#5b5b59' },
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
  //   26 + 646k <= innerHeight - bottomMargin - (titleBottom + GAP)
  function fit() {
    if (phone.matches) { root.style.setProperty('--k', 1); return; }
    const t = titleRow.getBoundingClientRect();
    const avail = innerHeight - BOTTOM_MARGIN - (t.bottom + GAP) - 26;
    const k = Math.min(1, Math.max(0.3, avail / 646));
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
     Viewer geometry
     ================================================================= */
  function layout() {
    const vw = innerWidth, vh = innerHeight;
    let H, top;
    if (phone.matches) {
      H = Math.min(vh * 0.62, (vw - 56) / RATIO);
      top = Math.max(70, (vh - H) / 2 + 12);
    } else {
      const t = titleRow.getBoundingClientRect();
      const top0 = Math.min(246, t.bottom + 66);           // spread top in the Figma frame
      const avail = vh - top0 - 30;
      H = Math.max(240, Math.min(vh * 0.75, avail, (vw * 0.88) / (2 * RATIO)));
      top = top0 + Math.max(0, (avail - H) / 2);
    }
    const W = H * RATIO;
    viewer.style.setProperty('--W', W + 'px');
    viewer.style.setProperty('--H', H + 'px');
    viewer.style.setProperty('--u', W / 426 + 'px');
    return { vw, vh, W, H, top };
  }

  const tf = (x, y, s) => `translate(${x}px, ${y}px) scale(${s})`;
  const poseCentered = (L) => tf((L.vw - L.W) / 2, L.top, 1);
  function poseFull(L) {
    // scale about the spine (x = W/2, y = H/2) so the spread fills the window
    const s = phone.matches ? Math.min(L.vw / L.W, L.vh / L.H) : Math.min(L.vw / (2 * L.W), L.vh / L.H);
    return tf(L.vw / 2 - (s * L.W) / 2, L.vh / 2 - (s * L.H) / 2, s);
  }
  const poseAtBook = (L, i) => {
    const r = books[i].querySelector('img').getBoundingClientRect();
    return tf(r.left, r.top, r.width / L.W);
  };

  function fill(i) {
    const t = THEMES[i];
    $('.cimg').src = `assets/book-${i + 1}.png`;
    $('.rphoto').src = `assets/photo-${i + 1}.jpg`;
    $('.lkicker').textContent = `Kitchen Styling Book · ${t.no}`;
    $('.ltitle').innerHTML = t.lines.join('<br>');
    $('.lko').textContent = t.ko;
    $('.lno').textContent = t.no;
    $('.lset').textContent = '3 Pieces Set';
    viewer.style.setProperty('--paper', t.paper);
    viewer.style.setProperty('--edge', t.edge);
  }

  const wait = (ms) => new Promise((r) => setTimeout(r, reduce.matches ? Math.min(ms, 320) : ms));
  const setState = (s) => { state = s; viewer.dataset.state = s; };

  /* =================================================================
     Open / close
     ================================================================= */
  async function openBook(i) {
    if (busy || state !== 'lib') return;
    busy = true; current = i;
    pill.classList.remove('visible');
    fill(i);
    const L = layout();

    viewer.classList.toggle('rm', reduce.matches);
    viewer.dataset.dir = 'fwd';
    vpos.style.transition = 'none';
    vpos.style.transform = reduce.matches ? poseCentered(L) : poseAtBook(L, i); // start exactly over the clicked book
    viewer.classList.add('on');
    viewer.setAttribute('aria-hidden', 'false');
    setState('opening');

    books[i].classList.add('is-chosen');   // hide the shelf copy; the viewer copy takes over
    wrap.classList.add('is-open');         // other books drop out
    void vpos.offsetWidth;                 // commit the start pose
    vpos.style.transition = '';

    // the start pose was committed by the reflow above, so these now transition
    vpos.style.transform = poseCentered(L);
    viewer.classList.add('open');

    await wait(1400);
    setState('spread');
    viewer.classList.add('ui');
    busy = false;
    backBtn.focus({ preventScroll: true });
  }

  async function toFull() {
    if (busy || state !== 'spread') return;
    busy = true;
    pill.classList.remove('visible');
    viewer.dataset.dir = 'full';
    setState('full');
    vpos.style.transform = poseFull(layout());
    await wait(800);
    busy = false;
  }

  async function toSpread() {
    viewer.dataset.dir = 'full';
    setState('spread');
    vpos.style.transform = poseCentered(layout());
    await wait(800);
  }

  async function closeBook() {
    if (busy || (state !== 'spread' && state !== 'full')) return;
    busy = true;
    pill.classList.remove('visible');
    if (state === 'full') await toSpread();

    setState('closing');
    viewer.classList.remove('ui');
    viewer.dataset.dir = 'rev';
    const L = layout();
    viewer.classList.remove('open');                 // 0–.7s  cover closes
    vpos.style.transform = poseAtBook(L, current);   // .7–1.2s book returns to its slot

    setTimeout(() => wrap.classList.remove('is-open'), reduce.matches ? 0 : 1000); // 1.0s others rise
    await wait(1400);

    const b = books[current];
    viewer.classList.remove('on');
    viewer.setAttribute('aria-hidden', 'true');
    b.classList.remove('is-chosen');
    setState('lib');
    busy = false;

    // release the frozen hover state, then re-apply it if the pointer is over a book
    active = -2;
    setActive(-1);
    if (!phone.matches) {
      const hit = document.elementFromPoint(px, py);
      const over = hit && hit.closest ? hit.closest('.book') : null;
      if (over) setActive(books.indexOf(over));
    }
    if (openedByKeyboard) b.focus({ preventScroll: true });
    updateCentered();
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeBook();
  });

  viewer.addEventListener('click', (e) => {
    if (busy) return;
    if (e.target.closest('.back-btn')) { closeBook(); return; }
    if (state === 'spread') {
      if (e.target.closest('.rpage')) toFull();           // "Read"
      else if (!e.target.closest('.vbook')) closeBook();  // "Back" (outside the book)
    } else if (state === 'full') {
      toSpread();                                          // "Back" from full view
    }
  });

  window.addEventListener('resize', () => {
    fit();
    if (state === 'lib') {
      if (active >= 0) wrap.style.setProperty('--lift', computeLift(active) + 'px');
      updateCentered();
      return;
    }
    if (busy) return;
    const L = layout();
    vpos.style.transition = 'none';
    vpos.style.transform = state === 'full' ? poseFull(L) : poseCentered(L);
    void vpos.offsetWidth;
    vpos.style.transition = '';
  });

  /* =================================================================
     Cursor pill + drag (mouse)
     ================================================================= */
  const drag = { on: false, x: 0, left: 0, moved: false };
  let px = 0, py = 0, raf = 0;
  const paint = () => { raf = 0; pill.style.transform = `translate(${px + 16}px, ${py + 16}px)`; };

  function pillLabel(target) {
    if (busy) return null;
    if (state === 'lib') return target.closest('.book') && !drag.moved ? 'Open' : null;
    if (state === 'spread') {
      if (target.closest('.back-btn') || target.closest('.lpage')) return null;
      return target.closest('.rpage') ? 'Read' : target.closest('.vbook') ? null : 'Back';
    }
    if (state === 'full') return 'Back';
    return null;
  }

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    px = e.clientX; py = e.clientY;
    if (!raf) raf = requestAnimationFrame(paint);

    const label = pillLabel(e.target);
    if (label) pill.textContent = label;
    pill.classList.toggle('visible', !!label);

    if (drag.on) {
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 5) {
        drag.moved = true; shelf.classList.add('dragging'); pill.classList.remove('visible');
      }
      if (drag.moved) shelf.scrollLeft = drag.left - dx;
    }
  });
  document.addEventListener('pointerleave', () => pill.classList.remove('visible'));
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
})();
