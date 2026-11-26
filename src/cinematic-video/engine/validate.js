// Catch authoring mistakes when the deck loads, with messages that say what to fix.

const ID_PATTERN = /^[a-z][a-z0-9]*$/;

function checkScene(def, index, transitions, seen) {
  const where = `Scene #${index + 1} (${def.id ?? 'no id'})`;
  const problems = [];
  if (!ID_PATTERN.test(def.id ?? '')) problems.push(`${where}: id must be lowercase letters and digits, used in the URL hash.`);
  if (seen.has(def.id)) problems.push(`${where}: duplicate id.`);
  if (!Array.isArray(def.beats) || def.beats.length === 0) problems.push(`${where}: needs at least one beat.`);
  if (typeof def.create !== 'function') problems.push(`${where}: missing create(ctx).`);
  for (const [i, beat] of (def.beats ?? []).entries()) {
    if (!(beat.dur > 0)) problems.push(`${where}: beat ${i + 1} needs dur > 0 (seconds).`);
  }
  if ((def.notes ?? []).length !== (def.beats ?? []).length) {
    problems.push(`${where}: write exactly one speaker note per beat (${(def.beats ?? []).length} beats, ${(def.notes ?? []).length} notes).`);
  }
  if (def.enterWith && !transitions[def.enterWith]) {
    problems.push(`${where}: enterWith "${def.enterWith}" is not a registered transition (${Object.keys(transitions).join(', ')}).`);
  }
  return problems;
}

export function validateScenes(scenes, transitions) {
  if (!scenes.length) throw new Error('The deck has no scenes. Pass at least one scene to boot().');
  if (!transitions.fade) throw new Error('The "fade" transition must be registered: it is the fallback for jumps.');
  const seen = new Set();
  const problems = scenes.flatMap((def, index) => {
    const found = checkScene(def, index, transitions, seen);
    seen.add(def.id);
    return found;
  });
  if (problems.length) throw new Error(`Deck definition problems:\n- ${problems.join('\n- ')}`);
}
