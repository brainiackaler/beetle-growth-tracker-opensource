import { useLayoutEffect, useRef } from 'react';
import { install } from './selection';
import { useGlass } from './useGlass';

/** One persistent selection across all buttons, including route changes. */
export default function SlidingGlass({ value, hidden }: Readonly<{ value: string; hidden?: boolean }>) {
  const enabled = useGlass();
  const lens = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const controller = useRef<ReturnType<typeof install> | null>(null);
  useLayoutEffect(() => {
    const rail = lens.current?.parentElement;
    const shell = rail?.parentElement;
    if (!rail || !shell || rail.dataset.liquidTrack !== 'dock' || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const style = getComputedStyle(rail);
      const space = rail.offsetHeight + parseFloat(style.marginTop) + parseFloat(style.marginBottom);
      shell.style.setProperty('--lg-dock-space', space + 'px');
    };
    const observer = new ResizeObserver(measure);
    observer.observe(rail);
    measure();
    return () => {
      observer.disconnect();
      shell.style.removeProperty('--lg-dock-space');
    };
  }, []);
  useLayoutEffect(() => {
    const el = lens.current;
    if (!el?.parentElement || hidden) return;
    const instance = install(el.parentElement, el, enabled ? canvas.current : null);
    controller.current = instance;
    return () => {
      instance.destroy();
      controller.current = null;
    };
  }, [hidden, enabled]);
  useLayoutEffect(() => controller.current?.sync(), [value, hidden, enabled]);
  return <>
    {enabled && <canvas ref={canvas} aria-hidden="true" data-glass-skip="" className="lg-refraction" />}
    <span ref={lens} aria-hidden="true" data-glass-skip="" className="lg-selection" />
  </>;
}
