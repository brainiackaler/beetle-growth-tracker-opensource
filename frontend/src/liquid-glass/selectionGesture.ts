/** Coordinates are relative to the padding box, including the scroll offset. */
export interface Choice {
  el: HTMLElement;
  x: number;
  y: number;
  width: number;
  height: number;
}

export const selected = (el: Element) =>
  el.matches('[aria-current="page"], [aria-selected="true"], [aria-pressed="true"], [aria-checked="true"], [aria-current="true"], .active');

function enabled(el: HTMLElement) {
  return !el.matches(':disabled, [aria-disabled="true"]');
}

export function measure(track: HTMLElement) {
  const rect = track.getBoundingClientRect();
  const left = rect.left + track.clientLeft - track.scrollLeft;
  const top = rect.top + track.clientTop - track.scrollTop;
  const choices = Array.from(track.querySelectorAll<HTMLElement>(':scope > [data-liquid-item]'), el => {
    const r = el.getBoundingClientRect();
    return { el, x: r.left - left + r.width / 2, y: r.top - top + r.height / 2, width: r.width, height: r.height };
  }).filter(item => item.width > 0 && item.height > 0);
  return { choices, left, top };
}

const edgeSlop = 4;

export function nearest(choices: Choice[], x: number, y: number, previous?: Choice) {
  // Pick the row first. The columns of a wrapped group need not line up.
  const rowGap = (item: Choice) => Math.max(0, Math.abs(item.y - y) - item.height / 2);
  const gap = (item: Choice) => Math.max(0, Math.abs(item.x - x) - item.width / 2);
  const next = choices.reduce((a, b) => {
    const delta = rowGap(b) - rowGap(a);
    if (delta !== 0) return delta < 0 ? b : a;
    return gap(b) < gap(a) ? b : a;
  }, choices[0]);
  // In a gutter, keep the last cell instead of breaking a four-way tie by DOM order.
  // Entering any button always wins, including cells with unequal widths.
  if (previous && (gap(next) > 0 || rowGap(next) > 0)
      && gap(previous) <= edgeSlop && rowGap(previous) <= edgeSlop) return previous;
  return next;
}

interface Gesture {
  press: (item: Choice) => void;
  drag: (x: number, dy: number, item: Choice) => void;
  release: (item?: Choice) => void;
}

/**
 * Leave taps to the real link or button. A wrapped selector can also drag
 * vertically from its active lens. Other options still allow page scrolling.
 */
export function listenForSelection(track: HTMLElement, gesture: Gesture) {
  let cancel: (() => void) | undefined;
  let ignoreClick = false;

  function down(event: PointerEvent) {
    if (cancel || event.button !== 0 || !event.isPrimary) return;
    ignoreClick = false;
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const el = event.target instanceof Element ? event.target.closest('[data-liquid-item]') : null;
    if (!el) return;
    const { choices, left, top } = measure(track);
    const start = choices.find(item => item.el === el);
    if (!start || !enabled(start.el) || !track.hasAttribute('data-liquid-ready')) return;
    // On an overflowing row the inactive items still allow native horizontal scrolling.
    if (track.hasAttribute('data-liquid-scroll') && !selected(start.el)) return;
    const wrapped = track.hasAttribute('data-liquid-wrapped');
    const vertical = wrapped && selected(start.el);
    let current: Choice = start;
    const { clientX, clientY, pointerId } = event;
    const controller = new AbortController();
    const { signal } = controller;
    let dragging = false;
    gesture.press(start);

    function finish(item?: Choice) {
      controller.abort();
      cancel = undefined;
      if (track.hasPointerCapture?.(pointerId)) track.releasePointerCapture(pointerId);
      gesture.release(item);
      if (dragging && item && item.el.isConnected && enabled(item.el) && !selected(item.el)) {
        item.el.focus({ preventScroll: true });
        item.el.click();
      }
    }

    cancel = () => {
      ignoreClick = true;
      finish();
    };
    function move(e: PointerEvent) {
      if (e.pointerId !== pointerId) return;
      const dx = e.clientX - clientX;
      const dy = e.clientY - clientY;
      if (!dragging) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
        if (!vertical && Math.abs(dy) > Math.abs(dx)) return cancel?.();
        dragging = ignoreClick = true;
        track.setPointerCapture?.(pointerId);
      }
      const x = e.clientX - left;
      current = nearest(choices, x, e.clientY - top, wrapped ? current : undefined);
      gesture.drag(x, dy + start.y - current.y, current);
    }
    function up(e: PointerEvent) {
      if (e.pointerId !== pointerId) return;
      const x = e.clientX - left;
      const item = nearest(choices, x, e.clientY - top, wrapped ? current : undefined);
      // Leave the central quick action and disabled options out of the hit map.
      const inside = Math.abs(x - item.x) <= item.width / 2 + edgeSlop
        && Math.abs(e.clientY - top - item.y) <= item.height / 2 + 10;
      if (!inside || !enabled(item.el) || (!dragging && item.el !== el)) return cancel?.();
      finish(item);
    }

    window.addEventListener('pointermove', move, { signal });
    window.addEventListener('pointerup', up, { signal });
    window.addEventListener('pointercancel', e => { if (e.pointerId === pointerId) cancel?.(); }, { signal });
    window.addEventListener('pointerdown', e => { if (e.pointerId !== pointerId) cancel?.(); }, { capture: true, signal });
    track.addEventListener('lostpointercapture', e => {
      if (e.target === track && e.pointerId === pointerId) cancel?.();
    }, { signal });
    // After a rotation the old pointer coordinates no longer identify an item.
    window.addEventListener('resize', cancel, { signal });
    window.addEventListener('blur', cancel, { signal });
    window.addEventListener('keydown', e => { if (e.key === 'Escape') cancel?.(); }, { signal });
    track.addEventListener('dragstart', e => e.preventDefault(), { signal });
  }

  function suppressFollowup(e: MouseEvent) {
    // Keyboard, assistive technology and the programmatic commit use detail=0.
    if (!ignoreClick || !e.detail) return;
    ignoreClick = false;
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  track.addEventListener('pointerdown', down);
  track.addEventListener('click', suppressFollowup, true);
  return () => {
    cancel?.();
    track.removeEventListener('pointerdown', down);
    track.removeEventListener('click', suppressFollowup, true);
  };
}
