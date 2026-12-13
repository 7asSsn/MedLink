import { BOUND_FRAGMENT, SIM_FRAGMENT } from './ferrofluid';

// Run the shared magnetic field in illustration UV space. Keep the face nearly still.
export const ANATOMY_SIM_FRAGMENT = SIM_FRAGMENT
  .replace('out vec4 outState;', `uniform sampler2D uSilhouetteMask;
uniform vec2 uSurfaceSize;
uniform float uTurn;
out vec4 outState;`)
  .replace('  float height = prev.x;', `  vec2 uv = (texel + .5) / uSurfaceSize;
  float silhouette = texture(uSilhouetteMask, vec2((uv.x + floor(uTurn)) / 8., uv.y)).r;
  float bodyMotion = mix(.08, 1., 1. - smoothstep(.62, .81, uv.y));
  if (silhouette < .015) { outState = vec4(0.); return; }
  target *= smoothstep(.08, .7, silhouette) * bodyMotion;
  mound *= bodyMotion;
  float height = prev.x;`);

// The flat shader's ray marcher assumes an infinite plane. In this orthographic
// projection the visible surface is a single layer, so field and bound samples
// perturb its relief directly instead of marching through empty space.
export const ANATOMY_BOUND_FRAGMENT = BOUND_FRAGMENT;
export const ANATOMY_RENDER_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uField;
uniform sampler2D uBound;
uniform sampler2D uAnatomyTexture;
uniform sampler2D uSilhouetteMask;
uniform sampler2D uDepthMap;
uniform sampler2D uNormalMap;
uniform sampler2D uContours;
uniform vec2 uResolution;
uniform vec3 uCursor;
uniform float uTime;
uniform float uTurn;
uniform float uDisplacementStrength;
uniform float uMagneticStrength;
out vec4 outColor;

float height(vec2 uv) { return texture(uField, uv).x; }

vec2 atlas(vec2 uv, float frame) {
  return vec2((clamp(uv.x, .002, .998) + mod(frame, 8.)) / 8., clamp(uv.y, .002, .998));
}

// Silhouette limits and the projected centre line are measured per scanline.
vec3 contour(float frame, float y) {
  vec3 row = texture(uContours, vec2((mod(frame, 8.) + .5) / 8., y)).rgb;
  return vec3(row.r, mix(row.r, row.g, row.b), row.g);
}

float correspondingX(float x, vec3 current, vec3 pose) {
  vec2 src = x < current.y ? current.xy : current.yz;
  vec2 dst = x < current.y ? pose.xy : pose.yz;
  return mix(dst.x, dst.y, (x - src.x) / max(src.y - src.x, .004));
}

vec4 surface(vec2 uv, float frame) {
  if (any(lessThan(uv, vec2(0.))) || any(greaterThan(uv, vec2(1.)))) return vec4(0.);
  float alpha = texture(uSilhouetteMask, atlas(uv, frame)).r;
  if (alpha < .003) return vec4(0.);

  vec3 base = texture(uAnatomyTexture, atlas(uv, frame)).rgb;
  vec3 normal = normalize(texture(uNormalMap, atlas(uv, frame)).rgb * 2. - 1.);
  float relief = texture(uDepthMap, atlas(uv, frame)).r;
  float body = 1. - smoothstep(.64, .83, uv.y);
  float safe = smoothstep(.85, .995, alpha) * mix(.035, 1., body);
  vec2 cell = vec2(1.) / vec2(textureSize(uField, 0));
  float peak = height(uv);
  float envelope = texture(uBound, uv).y;
  vec2 slope = vec2(height(uv + vec2(cell.x, 0.)) - height(uv - vec2(cell.x, 0.)),
                    height(uv + vec2(0., cell.y)) - height(uv - vec2(0., cell.y)));
  vec2 delta = (gl_FragCoord.xy / uResolution - uCursor.xy) * vec2(.75, 1.);
  float field = exp(-dot(delta, delta) * 38.) * uCursor.z;
  float swell = sin(uv.x * 24. + relief * 6. + uTime * .66) * sin(uv.y * 18. - uTime * .51);
  vec2 shift = (normal.xy * (peak + .035 * swell) + slope * .5) * uDisplacementStrength * safe;
  vec2 warped = clamp(uv + shift, vec2(0.), vec2(1.));
  base = mix(base, texture(uAnatomyTexture, atlas(warped, frame)).rgb, smoothstep(.7, .99, texture(uSilhouetteMask, atlas(warped, frame)).r) * safe);
  normal = normalize(normal + vec3(-slope * 2.1 * safe, peak * .08));
  vec3 key = normalize(vec3(-.45, .65, .82));
  vec3 magnet = normalize(vec3(-delta * 1.5, .9));
  float grazing = pow(1. - max(0., normal.z), 2.);
  float shine = pow(max(dot(normal, normalize(key + vec3(0., 0., 1.))), 0.), 15.);
  float spark = pow(max(dot(normal, magnet), 0.), 21.) * field;
  float fine = smoothstep(.02, .32, peak) * clamp(envelope, 0., 1.) * (0.55 + grazing);
  float metallic = (.22 * shine + .18 * grazing + .28 * spark + .55 * fine)
    * safe * uMagneticStrength;
  vec3 lit = mix(base, vec3(.38, .83, 1.), clamp(metallic, 0., .52));
  lit += vec3(.05, .22, .29) * field * peak * safe;
  return vec4(min(lit, vec3(1.)) * alpha, alpha);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float frame = floor(uTurn);
  float phase = fract(uTurn);
  vec3 a = contour(frame, uv.y);
  vec3 b = contour(frame + 1., uv.y);
  vec3 current = mix(a, b, phase);
  vec2 from = vec2(correspondingX(uv.x, current, a), uv.y);
  vec2 to = vec2(correspondingX(uv.x, current, b), uv.y);
  float blend = smoothstep(.26, .74, phase);
  outColor = mix(surface(from, frame), surface(to, frame + 1.), blend);
  outColor *= smoothstep(.016, .105, uv.y);
}
`;
