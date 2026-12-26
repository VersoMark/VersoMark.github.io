import MP4Box from 'mp4box';
import {
  clearVideoBlocks,
  getVideoBlock,
  getVideoBlocks,
  putVideoBlock,
} from './storage.js';
import { Muxer, ArrayBufferTarget, StreamTarget, FileSystemWritableFileStreamTarget } from 'mp4-muxer';
import { cleanupVideoSpools, openVideoSpool, readVideoSpool } from './video-spool.js';

const VIDEO_EXT = /\.(mp4|m4v|mov)$/i;
const VIDEO_MIME = /^video\/(mp4|quicktime|x-m4v)$/i;

export function isVideoFile(file) {
  return (
    VIDEO_MIME.test(String(file?.type || '').toLowerCase()) ||
    VIDEO_EXT.test(String(file?.name || ''))
  );
}

function waitForVideoEvent(
  video,
  eventName,
  { includeError = true, signal = null } = {},
) {
  return new Promise((resolve, reject) => {
    const done = () => {
      cleanup();
      resolve();
    };
    const fail = () => {
      cleanup();
      reject(new Error('video-error'));
    };
    const aborted = () => {
      cleanup();
      reject(exportAbortError());
    };
    const cleanup = () => {
      video.removeEventListener(eventName, done);
      if (includeError) video.removeEventListener('error', fail);
      signal?.removeEventListener('abort', aborted);
    };
    if (signal?.aborted) {
      aborted();
      return;
    }
    video.addEventListener(eventName, done, { once: true });
    if (includeError) video.addEventListener('error', fail, { once: true });
    signal?.addEventListener('abort', aborted, { once: true });
  });
}

function canvasToBlobLegacy(canvas, mime, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('encode-error'))),
      mime,
      quality,
    );
  });
}

function canvasToBlob(canvas, mime, quality) {
  // Android WebView can defer async canvas encoding until an idle task; use
  // the synchronous encoder for the small video thumbnail in that runtime.
  if (
    typeof document !== 'undefined' &&
    document.documentElement.classList.contains('webview-runtime') &&
    typeof canvas.toDataURL === 'function'
  ) {
    try {
      const dataUrl = canvas.toDataURL(mime, quality);
      return fetch(dataUrl)
        .then((response) => {
          if (!response.ok) throw new Error('encode-error');
          return response.blob();
        })
        .then((blob) => {
          if (!blob?.size) throw new Error('encode-error');
          return blob;
        })
        .catch(() => canvasToBlobLegacy(canvas, mime, quality));
    } catch {
      /* Fall through to the regular async path. */
    }
  }
  return canvasToBlobLegacy(canvas, mime, quality);
}

/**
 * Decode only the first frame of a video. The workspace never previews the
 * whole clip, so this is the only video frame loaded by the editor.
 */
export async function decodeVideoPreview(
  file,
  { withPreview = false, maxEdge = 2048, signal = null } = {},
) {
  if (typeof document === 'undefined') throw new Error('video-preview-unavailable');
  if (signal?.aborted) throw exportAbortError();
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.preload = 'auto';
  video.muted = true;
  video.playsInline = true;
  video.src = url;
  try {
    await waitForVideoEvent(video, 'loadedmetadata', { signal });
    if (!video.videoWidth || !video.videoHeight) throw new Error('video-error');
    if (video.readyState < 2) await waitForVideoEvent(video, 'loadeddata', { signal });
    // Some browsers only paint a frame after an explicit seek.
    if (video.currentTime === 0) {
      try {
        video.currentTime = 0.001;
        await waitForVideoEvent(video, 'seeked', { signal });
      } catch (error) {
        if (signal?.aborted || error?.name === 'AbortError') throw error;
        /* The current first frame is still usable if seeking is unavailable. */
      }
    }
    const width = video.videoWidth;
    const height = video.videoHeight;
    const scale = Math.min(1, maxEdge / Math.max(width, height));
    const drawW = Math.max(1, Math.round(width * scale));
    const drawH = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = drawW;
    canvas.height = drawH;
    if (signal?.aborted) throw exportAbortError();
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.drawImage(video, 0, 0, drawW, drawH);

    let drawable;
    if (typeof createImageBitmap === 'function') {
      drawable = await createImageBitmap(canvas);
    } else {
      drawable = canvas;
    }
    if (signal?.aborted) throw exportAbortError();

    let previewBlob = null;
    if (withPreview) {
      const thumbScale = Math.min(1, 480 / Math.max(width, height));
      const thumb = document.createElement('canvas');
      thumb.width = Math.max(1, Math.round(width * thumbScale));
      thumb.height = Math.max(1, Math.round(height * thumbScale));
      thumb.getContext('2d', { alpha: false }).drawImage(canvas, 0, 0, thumb.width, thumb.height);
      previewBlob = await canvasToBlob(thumb, 'image/jpeg', 0.82);
    }

    return {
      drawable,
      width,
      height,
      duration: Number(video.duration) || 0,
      previewBlob,
      close: () => {
        try {
          drawable?.close?.();
        } catch {
          /* ignore */
        }
      },
    };
  } finally {
    try {
      video.pause();
      video.removeAttribute('src');
      video.load();
    } catch {
      /* ignore */
    }
    URL.revokeObjectURL(url);
  }
}

function parseMp4(arrayBuffer) {
  return new Promise((resolve, reject) => {
    const mp4 = MP4Box.createFile();
    mp4.onError = (error) => reject(error instanceof Error ? error : new Error(String(error || 'mp4-error')));
    mp4.onReady = (info) => resolve({ mp4, info });
    try {
      arrayBuffer.fileStart = 0;
      mp4.appendBuffer(arrayBuffer);
      mp4.flush();
    } catch (error) {
      reject(error);
    }
  });
}

async function parseMp4Metadata(file) {
  const boxes = [];
  let offset = 0;
  while (offset + 8 <= file.size) {
    const header = new Uint8Array(await file.slice(offset, Math.min(file.size, offset + 16)).arrayBuffer());
    if (header.byteLength < 8) break;
    const view = new DataView(header.buffer, header.byteOffset, header.byteLength);
    let size = view.getUint32(0);
    let headerSize = 8;
    if (size === 1) {
      if (header.byteLength < 16) break;
      size = Number(view.getBigUint64(8));
      headerSize = 16;
    } else if (size === 0) {
      size = file.size - offset;
    }
    if (!Number.isFinite(size) || size < 8) break;
    const type = String.fromCharCode(header[4], header[5], header[6], header[7]);
    boxes.push({ type, start: offset, size, headerSize });
    offset += size;
    if (size > 0 && offset > file.size) break;
  }
  if (!boxes.some((box) => box.type === 'moov')) return null;
  const fragmented = boxes.some((box) => box.type === 'moof');

  const mp4 = MP4Box.createFile();
  const ready = new Promise((resolve, reject) => {
    mp4.onError = (error) =>
      reject(error instanceof Error ? error : new Error(String(error || 'mp4-error')));
    mp4.onReady = (info) => resolve(info);
  });
  try {
    for (const box of boxes) {
      // Save media payloads, but keep all metadata: fragmented MP4 carries
      // sample tables in moof boxes, so those must be parsed too.
      const feedFull =
        box.type !== 'mdat' &&
        (box.type === 'ftyp' || box.type === 'moov' || box.type === 'moof' || box.size <= 8 * 1024 * 1024);
      const length = feedFull ? box.size : box.headerSize;
      const bytes = await file.slice(box.start, box.start + length).arrayBuffer();
      bytes.fileStart = box.start;
      mp4.appendBuffer(bytes);
      if (!fragmented && box.type === 'moov') break;
    }
    mp4.flush();
    const firstInfo = await Promise.race([
      ready,
      new Promise((resolve) => setTimeout(() => resolve(null), 15000)),
    ]);
    if (!firstInfo) return null;
    const info = mp4.getInfo ? mp4.getInfo() : firstInfo;
    return { mp4, info };
  } catch {
    return null;
  }
}

function trackDescription(mp4, track) {
  const trak = mp4.getTrackById(track.id);
  const entry = trak?.mdia?.minf?.stbl?.stsd?.entries?.[0];
  const box = entry?.avcC || entry?.hvcC || entry?.vpcC || entry?.av1C;
  if (!box) return null;
  try {
    const stream = new MP4Box.DataStream(undefined, 0, MP4Box.DataStream.BIG_ENDIAN);
    box.write(stream);
    return new Uint8Array(stream.buffer.slice(8, stream.position));
  } catch {
    return null;
  }
}

function trackRotation(videoTrack) {
  const matrix = videoTrack?.matrix;
  if (!matrix || matrix.length < 5) return 0;
  const a = Number(matrix[0]) / 65536;
  const b = Number(matrix[1]) / 65536;
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  const angle = Math.round((Math.atan2(b, a) * 180) / Math.PI);
  const normalized = ((angle % 360) + 360) % 360;
  return normalized === 90 || normalized === 180 || normalized === 270 ? normalized : 0;
}

function rotatedFrameSource(frame, canvas, rotation) {
  if (!rotation) return frame;
  const width = Number(frame.displayWidth || frame.codedWidth) || 0;
  const height = Number(frame.displayHeight || frame.codedHeight) || 0;
  if (!width || !height) return frame;
  const swap = rotation === 90 || rotation === 270;
  canvas.width = swap ? height : width;
  canvas.height = swap ? width : height;
  const context = canvas.getContext('2d', { alpha: false });
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  if (rotation === 90) {
    context.translate(canvas.width, 0);
    context.rotate(Math.PI / 2);
  } else if (rotation === 180) {
    context.translate(canvas.width, canvas.height);
    context.rotate(Math.PI);
  } else if (rotation === 270) {
    context.translate(0, canvas.height);
    context.rotate(-Math.PI / 2);
  }
  context.drawImage(frame, 0, 0, width, height);
  context.restore();
  return canvas;
}

function sourceFrameRate(videoTrack) {
  const trackRate =
    Number(videoTrack.nb_samples) > 0 && Number(videoTrack.duration) > 0
      ? (Number(videoTrack.nb_samples) * Number(videoTrack.timescale)) / Number(videoTrack.duration)
      : 0;
  if (trackRate > 1 && trackRate < 240) return trackRate;
  return 30;
}

function audioMuxerConfig(audioTrack) {
  if (!audioTrack) return null;
  const codec = String(audioTrack.codec || '').toLowerCase();
  const audio = audioTrack.audio || {};
  const numberOfChannels = Math.max(1, Number(audio.channel_count) || 2);
  const sampleRate = Math.max(8000, Number(audio.sample_rate) || 48000);
  if (codec.startsWith('mp4a') || codec.includes('aac')) {
    return { codec: 'aac', numberOfChannels, sampleRate };
  }
  if (codec.startsWith('opus')) {
    return { codec: 'opus', numberOfChannels, sampleRate };
  }
  return null;
}

function waitForDecoderQueue(decoder, maxQueue) {
  if (!decoder || decoder.decodeQueueSize <= maxQueue) return Promise.resolve();
  return new Promise((resolve) => {
    let settled = false;
    let timer = 0;
    const finish = () => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      try {
        decoder.removeEventListener?.('dequeue', check);
      } catch {
        /* ignore */
      }
      resolve();
    };
    const check = () => {
      if (decoder.decodeQueueSize <= maxQueue) finish();
    };
    try {
      decoder.addEventListener?.('dequeue', check);
    } catch {
      /* The timed fallback below still prevents unbounded feeds. */
    }
    timer = setTimeout(finish, 50);
  });
}

function asVideoError(error, fallback) {
  return error instanceof Error ? error : new Error(String(error || fallback));
}

function exportAbortError() {
  if (typeof DOMException === 'function') {
    return new DOMException('已取消导出', 'AbortError');
  }
  const error = new Error('已取消导出');
  error.name = 'AbortError';
  return error;
}

function throwIfAborted(signal) {
  if (signal?.aborted) throw exportAbortError();
}

function waitForEncoderQueue(encoder, maxQueue) {
  if (!encoder || encoder.encodeQueueSize <= maxQueue) return Promise.resolve();
  return new Promise((resolve) => {
    let settled = false;
    let timer = 0;
    const finish = () => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      try {
        encoder.removeEventListener?.('dequeue', check);
      } catch {
        /* ignore */
      }
      resolve();
    };
    const check = () => {
      if (encoder.encodeQueueSize <= maxQueue) finish();
    };
    try {
      encoder.addEventListener?.('dequeue', check);
    } catch {
      /* The timed fallback below still prevents unbounded feeds. */
    }
    timer = setTimeout(finish, 50);
  });
}

function chooseParallelLimit(width, height, frameCount) {
  const cores =
    (typeof navigator !== 'undefined' && Number(navigator.hardwareConcurrency)) || 4;
  let limit = Math.min(4, Math.max(1, cores));
  const pixels = Math.max(1, width) * Math.max(1, height);
  const memory =
    typeof navigator !== 'undefined' ? Number(navigator.deviceMemory) || 0 : 0;
  // Four 4K decode+encode sessions can exhaust codec memory on phones. Use
  // fewer high-resolution/low-memory sessions while still overlapping work.
  if (pixels > 3840 * 2160 * 0.85) limit = Math.min(limit, 2);
  else if (pixels > 1920 * 1080 * 1.25) limit = Math.min(limit, 3);
  if (memory > 0 && memory <= 4) limit = Math.min(limit, 2);
  else if (memory > 0 && memory <= 6) limit = Math.min(limit, 3);
  const byFrameBudget = Math.floor(Math.max(0, frameCount) / 12);
  return Math.max(1, Math.min(limit, byFrameBudget || 1));
}

/**
 * An independent H.264 segment can only start at a source key frame. Split
 * near evenly spaced target points while keeping every cut on a real sync
 * sample, so each segment can be decoded without its predecessor.
 */
function buildParallelSegments(samples, maxSegments) {
  const total = Array.isArray(samples) ? samples.length : 0;
  if (total < 2 || maxSegments < 2) return null;
  const syncIndices = [];
  for (let index = 1; index < total; index += 1) {
    if (samples[index]?.is_sync) syncIndices.push(index);
  }
  if (!syncIndices.length) return null;
  const segmentCount = Math.min(maxSegments, syncIndices.length + 1);
  const cuts = [0];
  for (let part = 1; part < segmentCount; part += 1) {
    const target = Math.round((total * part) / segmentCount);
    let best = -1;
    let bestDistance = Infinity;
    const previous = cuts[cuts.length - 1];
    for (const index of syncIndices) {
      if (index <= previous) continue;
      // Leave at least a couple of frames for every remaining segment.
      if (total - index < Math.max(2, segmentCount - part)) continue;
      const distance = Math.abs(index - target);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    }
    if (best < 0) break;
    cuts.push(best);
  }
  if (cuts.length < 2) return null;
  cuts.push(total);
  const segments = [];
  for (let index = 0; index < cuts.length - 1; index += 1) {
    const start = cuts[index];
    const end = cuts[index + 1];
    if (end - start < 2 || !samples[start]?.is_sync) return null;
    segments.push({ start, end });
  }
  return segments.length >= 2 ? segments : null;
}

function descriptionBytes(value) {
  if (!value) return null;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }
  return null;
}

/**
 * Independently configured encoders must produce the same avcC/SPS/PPS for a
 * single final MP4 track. If they differ, fall back to the sequential encoder
 * instead of producing a corrupt file.
 */
function decoderConfigsMatch(reference, candidate) {
  if (!reference || !candidate) return false;
  if (String(reference.codec || '') !== String(candidate.codec || '')) return false;
  const left = descriptionBytes(reference.description);
  const right = descriptionBytes(candidate.description);
  if (!left || !right || left.byteLength !== right.byteLength) return false;
  for (let index = 0; index < left.byteLength; index += 1) {
    if (left[index] !== right[index]) return false;
  }
  return true;
}

async function addAudioToMuxer({
  muxer,
  audioTrack,
  audioTrak,
  audioCount,
  readSampleData,
  signal = null,
}) {
  const audioTimescale = Number(audioTrack.timescale) || 1;
  for (let index = 0; index < audioCount; index += 1) {
    throwIfAborted(signal);
    const sample = audioTrak.samples[index];
    const data = await readSampleData(sample);
    if (!data) throw new Error('读取音频帧失败');
    const timestamp = Math.round(
      (Number(sample.cts ?? sample.dts) || 0) / audioTimescale * 1_000_000,
    );
    const duration = Math.round((Number(sample.duration) || 1) / audioTimescale * 1_000_000);
    muxer.addAudioChunkRaw(data, 'key', timestamp, duration);
  }
}

const HEVC_LEVELS = [
  { level: 'L93', maxSamples: 983_040, maxRate: 33_177_600 },
  { level: 'L120', maxSamples: 2_228_224, maxRate: 66_846_720 },
  { level: 'L123', maxSamples: 2_228_224, maxRate: 133_693_440 },
  { level: 'L150', maxSamples: 9_437_184, maxRate: 150_994_944 },
  { level: 'L153', maxSamples: 9_437_184, maxRate: 251_658_240 },
  { level: 'L156', maxSamples: 9_437_184, maxRate: 502_116_480 },
  { level: 'L180', maxSamples: 35_651_584, maxRate: 1_001_736_960 },
  { level: 'L183', maxSamples: 35_651_584, maxRate: 2_003_473_920 },
  { level: 'L186', maxSamples: 35_651_584, maxRate: 4_006_947_840 },
];

function encoderCodecCandidates(width, height, videoCodec = 'h264', frameRate = 30) {
  if (videoCodec === 'hevc') {
    const samples = width * height;
    const rate = samples * Math.max(1, frameRate);
    let start = HEVC_LEVELS.findIndex(
      (entry) => samples <= entry.maxSamples && rate <= entry.maxRate,
    );
    if (start < 0) start = HEVC_LEVELS.length - 1;
    return HEVC_LEVELS.slice(start).map((entry) => `hvc1.1.6.${entry.level}.B0`);
  }
  const maxDim = Math.max(width, height);
  const large = maxDim > 1920 || width * height > 1920 * 1080;
  return large
    ? [
        'avc1.640033',
        'avc1.640034',
        'avc1.64003c',
        'avc1.64003e',
        'avc1.640028',
        'avc1.4d0028',
        'avc1.42001f',
      ]
    : ['avc1.640028', 'avc1.4d0028', 'avc1.42001f'];
}

function evenDimension(value) {
  return Math.max(2, Math.floor(Number(value) / 2) * 2);
}

function videoCodecLabel(videoCodec) {
  return videoCodec === 'hevc' ? 'H.265 (HEVC)' : 'H.264';
}

let hevcSupportPromise = null;

/**
 * HEVC encoding is exposed only on platforms whose browser supports a
 * hardware (or platform-provided) encoder. Probe common resolutions once so
 * the UI can disable the option instead of failing during export.
 */
export function detectHevcEncoderSupport() {
  if (typeof VideoEncoder === 'undefined') return Promise.resolve(false);
  if (hevcSupportPromise) return hevcSupportPromise;
  hevcSupportPromise = (async () => {
    for (const [width, height] of [
      [1920, 1080],
      [1280, 720],
    ]) {
      for (const codec of encoderCodecCandidates(width, height, 'hevc', 30)) {
        try {
          const support = await VideoEncoder.isConfigSupported({
            codec,
            width,
            height,
            bitrate: 4_000_000,
            framerate: 30,
            hevc: { format: 'hevc' },
          });
          if (support.supported) return true;
        } catch {
          /* Try the next profile/level. */
        }
      }
    }
    return false;
  })();
  return hevcSupportPromise;
}

async function chooseEncoderConfig(
  width,
  height,
  qualityValue,
  frameRate,
  videoCodec = 'h264',
  bitrateOverride = 0,
) {
  if (typeof VideoEncoder === 'undefined') {
    throw new Error('当前环境不支持视频编码，请使用新版 Chrome 或 Edge');
  }
  const targetCodec = videoCodec === 'hevc' ? 'hevc' : 'h264';
  const requestedBitrate = Number(bitrateOverride);
  const attempt = async (targetWidth, targetHeight) => {
    const bitrate =
      requestedBitrate > 0
        ? Math.min(100_000_000, Math.max(200_000, Math.round(requestedBitrate)))
        : Math.min(
            30_000_000,
            Math.max(
              1_500_000,
              Math.round(
                targetWidth * targetHeight * frameRate * 0.12 * (0.6 + qualityValue * 0.8),
              ),
            ),
          );
    for (const codec of encoderCodecCandidates(
      targetWidth,
      targetHeight,
      targetCodec,
      frameRate,
    )) {
      const config = {
        codec,
        width: targetWidth,
        height: targetHeight,
        bitrate,
        framerate: Math.max(1, Math.round(frameRate)),
        ...(targetCodec === 'hevc' ? { hevc: { format: 'hevc' } } : {}),
      };
      try {
        const support = await VideoEncoder.isConfigSupported(config);
        if (support.supported) {
          return { config, width: targetWidth, height: targetHeight, videoCodec: targetCodec };
        }
      } catch {
        /* Try the next level/profile. */
      }
    }
    return null;
  };

  const exact = await attempt(width, height);
  if (exact) return exact;

  // Hardware encoders commonly stop at a maximum long edge. If the expanded
  // board canvas is too large, keep the composition but retry at common
  // encoder-friendly resolutions instead of failing outright.
  const aspect = width / Math.max(1, height);
  const tried = new Set([`${width}x${height}`]);
  for (const edge of [7680, 5120, 4096, 3840, 2560, 1920, 1280, 854]) {
    if (edge >= Math.max(width, height)) continue;
    const fallbackWidth = width >= height ? edge : Math.round(edge * aspect);
    const fallbackHeight = width >= height ? Math.round(edge / aspect) : edge;
    const nextWidth = evenDimension(fallbackWidth);
    const nextHeight = evenDimension(fallbackHeight);
    const key = `${nextWidth}x${nextHeight}`;
    if (tried.has(key)) continue;
    tried.add(key);
    const fallback = await attempt(nextWidth, nextHeight);
    if (fallback) return fallback;
  }
  throw new Error(
    `当前环境不支持 ${videoCodecLabel(targetCodec)} 视频编码（${width}×${height} 超出设备编码上限），无法导出视频`,
  );
}

function muxerVideoCodec(encoderConfig) {
  const codec = String(encoderConfig?.codec || '');
  return codec.startsWith('hvc1') || codec.startsWith('hev1') ? 'hevc' : 'avc';
}

async function resolveEncoderTarget(
  width,
  height,
  qualityValue,
  frameRate,
  videoCodec = 'h264',
  bitrateOverride = 0,
) {
  const requestedVideoCodec = videoCodec === 'hevc' ? 'hevc' : 'h264';
  try {
    const target = await chooseEncoderConfig(
      width,
      height,
      qualityValue,
      frameRate,
      requestedVideoCodec,
      bitrateOverride,
    );
    return { ...target, requestedVideoCodec, codecFallback: false };
  } catch (error) {
    if (requestedVideoCodec !== 'hevc') throw error;
    // A saved H.265 preference must still export on devices that only expose
    // an H.264 encoder; make that switch visible in the result warning.
    const target = await chooseEncoderConfig(
      width,
      height,
      qualityValue,
      frameRate,
      'h264',
      bitrateOverride,
    );
    return { ...target, requestedVideoCodec, codecFallback: true };
  }
}

/**
 * Resolve the exact encoder geometry for the UI. Uses the same codec and
 * fallback decision as the actual export (including H.265 -> H.264 fallback).
 */
export async function inspectVideoOutputPlan({
  width,
  height,
  quality = 0.9,
  frameRate = 30,
  videoCodec = 'h264',
  bitrate = 0,
}) {
  if (typeof VideoEncoder === 'undefined') {
    return {
      supported: false,
      requestedVideoCodec: videoCodec === 'hevc' ? 'hevc' : 'h264',
      error: '当前环境不支持视频编码',
    };
  }
  const qualityValue = Math.min(1, Math.max(0.6, Number(quality) || 0.9));
  try {
    const target = await resolveEncoderTarget(
      width,
      height,
      qualityValue,
      Math.max(1, Number(frameRate) || 30),
      videoCodec,
      bitrate,
    );
    return {
      supported: true,
      width: target.width,
      height: target.height,
      requestedVideoCodec: target.requestedVideoCodec,
      videoCodec: target.videoCodec,
      codecFallback: target.codecFallback,
      bitrate: target.config?.bitrate || bitrate || 0,
    };
  } catch (error) {
    return {
      supported: false,
      requestedVideoCodec: videoCodec === 'hevc' ? 'hevc' : 'h264',
      error: error instanceof Error ? error.message : String(error || '无法编码这个视频'),
    };
  }
}

export async function readVideoFrameRate(file) {
  try {
    const metadata = await parseMp4Metadata(file);
    if (!metadata) return null;
    const track =
      metadata.info?.videoTracks?.[0] ||
      (metadata.info?.tracks || []).find((entry) => entry.type === 'video');
    return track ? sourceFrameRate(track) : null;
  } catch {
    return null;
  }
}

const VIDEO_BLOCK_SIZE = 1024 * 1024;

async function writeIdbBlockRange(exportId, data, position) {
  let offset = 0;
  while (offset < data.byteLength) {
    const absolute = position + offset;
    const blockIndex = Math.floor(absolute / VIDEO_BLOCK_SIZE);
    const blockOffset = absolute - blockIndex * VIDEO_BLOCK_SIZE;
    const length = Math.min(
      data.byteLength - offset,
      VIDEO_BLOCK_SIZE - blockOffset,
    );
    const existing = await getVideoBlock(exportId, blockIndex);
    let bytes;
    if (existing) {
      bytes = new Uint8Array(await existing.arrayBuffer());
    } else {
      bytes = new Uint8Array(VIDEO_BLOCK_SIZE);
    }
    bytes.set(data.subarray(offset, offset + length), blockOffset);
    await putVideoBlock(
      exportId,
      blockIndex,
      new Blob([bytes], { type: 'application/octet-stream' }),
    );
    offset += length;
  }
}

async function createVideoOutputSink(exportId) {
  // OPFS is random-access and file-backed; it is the best path for browsers
  // that only offer downloads and cannot choose an export directory.
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.storage &&
      typeof navigator.storage.getDirectory === 'function' &&
      typeof FileSystemWritableFileStreamTarget !== 'undefined'
    ) {
      const dir = await navigator.storage.getDirectory();
      const name = `versomark-video-${exportId}.mp4`;
      const handle = await dir.getFileHandle(name, { create: true });
      const writable = await handle.createWritable();
      let settled = false;
      return {
        target: new FileSystemWritableFileStreamTarget(writable),
        async finish() {
          await writable.close();
          settled = true;
          return handle.getFile();
        },
        async cleanup() {
          if (!settled) {
            try {
              await writable.abort();
            } catch {
              try {
                await writable.close();
              } catch {
                /* ignore */
              }
            }
            settled = true;
          }
          for (const entry of [name, `${name}.crswap`]) {
            try {
              await dir.removeEntry(entry);
            } catch {
              /* ignore */
            }
          }
        },
      };
    }
  } catch {
    /* Fall through to IndexedDB. */
  }

  // IndexedDB fallback: 1 MB blocks; muxer headers are patched later, so the
  // writer performs read-modify-write per block instead of blind appending.
  try {
    if (typeof indexedDB !== 'undefined' && typeof IDBKeyRange !== 'undefined') {
      let queue = Promise.resolve();
      let writeError = null;
      let byteLength = 0;
      const target = new StreamTarget({
        chunked: true,
        chunkSize: VIDEO_BLOCK_SIZE,
        onData(data, position) {
          const copy = data.slice();
          byteLength = Math.max(byteLength, position + copy.byteLength);
          queue = queue
            .then(() => writeIdbBlockRange(exportId, copy, position))
            .catch((error) => {
              writeError = error;
            });
        },
      });
      return {
        target,
        async finish() {
          await queue;
          if (writeError) throw writeError;
          const blocks = await getVideoBlocks(exportId);
          const blockCount = Math.ceil(byteLength / VIDEO_BLOCK_SIZE);
          const parts = [];
          for (const block of blocks) {
            if (block.index >= blockCount) continue;
            if (block.index === blockCount - 1) {
              const remainder = byteLength - block.index * VIDEO_BLOCK_SIZE;
              if (remainder < block.blob.size) {
                parts.push(block.blob.slice(0, remainder));
                continue;
              }
            }
            parts.push(block.blob);
          }
          return new Blob(parts, { type: 'video/mp4' });
        },
        async cleanup() {
          await clearVideoBlocks(exportId);
        },
      };
    }
  } catch {
    /* Fall through to an in-memory buffer. */
  }

  const target = new ArrayBufferTarget();
  return {
    target,
    async finish() {
      return new Blob([target.buffer], { type: 'video/mp4' });
    },
    async cleanup() {},
  };
}

/**
 * Key-frame-aligned parallel export. Each segment owns a decoder, an encoder
 * and a temporary encoded-chunk file. The browser runs the independent codec
 * pipelines concurrently; this function waits for all of them, validates that
 * they produced the same H.264 parameter sets, then writes the chunks to the
 * final MP4 strictly in source/sample order. Audio is appended once.
 */
async function exportVideoWatermarkParallel({
  width,
  height,
  renderFrame,
  onProgress,
  videoTrack,
  videoTrak,
  videoCount,
  rotation,
  frameRate,
  keyInterval,
  encoderConfig,
  decoderConfig,
  includeAudio,
  audioTrack,
  audioTrak,
  audioCount,
  audioConfig,
  exportId,
  readSampleData,
  maxParallelSegments = 0,
  signal = null,
}) {
  throwIfAborted(signal);
  if (
    typeof navigator === 'undefined' ||
    !navigator.storage ||
    typeof navigator.storage.getDirectory !== 'function' ||
    typeof document === 'undefined'
  ) {
    return null;
  }
  const sourceSamples = videoTrak?.samples;
  if (!Array.isArray(sourceSamples) || sourceSamples.length < 2) return null;
  const automaticLimit = chooseParallelLimit(
    width,
    height,
    Math.min(videoCount, sourceSamples.length),
  );
  const requested = Number.isFinite(Number(maxParallelSegments)) && Number(maxParallelSegments) >= 2
    ? Math.min(8, Math.floor(Number(maxParallelSegments)))
    : automaticLimit;
  if (requested < 2) return null;
  const segments = buildParallelSegments(sourceSamples, requested);
  if (!segments) return null;
  const segmentCount = segments.length;
  const timescale = Number(videoTrack.timescale) || 1;
  const progress = new Array(segmentCount).fill(0);
  const shared = { error: null };
  const onAbort = () => {
    if (!shared.error) shared.error = exportAbortError();
  };
  if (signal?.aborted) onAbort();
  else signal?.addEventListener?.('abort', onAbort, { once: true });
  const canvas = document.createElement('canvas');
  const rotatedCanvas = document.createElement('canvas');
  const noteError = (error, fallback) => {
    const next = asVideoError(error, fallback);
    if (!shared.error) shared.error = next;
    return next;
  };
  const reportProgress = () => {
    let done = 0;
    for (const value of progress) done += value;
    onProgress?.(Math.min(done, videoCount), videoCount);
  };

  const runSegment = (segment, segmentIndex) => {
    let spool = null;
    let decoder = null;
    let encoder = null;
    let chunkMetadata = null;
    let framesEncoded = 0;
    return (async () => {
      try {
        throwIfAborted(signal);
        if (shared.error) throw shared.error;
        spool = await openVideoSpool(exportId, segmentIndex);
        encoder = new VideoEncoder({
          output: (chunk, metadata) => {
            if (shared.error) return;
            try {
              if (!chunkMetadata && metadata?.decoderConfig) chunkMetadata = metadata;
              spool.enqueue(chunk);
            } catch (error) {
              noteError(error, 'video-encode-spool-error');
            }
          },
          error: (error) => noteError(error, 'video-encode-error'),
        });
        encoder.configure(encoderConfig);
        decoder = new VideoDecoder({
          output: (frame) => {
            if (shared.error || signal?.aborted) {
              if (signal?.aborted && !shared.error) shared.error = exportAbortError();
              frame.close();
              return;
            }
            try {
              const timestamp = Number(frame.timestamp) || 0;
              const duration =
                Number(frame.duration) ||
                Math.round(1_000_000 / Math.max(1, frameRate));
              const source = rotatedFrameSource(frame, rotatedCanvas, rotation);
              renderFrame(canvas, source, width, height);
              const outFrame = new VideoFrame(canvas, { timestamp, duration });
              encoder.encode(outFrame, {
                keyFrame: framesEncoded % keyInterval === 0,
              });
              outFrame.close();
              framesEncoded += 1;
              progress[segmentIndex] = framesEncoded;
              reportProgress();
            } catch (error) {
              noteError(error, 'video-render-error');
            } finally {
              frame.close();
            }
          },
          error: (error) => noteError(error, 'video-decode-error'),
        });
        decoder.configure(decoderConfig);

        for (let index = segment.start; index < segment.end; index += 1) {
          throwIfAborted(signal);
          if (shared.error) throw shared.error;
          const sample = sourceSamples[index];
          if (!sample) throw new Error('读取视频帧失败');
          const data = await readSampleData(sample);
          if (!data) throw new Error('读取视频帧失败');
          const timestamp = Math.round(
            (Number(sample.cts ?? sample.dts) || 0) / timescale * 1_000_000,
          );
          const duration = Math.round((Number(sample.duration) || 1) / timescale * 1_000_000);
          decoder.decode(
            new EncodedVideoChunk({
              type: sample.is_sync ? 'key' : 'delta',
              timestamp,
              duration,
              data,
            }),
          );
          // Keep per-segment queues bounded even when one decoder runs far
          // ahead of another. PostMessage and OPFS writes never accumulate an
          // unbounded frame/encoded-chunk backlog.
          if (decoder.decodeQueueSize > 6) await waitForDecoderQueue(decoder, 6);
          if (encoder.encodeQueueSize > 6) await waitForEncoderQueue(encoder, 6);
          if (spool.pending > 20) await spool.waitForBacklog(20);
          throwIfAborted(signal);
          if (shared.error) throw shared.error;
        }
        throwIfAborted(signal);
        await decoder.flush();
        throwIfAborted(signal);
        if (shared.error) throw shared.error;
        await encoder.flush();
        throwIfAborted(signal);
        if (shared.error) throw shared.error;
        if (!framesEncoded) throw new Error('分段没有生成视频帧');
        if (!chunkMetadata) throw new Error('分段编码器没有返回参数集');
        const file = await spool.finish();
        progress[segmentIndex] = framesEncoded;
        reportProgress();
        return { ok: true, index: segmentIndex, framesEncoded, metadata: chunkMetadata, spool, file };
      } catch (error) {
        const failure = asVideoError(error, 'video-segment-error');
        if (!shared.error) shared.error = failure;
        try {
          await spool?.abort();
        } catch {
          /* ignore */
        }
        progress[segmentIndex] = framesEncoded;
        reportProgress();
        return { ok: false, index: segmentIndex, failure, spool: null, file: null };
      } finally {
        try {
          decoder?.close();
        } catch {
          /* ignore */
        }
        try {
          encoder?.close();
        } catch {
          /* ignore */
        }
      }
    })();
  };

  let results = [];
  let sink = null;
  let keepOutput = false;
  try {
    throwIfAborted(signal);
    results = await Promise.all(segments.map((segment, index) => runSegment(segment, index)));
    throwIfAborted(signal);
    const failed = results.find((result) => !result.ok);
    if (failed) throw shared.error || failed.failure;
    const ordered = results.slice().sort((left, right) => left.index - right.index);
    const reference = ordered[0]?.metadata?.decoderConfig;
    if (!reference) throw new Error('视频编码参数缺失');
    for (const result of ordered) {
      if (!decoderConfigsMatch(reference, result.metadata?.decoderConfig)) {
        throw new Error('分段编码参数不一致');
      }
    }

    sink = await createVideoOutputSink(exportId);
    const muxer = new Muxer({
      target: sink.target,
      video: { codec: muxerVideoCodec(encoderConfig), width, height },
      audio: includeAudio ? audioConfig : undefined,
      fastStart: false,
      firstTimestampBehavior: 'cross-track-offset',
    });
    let firstVideoChunk = true;
    for (const result of ordered) {
      for await (const record of readVideoSpool(result.file)) {
        throwIfAborted(signal);
        muxer.addVideoChunkRaw(
          record.data,
          record.type,
          record.timestamp,
          record.duration,
          firstVideoChunk ? result.metadata : undefined,
        );
        firstVideoChunk = false;
      }
    }
    if (includeAudio) {
      await addAudioToMuxer({
        muxer,
        audioTrack,
        audioTrak,
        audioCount,
        readSampleData,
        signal,
      });
    }
    throwIfAborted(signal);
    muxer.finalize();
    const blob = await sink.finish();
    keepOutput = true;
    const frameCount = ordered.reduce((sum, result) => sum + result.framesEncoded, 0);
    onProgress?.(frameCount, videoCount);
    return {
      blob,
      audioCopied: includeAudio,
      audioSkipped: Boolean(audioTrack && !includeAudio),
      frameCount,
      cleanup: sink.cleanup,
      parallelSegments: segmentCount,
      parallelMode: 'main-thread',
    };
  } catch (error) {
    if (signal?.aborted) throw exportAbortError();
    throw asVideoError(error, 'video-parallel-error');
  } finally {
    signal?.removeEventListener?.('abort', onAbort);
    if (sink && !keepOutput) {
      try {
        await sink.cleanup();
      } catch {
        /* ignore */
      }
    }
    await cleanupVideoSpools(exportId, segmentCount);
    canvas.width = 0;
    canvas.height = 0;
    rotatedCanvas.width = 0;
    rotatedCanvas.height = 0;
  }
}

function rasterizeWorkerImage(source, aspect) {
  if (!source) return null;
  // Rasterize through a canvas before transferring. createImageBitmap() on a
  // dimension-less SVG HTMLImageElement either rejects or (with resize
  // options) produces a fully transparent bitmap, which would silently erase
  // the brand logo in the Worker.
  const ratio = Number(aspect) > 0
    ? Number(aspect)
    : (Number(source.naturalWidth) || Number(source.width) || 1) /
      Math.max(1, Number(source.naturalHeight) || Number(source.height) || 1);
  const maxEdge = 1024;
  const width = Math.max(1, Math.round(ratio >= 1 ? maxEdge : maxEdge * ratio));
  const height = Math.max(1, Math.round(ratio >= 1 ? maxEdge / ratio : maxEdge));
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('当前环境不支持图片线程传输');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, width, height);
  return canvas;
}

function buildWorkerFileSamples(sourceSamples, segment, timescale) {
  const samples = [];
  for (let index = segment.start; index < segment.end; index += 1) {
    const sample = sourceSamples[index];
    if (
      !sample ||
      !Number.isFinite(Number(sample.offset)) ||
      !Number.isFinite(Number(sample.size))
    ) {
      throw new Error('读取视频帧失败');
    }
    samples.push({
      offset: Number(sample.offset),
      size: Number(sample.size),
      timestamp: Math.round(
        (Number(sample.cts ?? sample.dts) || 0) / timescale * 1_000_000,
      ),
      duration: Math.round((Number(sample.duration) || 1) / timescale * 1_000_000),
      sync: Boolean(sample.is_sync),
    });
  }
  return samples;
}

/**
 * Each source key-frame segment runs in its own module Worker: decode, paint
 * the watermark into an OffscreenCanvas, encode, and spool compressed chunks
 * to OPFS. The main thread only reads input slices, aggregates progress, and
 * remuxes the finished segments in order. If any worker or codec is
 * unavailable the caller falls back to the main-thread paths.
 */
async function exportVideoWatermarkWorkers({
  file,
  width,
  height,
  onProgress,
  videoTrack,
  videoTrak,
  videoCount,
  rotation,
  frameRate,
  keyInterval,
  encoderConfig,
  decoderConfig,
  includeAudio,
  audioTrack,
  audioTrak,
  audioCount,
  audioConfig,
  exportId,
  readSampleData,
  workerRender,
  maxParallelSegments = 0,
  signal = null,
}) {
  throwIfAborted(signal);
  if (
    typeof Worker !== 'function' ||
    typeof OffscreenCanvas !== 'function' ||
    typeof document === 'undefined' ||
    typeof navigator === 'undefined' ||
    !navigator.storage ||
    typeof navigator.storage.getDirectory !== 'function' ||
    !workerRender?.config
  ) {
    return null;
  }
  const sourceSamples = videoTrak?.samples;
  if (!Array.isArray(sourceSamples) || sourceSamples.length < 2) return null;
  const automaticLimit = chooseParallelLimit(
    width,
    height,
    Math.min(videoCount, sourceSamples.length),
  );
  const requested = Number.isFinite(Number(maxParallelSegments)) && Number(maxParallelSegments) >= 2
    ? Math.min(8, Math.floor(Number(maxParallelSegments)))
    : automaticLimit;
  if (requested < 2) return null;
  const segments = buildParallelSegments(sourceSamples, requested);
  if (!segments) return null;
  const segmentCount = segments.length;
  const timescale = Number(videoTrack.timescale) || 1;

  const {
    meta = {},
    config: rawConfig,
    logo: rawLogo = null,
    fonts = { builtin: [], userFonts: [] },
  } = workerRender;
  const { _patternImages: patternImages, ...baseConfig } = rawConfig;
  let logoBase = null;
  let logoSource = null;
  if (rawLogo) {
    const { img, ...rest } = rawLogo;
    logoBase = rest;
    logoSource = img || null;
  }
  const patternSources = [];
  if (patternImages instanceof Map) {
    for (const [id, pattern] of patternImages) {
      if (pattern?.img) {
        patternSources.push({
          id,
          aspect: Number(pattern.aspect) || 1,
          img: pattern.img,
        });
      }
    }
  }

  const workers = [];
  const progress = new Array(segmentCount).fill(0);
  const reportProgress = () => {
    let done = 0;
    for (const value of progress) done += value;
    onProgress?.(Math.min(done, videoCount), videoCount);
  };
  let sink = null;
  let keepOutput = false;
  let results = [];
  let logoCanvas = null;
  const patternCanvases = [];
  try {
    if (typeof createImageBitmap !== 'function') {
      throw new Error('当前环境不支持图片线程传输');
    }
    logoCanvas = rasterizeWorkerImage(logoSource, logoBase?.aspect);
    for (const source of patternSources) {
      const canvas = rasterizeWorkerImage(source.img, source.aspect);
      if (canvas) {
        patternCanvases.push({
          id: source.id,
          aspect: source.aspect,
          canvas,
        });
      }
    }
    const jobs = [];
    for (let index = 0; index < segmentCount; index += 1) {
      throwIfAborted(signal);
      const segment = segments[index];
      const samples = buildWorkerFileSamples(sourceSamples, segment, timescale);
      if (!samples[0]?.sync) throw new Error('分段起点不是关键帧');
      const logoBitmap = logoCanvas ? await createImageBitmap(logoCanvas) : null;
      const patterns = [];
      for (const source of patternCanvases) {
        patterns.push({
          id: source.id,
          aspect: source.aspect,
          img: await createImageBitmap(source.canvas),
        });
      }
      const worker = new Worker(new URL('./video-segment-worker.js', import.meta.url), {
        type: 'module',
      });
      workers.push(worker);
      const job = new Promise((resolve, reject) => {
        worker.onmessage = (event) => {
          const message = event.data;
          if (!message || typeof message !== 'object') return;
          if (message.type === 'progress') {
            progress[index] = Math.min(
              Number(message.frames) || 0,
              segment.end - segment.start,
            );
            reportProgress();
            return;
          }
          if (message.type === 'done') {
            progress[index] = Math.max(
              Number(message.framesEncoded) || 0,
              progress[index],
            );
            reportProgress();
            resolve({
              index,
              framesEncoded: Number(message.framesEncoded) || 0,
              metadata: message.metadata,
              file: message.file,
            });
            return;
          }
          if (message.type === 'error') {
            reject(new Error(message.message || '视频分段导出失败'));
          }
        };
        worker.onerror = (event) => {
          reject(new Error(event?.message || '视频分段 Worker 出错'));
        };
        worker.onmessageerror = () => {
          reject(new Error('视频分段 Worker 消息失败'));
        };
      });
      jobs.push(job);
      const transfer = [];
      if (logoBitmap) transfer.push(logoBitmap);
      for (const pattern of patterns) transfer.push(pattern.img);
      worker.postMessage(
        {
          type: 'run',
          exportId,
          segmentIndex: index,
          file,
          samples,
          decoderConfig,
          encoderConfig,
          keyInterval,
          frameRate,
          rotation,
          width,
          height,
          render: {
            meta,
            config: baseConfig,
            logo: logoBase ? { ...logoBase, img: logoBitmap } : null,
            patterns,
            fonts,
          },
        },
        transfer,
      );
    }

    if (signal) {
      const abortPromise = new Promise((_, reject) => {
        const onAbort = () => {
          for (const worker of workers) worker.terminate();
          reject(exportAbortError());
        };
        if (signal.aborted) onAbort();
        else signal.addEventListener('abort', onAbort, { once: true });
      });
      results = await Promise.race([Promise.all(jobs), abortPromise]);
    } else {
      results = await Promise.all(jobs);
    }
    throwIfAborted(signal);
    for (const worker of workers) worker.terminate();
    workers.length = 0;

    const ordered = results.slice().sort((left, right) => left.index - right.index);
    const reference = ordered[0]?.metadata?.decoderConfig;
    if (!reference) throw new Error('视频编码参数缺失');
    for (const result of ordered) {
      if (!decoderConfigsMatch(reference, result.metadata?.decoderConfig)) {
        throw new Error('分段编码参数不一致');
      }
    }

    sink = await createVideoOutputSink(exportId);
    const muxer = new Muxer({
      target: sink.target,
      video: { codec: muxerVideoCodec(encoderConfig), width, height },
      audio: includeAudio ? audioConfig : undefined,
      fastStart: false,
      firstTimestampBehavior: 'cross-track-offset',
    });
    let firstVideoChunk = true;
    for (const result of ordered) {
      for await (const record of readVideoSpool(result.file)) {
        throwIfAborted(signal);
        muxer.addVideoChunkRaw(
          record.data,
          record.type,
          record.timestamp,
          record.duration,
          firstVideoChunk ? result.metadata : undefined,
        );
        firstVideoChunk = false;
      }
    }
    if (includeAudio) {
      await addAudioToMuxer({
        muxer,
        audioTrack,
        audioTrak,
        audioCount,
        readSampleData,
        signal,
      });
    }
    throwIfAborted(signal);
    muxer.finalize();
    const blob = await sink.finish();
    keepOutput = true;
    const frameCount = ordered.reduce((sum, result) => sum + result.framesEncoded, 0);
    onProgress?.(frameCount, videoCount);
    return {
      blob,
      audioCopied: includeAudio,
      audioSkipped: Boolean(audioTrack && !includeAudio),
      frameCount,
      cleanup: sink.cleanup,
      parallelSegments: segmentCount,
      parallelMode: 'worker',
    };
  } catch (error) {
    if (signal?.aborted) throw exportAbortError();
    throw asVideoError(error, 'video-worker-export-error');
  } finally {
    for (const worker of workers) worker.terminate();
    if (sink && !keepOutput) {
      try {
        await sink.cleanup();
      } catch {
        /* ignore */
      }
    }
    await cleanupVideoSpools(exportId, segmentCount);
    if (logoCanvas) {
      logoCanvas.width = 0;
      logoCanvas.height = 0;
    }
    for (const source of patternCanvases) {
      source.canvas.width = 0;
      source.canvas.height = 0;
    }
  }
}

/**
 * Demux the MP4/MOV, decode every video sample, draw the configured watermark
 * through `renderFrame`, encode H.264/H.265, and copy the original audio track.
 */
export async function exportVideoWatermark({
  file,
  width,
  height,
  renderFrame,
  onProgress,
  quality = 0.9,
  videoCodec = 'h264',
  bitrate = 0,
  parallel = true,
  maxParallelSegments = 0,
  workerRender = null,
  signal = null,
}) {
  throwIfAborted(signal);
  if (typeof VideoDecoder === 'undefined' || typeof VideoEncoder === 'undefined') {
    throw new Error('当前环境不支持视频处理，请使用新版 Chrome 或 Edge');
  }
  let metadata = await parseMp4Metadata(file);
  if (!metadata) {
    // Fragmented/irregular MP4 fallback: full parse still exposes sample
    // offsets, but the normal path handles standard MP4/MOV without loading
    // the media payload into JavaScript heap.
    const arrayBuffer = await file.arrayBuffer();
    metadata = await parseMp4(arrayBuffer);
  }
  const { mp4, info } = metadata;
  const videoTrack = info.videoTracks?.[0] || (info.tracks || []).find((track) => track.type === 'video');
  const audioTrack = info.audioTracks?.[0] || (info.tracks || []).find((track) => track.type === 'audio');
  if (!videoTrack) throw new Error('这个文件里没有可用的视频轨道');
  const videoTrak = mp4.getTrackById(videoTrack.id);
  const audioTrak = audioTrack ? mp4.getTrackById(audioTrack.id) : null;
  const videoCount =
    Number(videoTrack.nb_samples) || Number(videoTrak?.samples?.length) || 0;
  if (!videoCount) throw new Error('没有读取到视频帧');
  const audioCount =
    Number(audioTrack?.nb_samples) || Number(audioTrak?.samples?.length) || 0;
  const readSampleData = async (sample) => {
    if (!sample || !Number.isFinite(Number(sample.offset)) || !Number.isFinite(Number(sample.size))) {
      return null;
    }
    const bytes = await file.slice(
      Number(sample.offset),
      Number(sample.offset) + Number(sample.size),
    ).arrayBuffer();
    return new Uint8Array(bytes);
  };
  const frameRate = sourceFrameRate(videoTrack);
  onProgress?.(0, videoCount);
  const rotation = trackRotation(videoTrack);
  const rotatedCanvas = document.createElement('canvas');
  const qualityValue = Math.min(1, Math.max(0.6, Number(quality) || 0.9));
  const requestedWidth = width;
  const requestedHeight = height;
  throwIfAborted(signal);
  const encoderTarget = await resolveEncoderTarget(
    width,
    height,
    qualityValue,
    frameRate,
    videoCodec,
    bitrate,
  );
  throwIfAborted(signal);
  const encoderConfig = encoderTarget.config;
  width = encoderTarget.width;
  height = encoderTarget.height;
  const outputInfo = {
    width,
    height,
    requestedWidth,
    requestedHeight,
    downscaled: width !== requestedWidth || height !== requestedHeight,
    requestedVideoCodec: encoderTarget.requestedVideoCodec,
    videoCodec: encoderTarget.videoCodec,
    codecFallback: encoderTarget.codecFallback,
  };
  const withOutputInfo = (result) => ({ ...result, ...outputInfo });
  const audioConfig = audioMuxerConfig(audioTrack);
  const includeAudio = Boolean(audioConfig && audioTrak && audioCount > 0);
  const exportId = `video-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  const decoderDescription = trackDescription(mp4, videoTrack);
  const decoderConfig = {
    codec: videoTrack.codec,
    codedWidth: Number(videoTrack.video?.width) || width,
    codedHeight: Number(videoTrack.video?.height) || height,
    ...(decoderDescription ? { description: decoderDescription } : {}),
  };
  try {
    const support = await VideoDecoder.isConfigSupported(decoderConfig);
    if (!support.supported) throw new Error('当前环境不支持这个视频的编码格式');
  } catch (error) {
    if (String(error?.message || '').includes('不支持')) throw error;
    throw new Error('当前环境无法解码这个视频');
  }
  const keyInterval = Math.max(1, Math.round(frameRate * 2));

  if (parallel) {
    if (workerRender) {
      try {
        const workerResult = await exportVideoWatermarkWorkers({
          file,
          width,
          height,
          onProgress,
          videoTrack,
          videoTrak,
          videoCount,
          rotation,
          frameRate,
          keyInterval,
          encoderConfig,
          decoderConfig,
          includeAudio,
          audioTrack,
          audioTrak,
          audioCount,
          audioConfig,
          exportId,
          readSampleData,
          workerRender,
          maxParallelSegments,
          signal,
        });
        if (workerResult) {
          if (signal?.aborted) {
            try {
              await workerResult.cleanup?.();
            } catch {
              /* ignore */
            }
            throw exportAbortError();
          }
          return withOutputInfo(workerResult);
        }
      } catch (error) {
        if (signal?.aborted) throw exportAbortError();
        // A Worker may be blocked by WebView policies or fail to allocate its
        // codecs. Try the lower-overhead main-thread segments before falling
        // all the way back to the sequential pipeline.
        console.warn('视频 Worker 并行导出不可用，尝试主线程分段导出', error);
        onProgress?.(0, videoCount);
      }
    }
    try {
      const parallelResult = await exportVideoWatermarkParallel({
        width,
        height,
        renderFrame,
        onProgress,
        videoTrack,
        videoTrak,
        videoCount,
        rotation,
        frameRate,
        keyInterval,
        encoderConfig,
        decoderConfig,
        includeAudio,
        audioTrack,
        audioTrak,
        audioCount,
        audioConfig,
        exportId,
        readSampleData,
        maxParallelSegments,
        signal,
      });
      if (parallelResult) {
        if (signal?.aborted) {
          try {
            await parallelResult.cleanup?.();
          } catch {
            /* ignore */
          }
          throw exportAbortError();
        }
        return withOutputInfo(parallelResult);
      }
    } catch (error) {
      if (signal?.aborted) throw exportAbortError();
      // Concurrent codec sessions can be unavailable on some devices. The
      // complete sequential pipeline below is the compatibility path.
      console.warn('并行视频导出不可用，已回退到单线程', error);
      onProgress?.(0, videoCount);
    }
  }

  throwIfAborted(signal);
  const sink = await createVideoOutputSink(exportId);
  let keepOutput = false;
  const muxer = new Muxer({
    target: sink.target,
    video: {
      codec: muxerVideoCodec(encoderConfig),
      width,
      height,
    },
    audio: includeAudio ? audioConfig : undefined,
    fastStart: false,
    firstTimestampBehavior: 'cross-track-offset',
  });

  let encoderError = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      if (signal?.aborted) {
        encoderError = encoderError || exportAbortError();
        return;
      }
      try {
        muxer.addVideoChunk(chunk, meta);
      } catch (error) {
        encoderError = error;
      }
    },
    error: (error) => {
      encoderError = error instanceof Error ? error : new Error(String(error || 'video-encode-error'));
    },
  });
  encoder.configure(encoderConfig);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  let framesEncoded = 0;
  const decoder = new VideoDecoder({
    output: (frame) => {
      if (encoderError || signal?.aborted) {
        if (signal?.aborted && !encoderError) encoderError = exportAbortError();
        frame.close();
        return;
      }
      try {
        const timestamp = Number(frame.timestamp) || 0;
        const duration =
          Number(frame.duration) ||
          Math.round(1_000_000 / Math.max(1, frameRate));
        const source = rotatedFrameSource(frame, rotatedCanvas, rotation);
        renderFrame(canvas, source, width, height);
        const outFrame = new VideoFrame(canvas, { timestamp, duration });
        encoder.encode(outFrame, { keyFrame: framesEncoded % keyInterval === 0 });
        outFrame.close();
        framesEncoded += 1;
        onProgress?.(framesEncoded, videoCount);
      } catch (error) {
        encoderError = error instanceof Error ? error : new Error(String(error || 'video-render-error'));
      } finally {
        frame.close();
      }
    },
    error: (error) => {
      encoderError = error instanceof Error ? error : new Error(String(error || 'video-decode-error'));
    },
  });
  decoder.configure(decoderConfig);

  try {
    const batchSize = 30;
    for (let index = 0; index < videoCount; index += 1) {
      throwIfAborted(signal);
      if (encoderError) throw encoderError;
      const sample = videoTrak.samples[index];
      const data = await readSampleData(sample);
      if (!data) throw new Error('读取视频帧失败');
      const timescale = Number(videoTrack.timescale) || 1;
      const timestamp = Math.round((Number(sample.cts ?? sample.dts) || 0) / timescale * 1_000_000);
      const duration = Math.round((Number(sample.duration) || 1) / timescale * 1_000_000);
      decoder.decode(
        new EncodedVideoChunk({
          type: sample.is_sync ? 'key' : 'delta',
          timestamp,
          duration,
          data,
        }),
      );
      if ((index + 1) % batchSize === 0) {
        // Do NOT flush here: WebCodecs requires a key frame after flush(), and
        // an arbitrary batch boundary usually lands on a normal inter frame.
        // Throttle by queue size instead; flush once after all samples are fed.
        await waitForDecoderQueue(decoder, 8);
        throwIfAborted(signal);
        if (encoderError) throw encoderError;
      }
    }
    throwIfAborted(signal);
    await decoder.flush();
    throwIfAborted(signal);
    if (encoderError) throw encoderError;
    await encoder.flush();
    throwIfAborted(signal);
    if (encoderError) throw encoderError;
    if (!framesEncoded) throw new Error('没有生成可导出的视频帧');

    if (includeAudio) {
      await addAudioToMuxer({
        muxer,
        audioTrack,
        audioTrak,
        audioCount,
        readSampleData,
        signal,
      });
    }
    throwIfAborted(signal);
    muxer.finalize();
    const blob = await sink.finish();
    keepOutput = true;
    return withOutputInfo({
      blob,
      audioCopied: includeAudio,
      audioSkipped: Boolean(audioTrack && !includeAudio),
      frameCount: framesEncoded,
      cleanup: sink.cleanup,
    });
  } finally {
    try {
      decoder.close();
    } catch {
      /* ignore */
    }
    try {
      encoder.close();
    } catch {
      /* ignore */
    }
    canvas.width = 0;
    canvas.height = 0;
    rotatedCanvas.width = 0;
    rotatedCanvas.height = 0;
    if (!keepOutput) await sink.cleanup();
  }
}
