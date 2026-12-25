import { lazy, Suspense } from 'react';
import { useGlass } from '../liquid-glass/useGlass';

const fallback = () => ({ default: () => null });
const GlassLayer = lazy(() => import('../../vendor/liquid-glass/glass-layer').catch(fallback));
const SlidingGlass = lazy(() => import('../liquid-glass/SlidingGlass').catch(fallback));

const navigation = {
  studio: {
    rimOnly: true, refThickness: 12, refDistance: 0.011, refDispersion: 1.4,
    darkEdgeWidth: 0.65, darkEdgeFactor: 14, glareFactor: 12,
  },
  saturation: 1.08, clearBlur: 0.35, clearBlurEdge: 1,
  rim: 0.25, rimWidth: 0.5, reflection: 0.22, inner: 0.14, fresnel: 0.22,
  caustic: 0.16, mirror: 0, shadow: 0,
  dark: { tintColor: '#0c1c1a', tint: 0.72 },
};

const clear = {
  studio: {
    rimOnly: true, refThickness: 7, refDistance: 0.006, refDispersion: 1.35,
    darkEdgeFactor: 10, darkEdgeWidth: 0.5, glareFactor: 17,
  },
  rim: 0.36, rimWidth: 0.62, inner: 0.22, fresnel: 0.36, caustic: 0.26,
  borderColor: '#0e241e',
  borderAlpha: 0.08,
  borderWidth: 0.5,
  refraction: 0.9,
  dispersion: 0.09,
  mirror: 0,
  reflection: 0.38,
  dark: {
    tint: 0.64,
    tintColor: '#1b312e',
    borderColor: '#e8f5ef',
    borderAlpha: 0.11,
  },
};

export function SelectionLens({ value }) {
  return <Suspense fallback={null}><SlidingGlass value={value} /></Suspense>;
}

export default function DockGlass({ value, scrollBackdrop }) {
  const enabled = useGlass();
  return <>
    {enabled && (
      <Suspense fallback={null}>
        <GlassLayer material="clear" tint={0.65} optics={navigation} swell={false} pull={false}
          except="input,textarea,[contenteditable]" scrollBackdrop={scrollBackdrop} slack={{ y: 128 }} />
      </Suspense>
    )}
    <SelectionLens value={value} />
  </>;
}

export function ToolGlass() {
  const enabled = useGlass();
  return enabled ? (
    <Suspense fallback={null}>
      <GlassLayer material="clear" tint={0.68} optics={clear} except="input,textarea,[contenteditable]" />
    </Suspense>
  ) : null;
}

export function ActionButton({ children, disabled, clear = false, ...props }) {
  const draw = useGlass() && !disabled;
  return (
    <button {...props} disabled={disabled} data-glass-host="" data-glass-isolate="">
      {draw && (clear ? <ToolGlass /> : <Suspense fallback={null}><GlassLayer material="tinted" /></Suspense>)}
      {children}
    </button>
  );
}
