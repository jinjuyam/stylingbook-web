(() => {
  const root = document.documentElement;
  const shelf = document.getElementById('shelf');
  const wrap = document.getElementById('books');
  const pill = document.getElementById('pill');
  const books = [...wrap.querySelectorAll('.book')];
  const phone = window.matchMedia('(max-width: 768px)');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---- active book: lift it out of the shelf ---- */
  const titleRow = document.querySelector('.title-row');
  const GAP = 24; // breathing room between the lifted book and the title / header

  // Lift enough to show the whole book (+40px), but never so high that it
  // touches the title (when it sits under it) or the header. Recomputed per
  // hover and on resize, so it adapts to every window size.
  function computeLift(i) {
    const b = books[i];
    const s = shelf.getBoundingClientRect();
    const top = s.top + b.offsetTop;                  // book top (label), un-lifted
    const bottom = top + b.offsetHeight;
    const left = s.left + b.offsetLeft - shelf.scrollLeft;
    const right = left + b.offsetWidth;

    const t = titleRow.getBoundingClientRect();
    const underTitle = right > t.left && left < t.right;
    const limitTop = Math.max(s.top, underTitle ? t.bottom + GAP : 84 + GAP / 2); // shelf clips above s.top

    const wanted = Math.max(24, bottom - innerHeight + BOTTOM_MARGIN);
    const allowed = Math.max(0, top - limitTop);
    return Math.min(wanted, allowed);
  }

  /* Size rule: when a book is lifted, its whole body must be visible AND stay
     clear of the title. Wrapper = label(26px) + cover(646*k), so
       26 + 646k <= innerHeight - bottomMargin - (titleBottom + GAP)
     -> k is derived from the window height (max 1 = the Figma size). */
  const BOTTOM_MARGIN = 24;
  function fit() {
    if (phone.matches) { root.style.setProperty('--k', 1); return; }
    const t = titleRow.getBoundingClientRect();
    const avail = innerHeight - BOTTOM_MARGIN - (t.bottom + GAP) - 26;
    const k = Math.min(1, Math.max(0.3, avail / 646));
    root.style.setProperty('--k', k.toFixed(4));
  }
  fit();

  let active = -1;
  function setActive(i) {
    if (i === active) return;
    active = i;
    wrap.classList.toggle('has-active', i >= 0);
    if (i >= 0) wrap.style.setProperty('--lift', computeLift(i) + 'px');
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
  phone.addEventListener('change', () => { fit(); setActive(-1); updateCentered(); });
  window.addEventListener('resize', () => {
    fit();
    if (active >= 0) wrap.style.setProperty('--lift', computeLift(active) + 'px');
    updateCentered();
  });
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
