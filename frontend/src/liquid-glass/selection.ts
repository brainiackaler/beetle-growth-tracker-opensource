import { clamp, stepSpring } from '../../vendor/liquid-glass/engine';
import { listenForSelection, measure, nearest, selected, type Choice } from './selectionGesture';
import { createLensRenderer } from './selectionOptics';

const slide = { omega: 16.5, zeta: 0.74 };
const follow = { omega: 79, zeta: 0.93 };
const swell = { omega: 23, zeta: 0.64 };
const spring = (x: number) => ({ x, v: 0 });

export function install(track: HTMLElement, lens: HTMLElement, canvas: HTMLCanvasElement | null) {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const x = spring(0), y = spring(0), w = spring(0), h = spring(0), lift = spring(0);
  let items: Choice[] = [];
  let active: Choice | undefined;
  let target: Choice | undefined;
  let over: HTMLElement | undefined;
  let down = false;
  let dragging = false;
  let travelling = false;
  let pending = 0;
  let railWidth = 0;

  function highlight(el?: HTMLElement) {
    if (el === over) return;
    over?.removeAttribute('data-liquid-over');
    over?.style.removeProperty('--liquid-zoom');
    over = el;
    over?.setAttribute('data-liquid-over', '');
  }

  // The rail and hit targets stay still. Only the glass and its contents move.
  function paint() {
    const raised = clamp(lift.x, 0, 1.12);
    const velocity = Math.tanh(x.v / (w.x * 15));
    const stretch = Math.abs(velocity);
    const center = x.x - velocity * w.x * 0.08;
    // Compress against the ends instead of clipping the edge or widening the page.
    const space = Math.min(center, railWidth - center) + 10;
    const width = Math.min(w.x * (1 + 0.13 * raised + 0.32 * stretch), Math.max(w.x, space * 2));
    const height = h.x * (1 + 0.26 * raised - 0.1 * stretch);
    const cy = y.x - 2.5 * raised;
    lens.style.transform = `translate3d(${center - width / 2}px,${cy - height / 2}px,0)`;
    lens.style.width = width + 'px';
    lens.style.height = height + 'px';
    lens.style.setProperty('--lift', String(raised));
    lens.style.setProperty('--light', (35 + 30 * velocity) + '%');
    // During a wrapped drag the gesture already tracks the last cell hit.
    // The lens can still sit on the old cell if a second gesture starts early.
    const wrapped = track.hasAttribute('data-liquid-wrapped');
    const hit = wrapped && dragging ? items.find(item => item.el === target?.el) : undefined;
    const option = hit ?? (wrapped
      ? nearest(items, x.x, y.x, items.find(item => item.el === over) ?? active)
      : nearest(items, center, cy));
    const near = Math.abs(option.x - center) < option.width * 0.58
      && Math.abs(option.y - cy) < option.height * 0.58;
    highlight(hit || near ? option.el : undefined);
    // Magnify the live glyphs, even if the first SVG texture is still decoding.
    if (over) {
      const distance = Math.abs(option.x - center) / option.width;
      const zoom = 1 + raised * 0.16 * clamp(1 - distance * 1.8);
      over.style.setProperty('--liquid-zoom', String(zoom));
    }
    renderer.paint({ x: center, y: cy, width, height, raised, velocity });
  }

  function step(dt: number) {
    if (!target) return false;
    const travel = dragging ? follow : slide;
    const moving = [
      stepSpring(x, target.x, travel, dt),
      stepSpring(y, target.y, travel, dt),
      stepSpring(w, target.width, swell, dt),
      stepSpring(h, target.height, swell, dt),
    ].some(Boolean);
    // A long jump may overshoot a narrow button. Close on arrival and
    // keep the lens down through the rebound, without a second flash.
    if (Math.abs(target.x - x.x) <= target.width * 0.12 && Math.abs(target.y - y.x) <= target.height * 0.12) travelling = false;
    const open = !reduced?.matches && (down || travelling);
    const lifting = stepSpring(lift, open ? 1 : 0, swell, dt);
    paint();
    return moving || lifting;
  }

  const renderer = createLensRenderer(track, canvas, step);
  function aim(item?: Choice, immediate = false) {
    const first = !target;
    if (item && (target?.x !== item.x || target.y !== item.y)) {
      travelling = Math.abs(item.x - x.x) > item.width * 0.12 || Math.abs(item.y - y.x) > item.height * 0.12;
    }
    target = item;
    if (!item) {
      track.removeAttribute('data-liquid-ready');
      highlight();
      renderer.clear();
      return;
    }
    track.setAttribute('data-liquid-ready', '');
    if (first || immediate || reduced?.matches) {
      travelling = false;
      Object.assign(x, spring(item.x));
      Object.assign(y, spring(item.y));
      Object.assign(w, spring(item.width));
      Object.assign(h, spring(item.height));
      Object.assign(lift, spring(0));
      paint();
    } else {
      renderer.wake();
    }
  }

  function sync(resized = false) {
    if (down && resized) return;
    const { choices } = measure(track);
    items = choices;
    const first = items[0];
    track.toggleAttribute('data-liquid-wrapped', items.some(item => Math.abs(item.y - first.y) >= first.height / 2));
    const last = active;
    active = items.find(item => selected(item.el));
    const right = Math.max(0, ...items.map(item => item.x + item.width / 2));
    railWidth = Math.max(track.clientWidth, right);
    const scroll = right > track.clientWidth + 1;
    track.toggleAttribute('data-liquid-scroll', scroll);
    if (active?.el !== last?.el) window.clearTimeout(pending);
    // Ignore duplicate route notifications and the first ResizeObserver delivery.
    // They can arrive in the middle of a tap or a keyboard transition.
    if (active && last?.el === active.el && active.x === last.x && active.y === last.y
        && active.width === last.width && active.height === last.height && target) return;
    aim(active, resized && !!last && active?.el === last.el);
  }

  const detach = listenForSelection(track, {
    press(item) {
      window.clearTimeout(pending);
      down = true;
      renderer.sample();
      if (!reduced?.matches) lift.v = 7;
      aim(item);
    },
    drag(px, dy, item) {
      dragging = true;
      track.setAttribute('data-liquid-drag', '');
      const row = items.filter(choice => Math.abs(choice.y - item.y) < item.height / 2);
      const edge = clamp(px, row[0].x, row[row.length - 1].x);
      const rubber = edge + 7 * Math.tanh((px - edge) / 38);
      const yPos = item.y + dy;
      const rowY = clamp(yPos, items[0].y, items[items.length - 1].y);
      const top = rowY + 6 * Math.tanh((yPos - rowY) / 32);
      aim(reduced?.matches ? item : { ...item, x: rubber, y: top });
    },
    release(item) {
      // Keep the velocity of a tap continuous. A fast drag can end at
      // much higher speed, so limit just its residual momentum.
      if (dragging) {
        x.v = clamp(x.v, -420, 420);
        y.v = clamp(y.v, -240, 240);
      }
      down = dragging = false;
      track.removeAttribute('data-liquid-drag');
      aim(item ?? active);
      // Controlled values (including lazy routes) can arrive after pointerup.
      // A prevented click must not leave the indicator on an unselected item.
      if (item && item.el !== active?.el) pending = window.setTimeout(() => aim(active), 420);
    },
  });

  const resize = () => sync(true);
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
  if (!observer) window.addEventListener('resize', resize);
  observer?.observe(track);
  track.querySelectorAll('[data-liquid-item]').forEach(el => observer?.observe(el));
  reduced?.addEventListener?.('change', resize);
  return {
    sync,
    destroy() {
      detach();
      window.clearTimeout(pending);
      if (!observer) window.removeEventListener('resize', resize);
      observer?.disconnect();
      reduced?.removeEventListener?.('change', resize);
      renderer.destroy();
      highlight();
      track.removeAttribute('data-liquid-ready');
      track.removeAttribute('data-liquid-scroll');
      track.removeAttribute('data-liquid-wrapped');
    },
  };
}
