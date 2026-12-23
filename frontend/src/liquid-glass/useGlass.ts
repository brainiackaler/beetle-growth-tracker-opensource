import { useSyncExternalStore } from 'react';

// 只暂停装饰层，保留原生控件、键盘焦点和当前选项。
const fallback = typeof window === 'undefined' ? null : window.matchMedia?.(
  '(prefers-reduced-motion: reduce), (prefers-reduced-transparency: reduce), (forced-colors: active)',
);

function subscribe(update: () => void) {
  fallback?.addEventListener?.('change', update);
  return () => fallback?.removeEventListener?.('change', update);
}

function canDraw() {
  return !!fallback && !fallback.matches && typeof WebGL2RenderingContext !== 'undefined'
    && typeof ResizeObserver !== 'undefined' && typeof IntersectionObserver !== 'undefined';
}

export function useGlass() {
  return useSyncExternalStore(subscribe, canDraw, () => false);
}
