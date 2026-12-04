(() => {
  const DESIGN_W = 1440, DESIGN_H = 900, SCALE = 1.08;
  const root = document.documentElement;
  const shelf = document.getElementById('shelf');
  const wrap = document.getElementById('books');
  const pill = document.getElementById('pill');
  const books = [...wrap.querySelectorAll('.book')];
  const phone = window.matchMedia('(max-width: 768px)');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  root.style.setProperty('--scale', SCALE);

  /* ---- fit the 1440x900 design canvas to the window ---- */
  let s = 1;
  function fit() {
    if (phone.matches) { s = 1; root.style.setProperty('--s', 1); root.style.setProperty('--extra', '0px'); return; }
    s = Math.min(innerWidth / DESIGN_W, innerHeight / DESIGN_H);
    const extra = Math.max(0, (innerWidth - DESIGN_W * s) / 2 / s);
    root.style.setProperty('--s', s);
    root.style.setProperty('--extra', extra + 'px');
  }
  fit();

  /* ---- active book: enlarge one, push neighbours outward ---- */
  let active = -1;
  function setActive(i) {
    if (i === active) return;
    active = i;
    wrap.classList.toggle('has-active', i >= 0);
    if (i >= 0) wrap.style.setProperty('--push', (books[i].offsetWidth * (SCALE - 1)) / 2 + 'px');
    books.forEach((b, n) => {
      b.classList.toggle('is-active', n === i);
      b.classList.toggle('is-before', i >= 0 && n < i);
      b.classList.toggle('is-after', i >= 0 && n > i);
    });
  }

  books.forEach((b, i) => {
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !phone.matches) setActive(i); });
    b.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !phone.matches) setActive(-1); });
    b.addEventListener('focus', () => setActive(i));
    b.addEventListener('blur', () => { if (!phone.matches) setActive(-1); });
  });

  /* ---- phone: the book nearest the centre is enlarged ---- */
  function updateCentered() {
    if (!phone.matches) return;
    const mid = shelf.scrollLeft + shelf.clientWidth / 2;
    let best = 0, dist = Infinity;
    books.forEach((b, i) => {
      const d = Math.abs(b.offsetLeft + b.offsetWidth / 2 - mid);
      if (d < dist) { dist = d; best = i; }
    });
    setActive(best);
  }
  shelf.addEventListener('scroll', updateCentered, { passive: true });
  phone.addEventListener('change', () => { fit(); setActive(-1); updateCentered(); });
  window.addEventListener('resize', () => { fit(); updateCentered(); });
  updateCentered();

  /* ---- cursor pill + drag (mouse) ---- */
  const drag = { on: false, x: 0, left: 0, moved: false };
  let px = 0, py = 0, raf = 0;
  const paint = () => { raf = 0; pill.style.transform = `translate(${px + 16}px, ${py + 16}px)`; };

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    px = e.clientX; py = e.clientY;
    if (!raf) raf = requestAnimationFrame(paint);
    pill.classList.toggle('visible', !!e.target.closest('.book') && !drag.moved);
    if (drag.on) {
      const dx = (e.clientX - drag.x) / s;
      if (!drag.moved && Math.abs(dx) > 5 / s) {
        drag.moved = true; shelf.classList.add('dragging'); pill.classList.remove('visible');
      }
      if (drag.moved) shelf.scrollLeft = drag.left - dx;
    }
  });
  document.addEventListener('pointerleave', () => pill.classList.remove('visible'));
  shelf.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag.on = true; drag.moved = false; drag.x = e.clientX; drag.left = shelf.scrollLeft;
  });
  window.addEventListener('pointerup', () => {
    if (!drag.on) return;
    drag.on = false; shelf.classList.remove('dragging');
    setTimeout(() => { drag.moved = false; }, 0);
  });
  shelf.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { shelf.scrollLeft += e.deltaY / s; e.preventDefault(); }
  }, { passive: false });

  /* ---- click: bring the book to the centre (full-view step comes next) ---- */
  books.forEach((b) => {
    b.addEventListener('click', (e) => {
      if (drag.moved) { e.preventDefault(); return; }
      const target = b.offsetLeft + b.offsetWidth / 2 - shelf.clientWidth / 2;
      shelf.scrollTo({ left: target, behavior: reduce.matches ? 'auto' : 'smooth' });
      b.dispatchEvent(new CustomEvent('book:select', { bubbles: true, detail: { id: b.dataset.id } }));
    });
  });
})();
