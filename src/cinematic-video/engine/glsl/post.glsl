// Post chain fragments. Each block between the markers is one full-screen pass body.
// Requires hash.glsl and color.glsl. The JS side splits this file on the marker lines.

//@pass down
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uThreshold;
uniform float uFirst;
const float BLOOM_CEILING = 24.0;
void main() {
  vec3 c = texture(tSrc, vUv).rgb * 4.0;
  c += texture(tSrc, vUv + vec2(-uTexel.x, -uTexel.y)).rgb;
  c += texture(tSrc, vUv + vec2(uTexel.x, -uTexel.y)).rgb;
  c += texture(tSrc, vUv + vec2(-uTexel.x, uTexel.y)).rgb;
  c += texture(tSrc, vUv + vec2(uTexel.x, uTexel.y)).rgb;
  c /= 8.0;
  if (uFirst > 0.5) {
    float peak = max(c.r, max(c.g, c.b));
    c *= clamp((peak - uThreshold) / max(peak, 1e-4), 0.0, 1.0);
    c = min(c, vec3(BLOOM_CEILING));
  }
  o = vec4(c, 1.0);
}

//@pass up
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uSpread;
void main() {
  vec2 d = uTexel * uSpread;
  vec3 c = texture(tSrc, vUv).rgb * 4.0;
  c += (texture(tSrc, vUv + vec2(d.x, 0.0)).rgb + texture(tSrc, vUv - vec2(d.x, 0.0)).rgb) * 2.0;
  c += (texture(tSrc, vUv + vec2(0.0, d.y)).rgb + texture(tSrc, vUv - vec2(0.0, d.y)).rgb) * 2.0;
  c += texture(tSrc, vUv + d).rgb + texture(tSrc, vUv - d).rgb;
  c += texture(tSrc, vUv + vec2(d.x, -d.y)).rgb + texture(tSrc, vUv + vec2(-d.x, d.y)).rgb;
  o = vec4(c / 16.0, 1.0);
}

//@pass grade
uniform sampler2D tSrc;
uniform sampler2D tBloom;
uniform float uExposure;
uniform float uBloom;
uniform float uTone;
uniform float uContrast;
uniform float uSaturation;
uniform float uVignette;
uniform float uGrain;
uniform float uGrainSeed;
uniform float uFade;
uniform vec3 uLift;
uniform vec3 uGain;
uniform vec3 uFadeColor;
const float TONE_ACES = 1.0;
const float TONE_SOFT = 2.0;
vec3 toneAces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
// Gentle filmic curve that lets bright colours drift toward white instead of clipping per channel.
vec3 toneSoft(vec3 c) {
  float l = luma(c);
  float tl = l / (1.0 + l);
  vec3 byLuma = c * (tl / max(l, 1e-4));
  return clamp(mix(byLuma, c / (1.0 + c), tl), 0.0, 1.0);
}
void main() {
  vec3 c = texture(tSrc, vUv).rgb + texture(tBloom, vUv).rgb * uBloom;
  c *= uExposure;
  if (uTone == TONE_ACES) c = toneAces(c);
  else if (uTone == TONE_SOFT) c = toneSoft(c);
  c = toSrgb(clamp(c, 0.0, 1.0));
  c = (c - 0.5) * uContrast + 0.5;
  c = mix(vec3(luma(c)), c, uSaturation);
  c = c * uGain + uLift * (1.0 - c);
  vec2 q = vUv - 0.5;
  q.x *= uRes.x / uRes.y;
  c *= 1.0 - uVignette * smoothstep(0.25, 1.05, length(q));
  float n = hash12(gl_FragCoord.xy + fract(uGrainSeed) * 311.7) - 0.5;
  c += n * uGrain * (1.0 - 0.6 * luma(c));
  c = mix(c, uFadeColor, uFade);
  o = vec4(clamp(c, 0.0, 1.0), 1.0);
}

//@pass present
uniform sampler2D tSrc;
uniform float uBlack;
const float DITHER = 1.0 / 255.0;
void main() {
  vec3 c = texture(tSrc, vUv).rgb * (1.0 - uBlack);
  float n = hash12(gl_FragCoord.xy) + hash12(gl_FragCoord.xy + 71.3) - 1.0;
  o = vec4(c + n * DITHER, 1.0);
}

//@pass copy
uniform sampler2D tSrc;
void main() {
  o = texture(tSrc, vUv);
}
