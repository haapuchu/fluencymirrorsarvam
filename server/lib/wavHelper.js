/**
 * Server-side 16 kHz mono PCM WAV utilities for Saaras v4 REST chunking
 * (<=25s per request) and Sarvam Instant Voice Cloning silence trimming.
 */

export function parseWavBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 44) {
    throw new Error('Invalid or empty WAV buffer.');
  }
  const riff = buffer.toString('ascii', 0, 4);
  const wave = buffer.toString('ascii', 8, 12);
  if (riff !== 'RIFF' || wave !== 'WAVE') {
    throw new Error('Buffer does not contain a valid RIFF/WAVE header.');
  }

  let offset = 12;
  let sampleRate = 16000;
  let channels = 1;
  let bitsPerSample = 16;
  let dataStart = -1;
  let dataLength = 0;

  while (offset + 8 <= buffer.length) {
    const chunkId = buffer.toString('ascii', offset, offset + 4);
    const chunkSize = buffer.readUInt32LE(offset + 4);
    const payloadStart = offset + 8;

    if (chunkId === 'fmt ' && payloadStart + 16 <= buffer.length) {
      channels = buffer.readUInt16LE(payloadStart + 2);
      sampleRate = buffer.readUInt32LE(payloadStart + 4);
      bitsPerSample = buffer.readUInt16LE(payloadStart + 14);
    } else if (chunkId === 'data') {
      dataStart = payloadStart;
      dataLength = Math.min(chunkSize, Math.max(0, buffer.length - payloadStart));
      break;
    }

    offset = payloadStart + chunkSize + (chunkSize % 2);
  }

  if (dataStart === -1 || dataLength <= 0) {
    throw new Error('WAV buffer is missing a readable PCM data chunk.');
  }

  const bytesPerSample = Math.max(1, bitsPerSample / 8);
  const bytesPerSecond = Math.max(1, sampleRate * channels * bytesPerSample);
  const durationSec = Number((dataLength / bytesPerSecond).toFixed(2));

  return {
    sampleRate,
    channels,
    bitsPerSample,
    bytesPerSecond,
    pcm: buffer.subarray(dataStart, dataStart + dataLength),
    durationSec,
  };
}

export function buildWavFromPcm(pcmBuffer, { sampleRate = 16000, channels = 1, bitsPerSample = 16 } = {}) {
  const dataLength = pcmBuffer.length;
  const header = Buffer.alloc(44);
  const blockAlign = (channels * bitsPerSample) / 8;
  const byteRate = sampleRate * blockAlign;

  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + dataLength, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(dataLength, 40);

  return Buffer.concat([header, pcmBuffer]);
}

export function splitWavIntoChunks(wavBuffer, maxChunkSec = 25) {
  const parsed = parseWavBuffer(wavBuffer);
  if (parsed.durationSec <= maxChunkSec) {
    return [{ buffer: wavBuffer, offsetSec: 0, durationSec: parsed.durationSec }];
  }

  const blockAlign = Math.max(2, (parsed.channels * parsed.bitsPerSample) / 8);
  const rawMaxBytes = Math.floor(maxChunkSec * parsed.bytesPerSecond);
  const alignedMaxBytes = Math.max(blockAlign, rawMaxBytes - (rawMaxBytes % blockAlign));

  const chunks = [];
  let cursor = 0;
  let offsetSec = 0;

  while (cursor < parsed.pcm.length) {
    const end = Math.min(parsed.pcm.length, cursor + alignedMaxBytes);
    const slice = parsed.pcm.subarray(cursor, end);
    const chunkBuf = buildWavFromPcm(slice, {
      sampleRate: parsed.sampleRate,
      channels: parsed.channels,
      bitsPerSample: parsed.bitsPerSample,
    });
    const chunkDur = Number((slice.length / parsed.bytesPerSecond).toFixed(2));
    chunks.push({ buffer: chunkBuf, offsetSec, durationSec: chunkDur });
    cursor = end;
    offsetSec = Number((offsetSec + chunkDur).toFixed(2));
  }

  return chunks;
}

export function extractBestSpeechClip(wavBuffer, targetSec = 14) {
  const parsed = parseWavBuffer(wavBuffer);
  if (parsed.bitsPerSample !== 16 || parsed.channels !== 1) {
    return { buffer: wavBuffer, durationSec: parsed.durationSec, hasEnoughSpeech: parsed.durationSec >= 2.5 };
  }

  const sampleCount = Math.floor(parsed.pcm.length / 2);
  if (sampleCount < parsed.sampleRate * 1.5) {
    return { buffer: wavBuffer, durationSec: parsed.durationSec, hasEnoughSpeech: false };
  }

  let firstActive = -1;
  let lastActive = -1;
  const ampThreshold = 320;

  for (let i = 0; i < sampleCount; i += 1) {
    const s = Math.abs(parsed.pcm.readInt16LE(i * 2));
    if (s >= ampThreshold) {
      if (firstActive === -1) firstActive = i;
      lastActive = i;
    }
  }

  if (firstActive === -1 || lastActive - firstActive < parsed.sampleRate * 2) {
    return { buffer: wavBuffer, durationSec: parsed.durationSec, hasEnoughSpeech: false };
  }

  const pad = Math.floor(parsed.sampleRate * 0.15);
  const trimStart = Math.max(0, firstActive - pad);
  const maxSamples = Math.floor(parsed.sampleRate * targetSec);
  const trimEnd = Math.min(sampleCount, Math.min(lastActive + pad, trimStart + maxSamples));

  const trimmedPcm = parsed.pcm.subarray(trimStart * 2, trimEnd * 2);
  const trimmedDur = Number(((trimEnd - trimStart) / parsed.sampleRate).toFixed(2));

  return {
    buffer: buildWavFromPcm(trimmedPcm, {
      sampleRate: parsed.sampleRate,
      channels: parsed.channels,
      bitsPerSample: parsed.bitsPerSample,
    }),
    durationSec: trimmedDur,
    hasEnoughSpeech: trimmedDur >= 2.5,
  };
}

export function concatWavBuffers(wavBuffers) {
  const valid = (wavBuffers || []).filter((b) => Buffer.isBuffer(b) && b.length > 44);
  if (valid.length === 0) return Buffer.alloc(0);
  if (valid.length === 1) return valid[0];

  const first = parseWavBuffer(valid[0]);
  const pcmParts = [first.pcm];
  for (let i = 1; i < valid.length; i += 1) {
    try {
      const next = parseWavBuffer(valid[i]);
      if (next.sampleRate === first.sampleRate && next.channels === first.channels) {
        pcmParts.push(next.pcm);
      }
    } catch {
      // skip malformed segment
    }
  }
  return buildWavFromPcm(Buffer.concat(pcmParts), {
    sampleRate: first.sampleRate,
    channels: first.channels,
    bitsPerSample: first.bitsPerSample,
  });
}

export function buildSyntheticSilenceWav(durationSec = 3, sampleRate = 16000) {
  const numSamples = Math.max(sampleRate, Math.floor(durationSec * sampleRate));
  const pcm = Buffer.alloc(numSamples * 2);
  for (let i = 0; i < numSamples; i += 1) {
    const val = Math.round(Math.sin((2 * Math.PI * 210 * i) / sampleRate) * 2600);
    pcm.writeInt16LE(val, i * 2);
  }
  return buildWavFromPcm(pcm, { sampleRate, channels: 1, bitsPerSample: 16 });
}
