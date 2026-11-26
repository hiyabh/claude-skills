import { makeAudio } from './index.js';
import { seedRandom } from './util.js';

const CHANNELS = 2;
const PCM_MAX = 32767;
const WAV_HEADER_BYTES = 44;
const BYTES_PER_SAMPLE = 2;
const BASE64_CHUNK = 0x8000;

// Everything is scheduled up front, so each call runs with the graph clock set to the
// moment the live run made it; all node times are then absolute and independent of ctx.currentTime.
function replay(audio, events, setTime) {
  const ordered = [...events].sort((a, b) => a.t - b.t);
  for (const event of ordered) {
    if (event.m === 'defineBed') continue;
    setTime(event.t);
    audio[event.m](...event.a);
  }
}

export async function renderOffline({ events, beds, duration, sampleRate = 48000, seed = 1 }) {
  const ctx = new OfflineAudioContext(CHANNELS, Math.ceil(duration * sampleRate), sampleRate);
  let t = 0;
  seedRandom(seed);
  try {
    const audio = makeAudio({ ctx, clock: () => t });
    for (const [id, def] of beds) audio.defineBed(id, def);
    replay(audio, events, (time) => { t = time; });
    if (audio.lastError) throw audio.lastError;
    return await ctx.startRendering();
  } finally {
    seedRandom(null);
  }
}

function writeAscii(view, offset, text) {
  for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
}

function writeHeader(view, frames, sampleRate) {
  const dataBytes = frames * CHANNELS * BYTES_PER_SAMPLE;
  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, WAV_HEADER_BYTES - 8 + dataBytes, true);
  writeAscii(view, 8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, CHANNELS, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * CHANNELS * BYTES_PER_SAMPLE, true);
  view.setUint16(32, CHANNELS * BYTES_PER_SAMPLE, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataBytes, true);
}

export function encodeWav(audioBuffer) {
  const frames = audioBuffer.length;
  const bytes = new Uint8Array(WAV_HEADER_BYTES + frames * CHANNELS * BYTES_PER_SAMPLE);
  const view = new DataView(bytes.buffer);
  writeHeader(view, frames, audioBuffer.sampleRate);
  const left = audioBuffer.getChannelData(0);
  // A mono buffer is duplicated so the file is always stereo.
  const right = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : left;
  let offset = WAV_HEADER_BYTES;
  for (let i = 0; i < frames; i++) {
    for (const data of [left, right]) {
      const v = Math.max(-1, Math.min(1, data[i]));
      view.setInt16(offset, Math.round(v * PCM_MAX), true);
      offset += BYTES_PER_SAMPLE;
    }
  }
  return bytes;
}

// btoa on a huge string in one go (or spread into fromCharCode) overflows the stack, so go in chunks.
export function wavBase64(audioBuffer) {
  const bytes = encodeWav(audioBuffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += BASE64_CHUNK) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + BASE64_CHUNK));
  }
  return btoa(binary);
}
