# Glass navigation

The optional navigation layer uses the shared WebGL2 engine, DOM sampler and React layer from [bilalgursen/liquid-glass](https://github.com/bilalgursen/liquid-glass/tree/eb79ea775ff7f099145a2731c4468dc756337fbf/src/components/liquid-glass). The local studio.ts and small integration points in engine.ts and glass-layer.tsx adapt [Liquid Glass Studio](https://github.com/iyinchao/liquid-glass-studio/blob/7635cc9ea0eb6507d68e6e7e2129d124a91d40f8/src/shaders/fragment-main.glsl). Both MIT notices ship in public/. No runtime network dependency.

`paint-options.ts` adapts label painting from the upstream `glass-lens.tsx`. The springs, native pointer handling and moving lens live in `src/liquid-glass`. Keep the centre transparent, sample only the current overlay and isolate floating actions when updating the renderer.
