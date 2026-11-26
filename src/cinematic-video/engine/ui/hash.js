const HASH_PATTERN = /^#([a-z0-9]+)(?:-(\d+))?$/;
const BEAT_NUMBER_OFFSET = 1;

/** Parse "#scene" or "#scene-3" into { id, beat } (beat is zero-based), or null. */
export function parseHash(hash) {
  const match = HASH_PATTERN.exec(hash || '');
  if (!match) return null;
  const beat = match[2] ? Math.max(0, parseInt(match[2], 10) - BEAT_NUMBER_OFFSET) : 0;
  return { id: match[1], beat };
}

function formatHash(info) {
  return '#' + info.scene + (info.beat ? '-' + (info.beat + BEAT_NUMBER_OFFSET) : '');
}

function writeHash(info) {
  try {
    history.replaceState(null, '', formatHash(info));
  } catch {
    // replaceState is refused in some sandboxed frames; the hash is only a convenience.
  }
}

function followHash(deck) {
  const target = parseHash(location.hash);
  if (!target || !deck.scenes.some((scene) => scene.id === target.id)) return;
  const info = deck.info();
  if (info.scene === target.id && info.beat === target.beat) return;
  deck.jump(target.id, target.beat);
}

/** Keep the URL hash and the deck position in sync both ways. */
export function installHash(deck) {
  let alive = true;
  const onHashChange = () => { if (alive) followHash(deck); };
  deck.on('move', () => { if (alive) writeHash(deck.info()); });
  window.addEventListener('hashchange', onHashChange);
  return {
    dispose() {
      alive = false;
      window.removeEventListener('hashchange', onHashChange);
    },
  };
}
