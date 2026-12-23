// Opt-in clear-glass adaptation of Liquid Glass Studio's fragment-main.glsl.
// Source: iyinchao/liquid-glass-studio@7635cc9 (MIT, see liquid-glass-studio-LICENSE.txt).
// Use the existing DOM texture, shape, frost cache, highlights and hit targets.
// Distance & thickness are capped for controls smaller than Studio's artboard.
export type StudioOptics = {
  rimOnly?: boolean        // leave the flat centre to the browser's live backdrop
  refThickness?: number     // CSS px
  refDistance?: number      // 0–0.2, Studio scale
  refFactor?: number        // refractive index, 1–4
  refDispersion?: number    // 0–50
  darkEdgeWidth?: number    // CSS px
  darkEdgeFactor?: number   // 0–100
  glareAngle?: number       // degrees
  glareFactor?: number      // 0–100
}

// Analytic round-rect arc length replaces Studio's 128-point contour scan.
// Geometry in design units, y down. Lights use y up, like Studio.
export const STUDIO_GLSL = `
uniform float uStudioRimOnly;
uniform vec4 uStudioLens; // thickness, distance, index, relative RGB split
uniform vec4 uStudioRim;  // width, opacity, angle, glare intensity

float studioPull(float dist) {
  float x = clamp(1.0 + dist / uStudioLens.x, 0.0, 1.0);
  float s = x * x;
  // tan(thetaI - thetaT) using Snell's law. No asin or grazing divide by zero.
  float t = s / uStudioLens.z;
  float ci = sqrt(max(0.0, 1.0 - s*s));
  float ct = sqrt(max(0.0, 1.0 - t*t));
  return uStudioLens.y * max(s*ct - t*ci, 0.0) / max(ci*ct + s*t, 0.0001);
}

vec2 studioArc(vec2 p, vec2 n) {
  vec2 side = max(uHalf - uRadius, vec2(0.0));
  vec2 q = abs(p) - side;
  float arc = 1.570796327 * uRadius;
  float len = side.y + arc + side.x;
  float along;
  if (q.y <= 0.0 && q.x >= q.y) along = abs(p.y);
  else if (q.x <= 0.0) along = len - abs(p.x);
  else along = side.y + uRadius * atan(max(q.y, 0.0), max(q.x, 0.0001));
  float phase = 3.141592654 * clamp(along / max(len, 0.001), 0.0, 1.0);
  vec2 arcPhase = vec2(cos(phase), sign(-p.x*p.y) * sin(phase));
  vec2 normalPhase = vec2(n.x*n.x - n.y*n.y, 2.0*n.x*n.y);
  // Merged or asymmetric shapes have no single round-rect perimeter.
  bool simple = uNearCount < 0.5 && uDropCount < 0.5 && uDrop.y <= 0.0 &&
                uBlobShape.y <= 0.0 && all(lessThan(abs(uCorners - uRadius), vec4(0.01)));
  return simple ? mix(arcPhase, normalPhase, 0.25) : normalPhase;
}

vec3 studioLight(vec3 color, vec2 local, vec2 dir, float dist) {
  float d = max(-dist, 0.0);
  float aa = 0.5 * uDevicePx;
  float w = uStudioRim.x;
  if (d > max(w + aa, 6.5*uCssPx)) return color;
  vec2 n = vec2(dir.x, -dir.y);
  vec2 axis = vec2(cos(2.0*uStudioRim.z), -sin(2.0*uStudioRim.z));
  // Studio's two opposite peaks. Use the existing renderer's sRGB light
  // instead of a full LCH round trip, retaining the page's original hue.
  vec2 phase = vec2(n.x*n.x - n.y*n.y, 2.0*n.x*n.y);
  float peak = clamp(0.5 - 0.5 * dot(phase, axis), 0.0, 1.0);
  float falloff = pow(clamp(1.2 - d / (5.4*uCssPx), 0.0, 1.0), 5.0);
  // Clear glass follows the existing tinted surface in both themes.
  float day = smoothstep(0.15, 0.8, dot(uColor, vec3(0.2126, 0.7152, 0.0722)));
  float glare = pow(peak, 1.1) * uStudioRim.w * mix(0.54, 1.0, day);
  color = mix(color, vec3(1.0), falloff * (0.08 + 0.92*glare));
  if (w > 0.0 && d < w + aa && uStudioRim.y > 0.0) {
    vec2 arc = studioArc(local - vec2(uBodyX, 0.0), n);
    float progress = acos(clamp(dot(arc, axis), -1.0, 1.0)) / 3.141592654;
    float shade = 1.0 - smoothstep(0.2475, 0.75, progress);
    float band = 1.0 - smoothstep(max(w - aa, 0.0), w + aa, d);
    color *= 1.0 - uStudioRim.y * shade * band * mix(0.54, 1.0, day);
  }
  return color;
}
`
