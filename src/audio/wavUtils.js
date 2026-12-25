export function encodeWavBytes(int16Samples, sampleRate = 16000) {
  const byteLength = int16Samples.length * 2;
  const buffer = new ArrayBuffer(44 + byteLength);
  const view = new DataView(buffer);

  const writeString = (offset, str) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + byteLength, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, byteLength, true);

  const output = new Int16Array(buffer, 44);
  output.set(int16Samples);
  return new Uint8Array(buffer);
}

export function mergeInt16Chunks(chunks) {
  const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const merged = new Int16Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }
  return merged;
}

export function uint8ToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function base64ToBlobUrl(base64, mimeType = 'audio/wav') {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return URL.createObjectURL(new Blob([bytes], { type: mimeType }));
}

export function buildSampleCadenceWav({ durationSec = 28, pauses = true, freezeWindows = [] } = {}) {
  const sampleRate = 8000;
  const numSamples = Math.floor(sampleRate * durationSec);
  const pcm = new Int16Array(numSamples);
  const windows =
    Array.isArray(freezeWindows) && freezeWindows.length > 0
      ? freezeWindows.map((f) => [
          Number(f.startSec || 0),
          Number(f.startSec || 0) + Number(f.durationSec || 1.4),
        ])
      : pauses
        ? [
            [2.2, 3.5],
            [durationSec * 0.42, durationSec * 0.42 + 1.4],
          ]
        : [];

  for (let i = 0; i < numSamples; i += 1) {
    const t = i / sampleRate;
    const inGap = pauses && windows.some(([s, e]) => t >= s && t <= e);
    const amp = inGap ? 0.012 : 0.24;
    const freq = pauses ? 168 + 16 * Math.sin(t * 3.8) : 184 + 22 * Math.sin(t * 4.6);
    const val = Math.sin(2 * Math.PI * freq * t) * 0.65 + Math.sin(4 * Math.PI * freq * t) * 0.25;
    pcm[i] = Math.max(-32767, Math.min(32767, Math.round(val * amp * 32767)));
  }
  const wavBytes = encodeWavBytes(pcm, sampleRate);
  return {
    wavBytes,
    audioBase64: uint8ToBase64(wavBytes),
    audioUrl: URL.createObjectURL(new Blob([wavBytes], { type: 'audio/wav' })),
  };
}
