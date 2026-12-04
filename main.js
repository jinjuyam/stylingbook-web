(() => {
  const shelf = document.getElementById('shelf');
  const wrap = document.getElementById('books');
  const pill = document.getElementById('pill');
  const books = [...wrap.querySelectorAll('.book')];
  const touchMode = window.matchMedia('(hover: none), (max-width: 768px)');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---- active book: enlarge one, push neighbours outward ---- */
  let active = -1;
  function setActive(i) {
    if (i === active) return;
    active = i;
    wrap.classList.toggle('has-active', i >= 0);
    books.forEach((b, n) => {
      b.classList.toggle('is-active', n === i);
      b.classList.toggle('is-before', i >= 0 && n < i);
      b.classList.toggle('is-after', i >= 0 && n > i);
    });
  }

  books.forEach((b, i) => {
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !touchMode.matches) setActive(i); });
    b.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !touchMode.matches) setActive(-1); });
    b.addEventListener('focus', () => setActive(i));
    b.addEventListener('blur', () => { if (!touchMode.matches) setActive(-1); });
  });

  /* ---- touch: the book nearest the centre is enlarged ---- */
  function updateCentered() {
    if (!touchMode.matches) return;
    const mid = shelf.scrollLeft + shelf.clientWidth / 2;
    let best = 0, dist = Infinity;
    books.forEach((b, i) => {
      const d = Math.abs(b.offsetLeft + b.offsetWidth / 2 - mid);
      if (d < dist) { dist = d; best = i; }
    });
    setActive(best);
  }
  shelf.addEventListener('scroll', updateCentered, { passive: true });
  touchMode.addEventListener('change', () => { setActive(-1); updateCentered(); });
  window.addEventListener('resize', updateCentered);
  updateCentered();

  /* ---- drag / wheel to scroll horizontally (mouse) ---- */
  const drag = { on: false, x: 0, left: 0, moved: false };

  /* ---- cursor pill follows the mouse over books ---- */
  let px = 0, py = 0, raf = 0;
  function paint() {
    raf = 0;
    pill.style.transform = `translate(${px + 16}px, ${py + 16}px)`;
  }
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    px = e.clientX; py = e.clientY;
    if (!raf) raf = requestAnimationFrame(paint);
    pill.classList.toggle('visible', !!e.target.closest('.book') && !drag.moved);
  });
  document.addEventListener('pointerleave', () => pill.classList.remove('visible'));

  shelf.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag.on = true; drag.moved = false; drag.x = e.clientX; drag.left = shelf.scrollLeft;
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag.on) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 5) {
      drag.moved = true;
      shelf.classList.add('dragging');
      pill.classList.remove('visible');
    }
    if (drag.moved) shelf.scrollLeft = drag.left - dx;
  });
  window.addEventListener('pointerup', () => {
    if (!drag.on) return;
    drag.on = false;
    shelf.classList.remove('dragging');
    setTimeout(() => { drag.moved = false; }, 0);
  });
  shelf.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      shelf.scrollLeft += e.deltaY;
      e.preventDefault();
    }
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
