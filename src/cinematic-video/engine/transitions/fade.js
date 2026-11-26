// Plain crossfade. Also the fallback used for jumps between distant scenes.

const FADE_SECONDS = 0.7;

const FRAGMENT = `
uniform sampler2D tA;
uniform sampler2D tB;
uniform float uP;
void main() {
  o = mix(texture(tA, vUv), texture(tB, vUv), smoothstep(0.0, 1.0, uP));
}`;

export const fade = {
  dur: FADE_SECONDS,
  create(ctx) {
    const pass = ctx.gfx.pass(FRAGMENT, { tA: null, tB: null, uP: 0 });
    return {
      render({ A, B, p, out }) {
        pass.u.tA.value = A.texture;
        pass.u.tB.value = B.texture;
        pass.u.uP.value = p;
        pass.render(out);
      },
    };
  },
};
