import MP4Box from 'mp4box';
import {
  clearVideoBlocks,
  getVideoBlock,
  getVideoBlocks,
  putVideoBlock,
} from './storage.js';
import { Muxer, ArrayBufferTarget, StreamTarget, FileSystemWritableFileStreamTarget } from 'mp4-muxer';

const VIDEO_EXT = /\.(mp4|m4v|mov)$/i;
const VIDEO_MIME = /^video\/(mp4|quicktime|x-m4v)$/i;

export function isVideoFile(file) {
  return (
    VIDEO_MIME.test(String(file?.type || '').toLowerCase()) ||
    VIDEO_EXT.test(String(file?.name || ''))
  );
}

function waitForVideoEvent(video, eventName, includeError = true) {
  return new Promise((resolve, reject) => {
    const done = () => {
      cleanup();
      resolve();
    };
    const fail = () => {
      cleanup();
      reject(new Error('video-error'));
    };
    const cleanup = () => {
      video.removeEventListener(eventName, done);
      if (includeError) video.removeEventListener('error', fail);
    };
    video.addEventListener(eventName, done, { once: true });
    if (includeError) video.addEventListener('error', fail, { once: true });
  });
}

function canvasToBlob(canvas, mime, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('encode-error'))),
      mime,
      quality,
    );
  });
}

/**
 * Decode only the first frame of a video. The workspace never previews the
 * whole clip, so this is the only video frame loaded by the editor.
 */
export async function decodeVideoPreview(file, { withPreview = false, maxEdge = 2048 } = {}) {
  if (typeof document === 'undefined') throw new Error('video-preview-unavailable');
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.preload = 'auto';
  video.muted = true;
  video.playsInline = true;
  video.src = url;
  try {
    await waitForVideoEvent(video, 'loadedmetadata');
    if (!video.videoWidth || !video.videoHeight) throw new Error('video-error');
    if (video.readyState < 2) await waitForVideoEvent(video, 'loadeddata');
    // Some browsers only paint a frame after an explicit seek.
    if (video.currentTime === 0) {
      try {
        video.currentTime = 0.001;
        await waitForVideoEvent(video, 'seeked');
      } catch {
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
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.drawImage(video, 0, 0, drawW, drawH);

    let drawable;
    if (typeof createImageBitmap === 'function') {
      drawable = await createImageBitmap(canvas);
    } else {
      drawable = canvas;
    }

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

async function chooseEncoderConfig(width, height, bitrate, frameRate) {
  if (typeof VideoEncoder === 'undefined') {
    throw new Error('当前环境不支持视频编码，请使用新版 Chrome 或 Edge');
  }
  const maxDim = Math.max(width, height);
  const candidates = maxDim > 1920 || width * height > 1920 * 1080
    ? ['avc1.640033', 'avc1.640028', 'avc1.4d0028', 'avc1.42001f']
    : ['avc1.640028', 'avc1.4d0028', 'avc1.42001f'];
  for (const codec of candidates) {
    const config = {
      codec,
      width,
      height,
      bitrate,
      framerate: Math.max(1, Math.round(frameRate)),
    };
    try {
      const support = await VideoEncoder.isConfigSupported(config);
      if (support.supported) return config;
    } catch {
      /* Try the next level/profile. */
    }
  }
  throw new Error('当前环境不支持 H.264 视频编码，无法导出视频');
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
      const name = `luokuan-video-${exportId}.mp4`;
      const handle = await dir.getFileHandle(name, { create: true });
      const writable = await handle.createWritable();
      return {
        target: new FileSystemWritableFileStreamTarget(writable),
        async finish() {
          await writable.close();
          return handle.getFile();
        },
        async cleanup() {
          try {
            await dir.removeEntry(name);
          } catch {
            /* ignore */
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
 * Demux the MP4/MOV, decode every video sample, draw the configured watermark
 * through `renderFrame`, encode H.264, and copy the original audio track.
 */
export async function exportVideoWatermark({
  file,
  width,
  height,
  renderFrame,
  onProgress,
  quality = 0.9,
}) {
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
  const bitrate = Math.min(
    30_000_000,
    Math.max(1_500_000, Math.round(width * height * frameRate * 0.12 * (0.6 + qualityValue * 0.8))),
  );
  const encoderConfig = await chooseEncoderConfig(width, height, bitrate, frameRate);
  const audioConfig = audioMuxerConfig(audioTrack);
  const includeAudio = Boolean(audioConfig && audioTrak && audioCount > 0);
  const exportId = `video-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const sink = await createVideoOutputSink(exportId);
  let keepOutput = false;
  const muxer = new Muxer({
    target: sink.target,
    video: {
      codec: 'avc',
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

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  let framesEncoded = 0;
  const keyInterval = Math.max(1, Math.round(frameRate * 2));
  const decoder = new VideoDecoder({
    output: (frame) => {
      if (encoderError) {
        frame.close();
        return;
      }
      try {
        const timestamp = Number(frame.timestamp) || 0;
        const duration =
          Number(frame.duration) ||
          Math.round(1_000_000 / Math.max(1, frameRate));
        const source = rotatedFrameSource(frame, rotatedCanvas, rotation);
        renderFrame(canvas, source);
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
        if (encoderError) throw encoderError;
      }
    }
    await decoder.flush();
    if (encoderError) throw encoderError;
    await encoder.flush();
    if (encoderError) throw encoderError;
    if (!framesEncoded) throw new Error('没有生成可导出的视频帧');

    if (includeAudio) {
      const audioTimescale = Number(audioTrack.timescale) || 1;
      for (let index = 0; index < audioCount; index += 1) {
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
    muxer.finalize();
    const blob = await sink.finish();
    keepOutput = true;
    return {
      blob,
      audioCopied: includeAudio,
      audioSkipped: Boolean(audioTrack && !includeAudio),
      frameCount: framesEncoded,
      cleanup: sink.cleanup,
    };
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
