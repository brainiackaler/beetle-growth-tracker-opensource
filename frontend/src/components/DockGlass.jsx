import { lazy, Suspense, useSyncExternalStore } from 'react';

const GlassLayer = lazy(() => import('../../vendor/liquid-glass/glass-layer')
  .catch(() => ({ default: () => null })));
const fallback = typeof window === 'undefined' ? null : window.matchMedia?.(
  '(prefers-reduced-motion: reduce), (prefers-reduced-transparency: reduce), (forced-colors: active)',
);
function subscribe(notify) {
  fallback?.addEventListener?.('change', notify);
  return () => fallback?.removeEventListener?.('change', notify);
}
function canRender() {
  return !!fallback && !fallback.matches && typeof WebGL2RenderingContext !== 'undefined'
    && typeof ResizeObserver !== 'undefined' && typeof IntersectionObserver !== 'undefined';
}
const navigation = {
  studio: { refThickness: 14, refDistance: 0.014, darkEdgeFactor: 40 },
  frostEdge: 0.65, saturation: 1.12, rim: 0.55, inner: 0.55, mirror: 0.6,
  borderColor: '#164034', borderAlpha: 0.06,
  dark: { tint: 0.74, tintColor: '#10221d', borderColor: '#fff', borderAlpha: 0.18 },
};

export default function DockGlass() {
  const enabled = useSyncExternalStore(subscribe, canRender, () => false);
  return enabled ? (
    <Suspense fallback={null}>
      <GlassLayer material="clear" tint={0.65} blur={7} optics={navigation} swell={false} pull={false}
        except="input,textarea,[contenteditable]" />
    </Suspense>
  ) : null;
}
