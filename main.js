(() => {
  const root = document.documentElement;
  const shelf = document.getElementById('shelf');
  const wrap = document.getElementById('books');
  const pill = document.getElementById('pill');
  const books = [...wrap.querySelectorAll('.book')];
  const phone = window.matchMedia('(max-width: 768px)');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---- active book: enlarge one, push neighbours outward ---- */
  let active = -1;
  function setActive(i) {
    if (i === active) return;
    active = i;
    wrap.classList.toggle('has-active', i >= 0);
    if (i >= 0) {
      // lift just enough that the whole book (plus 40px) is inside the window; at least 24px
      const bottom = shelf.getBoundingClientRect().top + books[i].offsetTop + books[i].offsetHeight;
      const room = parseFloat(getComputedStyle(wrap).paddingTop) - 8;
      const lift = Math.min(room, Math.max(24, bottom - innerHeight + 40));
      wrap.style.setProperty('--lift', lift + 'px');
    }
    books.forEach((b, n) => {
      b.classList.toggle('is-active', n === i);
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
  phone.addEventListener('change', () => { setActive(-1); updateCentered(); });
  window.addEventListener('resize', updateCentered);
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
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 5) {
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
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { shelf.scrollLeft += e.deltaY; e.preventDefault(); }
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
