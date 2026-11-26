// GLSL chunks, imported as text by the bundler ({ '.glsl': 'text' }).
import HASH from './hash.glsl';
import NOISE from './noise.glsl';
import COLOR from './color.glsl';
import SDF from './sdf.glsl';
import POST from './post.glsl';

const PASS_MARKER = /^\/\/@pass\s+(\w+)\s*$/m;

// Split a multi-pass .glsl file into { name: body } on its `//@pass name` marker lines.
export function splitPasses(source) {
  const parts = source.split(PASS_MARKER);
  const passes = {};
  for (let i = 1; i < parts.length; i += 2) passes[parts[i]] = parts[i + 1];
  return passes;
}

export { HASH, NOISE, COLOR, SDF, POST };
