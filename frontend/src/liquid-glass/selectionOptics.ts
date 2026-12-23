import { clamp, getGlassEngine, type GlassView, type Rgb } from '../../vendor/liquid-glass/engine';
import { paintOptions } from '../../vendor/liquid-glass/paint-options';

// Pre-sample the labels for the curved edge only. The live DOM stays visible through the centre.
const glyphScale = 1.12;

interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
  raised: number;
  velocity: number;
}

/**
 * Drive both the HTML indicator and the optical pass from the same spring.
 * The indicator does not depend on a GPU. A lost context hands the very same
 * motion (including an in-progress drag) back to requestAnimationFrame.
 */
export function createLensRenderer(
  track: HTMLElement,
  canvas: HTMLCanvasElement | null,
  step: (dt: number) => boolean,
) {
  const surface = '--lg-surface';
  const ctx = canvas?.getContext('2d');
  const engine = ctx && getGlassEngine();
  let view: GlassView | undefined;
  let running = false;
  let raf = 0;
  let last = 0;
  let box: Frame | null = null;
  let stale = true;
  let destroyed = false;
  let rect: DOMRect;
  let padX = 0;
  let offsetX = 0;
  let offsetY = 0;
  let color: Rgb = [1, 1, 1];

  // The shared engine caps its lighting time step at 33 ms. Position uses
  // an analytic spring, so it can safely catch up after a slow page render.
  // Still leave intermediate frames after a long stall or tab suspension.
  function advance(now: number, dt?: number) {
    const gap = last ? Math.max(0, (now - last) / 1000) : 1 / 60;
    const moving = step(dt !== undefined && gap <= 0.04 ? dt : Math.min(gap, 1 / 15));
    last = moving ? now : 0;
    return moving;
  }

  const tick = (now: number) => {
    raf = 0;
    if (advance(now)) raf = requestAnimationFrame(tick);
  };
  function wake() {
    if (destroyed) return;
    if (view && engine) {
      running = true;
      engine.wake();
    } else if (!raf) raf = requestAnimationFrame(tick);
  }

  function sample() {
    stale = true;
    if (view?.visible) {
      view.dirty = true;
      engine?.wake();
    }
  }

  if (canvas && engine && ctx) {
    view = {
      canvas, ctx, dirty: false, visible: false,
      step(dt) {
        if (!running) return false;
        running = advance(performance.now(), dt);
        return running;
      },
      lost() {
        view = undefined;
        canvas.style.opacity = '0';
        if (running) wake();
      },
      lens(refresh) {
        if (!box) return null;
        const { width, height, x, y, raised, velocity } = box;
        const padY = 20;
        if (refresh || stale) {
          rect = track.getBoundingClientRect();
          // Stay inside the narrowest page gutter, even after the animation.
          padX = track.hasAttribute('data-liquid-scroll') ? 0 : 12;
          offsetX = track.clientLeft - track.scrollLeft;
          offsetY = track.clientTop - track.scrollTop;
          const [r, g, b] = engine.resolveColor(getComputedStyle(track).getPropertyValue(surface).trim());
          color = [r, g, b];
          stale = true;
        }
        return {
          left: -padX - offsetX, top: -padY - offsetY,
          width: rect.width + 2 * padX, height: rect.height + 2 * padY,
          cx: x + padX + offsetX, cy: y + padY + offsetY,
          hx: width / 2, hy: height / 2, radius: 999, bodyX: 0,
          unit: height / 120, bevel: 50, strength: 0.85,
          shadow: 0, shadowSoftness: 0, shadowOffset: 0,
          surface: color, color, edgeClear: 0,
          screenX: x + rect.left + offsetX, screenY: y + rect.top + offsetY,
          cursorLight: true, pointerLight: false,
          tune: { saturation: 1.06, rim: 0.58, rimWidth: 0.75, inner: 0.26, fresnel: 0.42 },
          refraction: {
            studio: {
              rimOnly: true, refThickness: 8.5, refDistance: 0.0058 * raised, refDispersion: 2.5,
              darkEdgeFactor: 24, glareAngle: -34 + velocity * 48, glareFactor: 62,
            },
            refract: 10, magnify: (1 + 0.18 * raised) / glyphScale - 1, dispersion: 0.11,
            blurCenter: 0, blurEdge: 0.8, frost: 0,
            // Reuse the texture across frames. Only its UV coordinates change
            // as the lens crosses the labels. SVG decoding can invalidate it.
            paint(back, front) {
              if (!stale) return false;
              stale = false;
              const style = getComputedStyle(track);
              const ink = style.getPropertyValue('--lg-ink').trim();
              back.translate(padX, padY);
              front.translate(padX, padY);
              back.fillStyle = style.getPropertyValue(surface);
              back.fillRect(-padX, -padY, rect.width + padX * 2, rect.height + padY * 2);
              const base = track.querySelector<HTMLCanvasElement>(':scope > canvas:not(.lg-refraction)');
              if (base && base.width && track.hasAttribute('data-glass-ready')) {
                back.globalAlpha = 0.38;
                back.drawImage(base, base.offsetLeft + offsetX, base.offsetTop + offsetY,
                  base.offsetWidth, base.offsetHeight);
                back.globalAlpha = 1;
              }
              paintOptions(back, front, track, ink, () => ink, sample, glyphScale);
            },
          },
        };
      },
    };
    engine.add(view);
  }

  function clear() {
    box = null;
    if (view) {
      view.visible = false;
      view.canvas.style.opacity = '0';
    }
  }
  return {
    wake, sample, clear,
    paint(frame: Frame) {
      if (!view) return;
      if (frame.raised < 0.025) return clear();
      if (!box) stale = true;
      box = frame;
      view.visible = true;
      view.canvas.style.opacity = String(clamp((frame.raised - 0.025) * 4.2));
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      clear();
      if (view) engine?.remove(view);
      view = undefined;
    },
  };
}
