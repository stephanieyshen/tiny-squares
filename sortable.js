// Drag-to-reorder for the direct children of a grid.
// Mouse: drag starts after a small move. Touch: drag starts after a long press,
// so a normal swipe still scrolls the page.
// onDone receives the children's data-id values in their new order.

const HOLD_MS = 300;
const SLOP = 6;
const EDGE = 70; // auto-scroll zone at the top and bottom of the screen

export function sortable(grid, onDone) {
  let pending = null; // pointer is down but the drag has not started
  let drag = null;    // {el, ghost, x0, y0, x, y, raf}
  let justDragged = false;

  const itemOf = (node) => {
    while (node && node.parentElement !== grid) node = node.parentElement;
    return node;
  };

  function start() {
    const { el, x, y } = pending;
    clearTimeout(pending.timer);
    pending = null;
    const r = el.getBoundingClientRect();
    const ghost = el.cloneNode(true);
    ghost.classList.add('ghost');
    Object.assign(ghost.style, {
      position: 'fixed', left: r.left + 'px', top: r.top + 'px',
      width: r.width + 'px', height: r.height + 'px', margin: 0,
    });
    document.body.append(ghost);
    el.classList.add('dragging');
    drag = { el, ghost, x0: x, y0: y, x, y, raf: 0 };
    drag.raf = requestAnimationFrame(tick);
  }

  function place() {
    const { el, ghost, x0, y0, x, y } = drag;
    ghost.style.transform = `translate(${x - x0}px, ${y - y0}px) scale(1.05)`;
    const over = itemOf(document.elementFromPoint(x, y));
    if (!over || over === el) return;
    if (el.compareDocumentPosition(over) & Node.DOCUMENT_POSITION_FOLLOWING) over.after(el);
    else over.before(el);
  }

  function tick() {
    if (!drag) return;
    if (drag.y < EDGE) window.scrollBy(0, -10);
    else if (drag.y > window.innerHeight - EDGE) window.scrollBy(0, 10);
    place();
    drag.raf = requestAnimationFrame(tick);
  }

  function move(e) {
    if (pending) {
      const far = Math.hypot(e.clientX - pending.x, e.clientY - pending.y) > SLOP;
      if (pending.touch) {
        if (far) cancel(); // it is a scroll, not a long press
        return;
      }
      if (!far) return;
      start();
    }
    if (drag) {
      drag.x = e.clientX;
      drag.y = e.clientY;
      place();
    }
  }

  function finish() {
    if (drag) {
      cancelAnimationFrame(drag.raf);
      drag.ghost.remove();
      drag.el.classList.remove('dragging');
      drag = null;
      justDragged = true;
      setTimeout(() => { justDragged = false; }, 50);
      onDone([...grid.children].map((c) => c.dataset.id));
    }
    cancel();
  }

  function cancel() {
    if (pending) clearTimeout(pending.timer);
    pending = null;
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerup', finish);
    document.removeEventListener('pointercancel', finish);
  }

  grid.addEventListener('pointerdown', (e) => {
    if (pending || drag) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const el = itemOf(e.target);
    if (!el) return;
    const touch = e.pointerType !== 'mouse';
    pending = { el, x: e.clientX, y: e.clientY, touch };
    if (touch) pending.timer = setTimeout(start, HOLD_MS);
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', finish);
    document.addEventListener('pointercancel', finish);
  });

  // While dragging by touch, stop the page from scrolling under the finger.
  grid.addEventListener('touchmove', (e) => { if (drag) e.preventDefault(); }, { passive: false });
  // A drag should not also count as a tap on the tile.
  grid.addEventListener('click', (e) => {
    if (justDragged) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  grid.addEventListener('contextmenu', (e) => { if (drag || pending?.touch) e.preventDefault(); });
  grid.classList.add('sortable');
}
