import { openVideoSpool } from './video-spool.js';
import { paintToCanvas } from './renderer.js';

function asError(error, fallback) {
  return error instanceof Error ? error : new Error(String(error || fallback));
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

async function addWorkerFont(family, source, revoke) {
  if (typeof FontFace === 'undefined' || !self.fonts) {
    throw new Error('当前环境不支持在后台线程加载字体');
  }
  const escaped = String(source).replace(/["\\]/g, '\\$&');
  const face = new FontFace(family, `url("${escaped}")`);
  await face.load();
  self.fonts.add(face);
  if (revoke) URL.revokeObjectURL(source);
}

async function prepareRenderAssets(render) {
  const fonts = render?.fonts || {};
  const jobs = [];
  for (const font of fonts.builtin || []) {
    if (font?.family && font?.url) {
      jobs.push(addWorkerFont(font.family, font.url, false));
    }
  }
  for (const font of fonts.userFonts || []) {
    if (font?.family && font?.blob) {
      const url = URL.createObjectURL(font.blob);
      jobs.push(addWorkerFont(font.family, url, true));
    }
  }
  if (jobs.length) await Promise.all(jobs);

  const config = { ...(render?.config || {}) };
  const patternMap = new Map();
  for (const pattern of render?.patterns || []) {
    if (pattern?.id && pattern?.img) {
      patternMap.set(pattern.id, {
        img: pattern.img,
        aspect: Number(pattern.aspect) || 1,
      });
    }
  }
  config._patternImages = patternMap;
  return {
    meta: render?.meta || {},
    config,
    logo: render?.logo || null,
  };
}

async function runSegment(data) {
  const {
    exportId,
    segmentIndex,
    samples,
    decoderConfig,
    encoderConfig,
    keyInterval,
    frameRate,
    rotation,
    width,
    height,
    render,
  } = data;

  let spool = null;
  let decoder = null;
  let encoder = null;
  let failure = null;
  let chunkMetadata = null;
  let framesEncoded = 0;
  let lastProgress = 0;
  let sceneCanvas = null;
  let targetCanvas = null;
  let targetContext = null;
  let rotatedCanvas = null;
  const noteFailure = (error, fallback) => {
    if (!failure) failure = asError(error, fallback);
  };

  try {
    if (typeof self.OffscreenCanvas !== 'function') {
      throw new Error('当前环境不支持后台画布');
    }
    const assets = await prepareRenderAssets(render);
    spool = await openVideoSpool(exportId, segmentIndex);
    sceneCanvas = new OffscreenCanvas(1, 1);
    targetCanvas = new OffscreenCanvas(width, height);
    targetContext = targetCanvas.getContext('2d', { alpha: false });
    rotatedCanvas = new OffscreenCanvas(1, 1);

    encoder = new VideoEncoder({
      output: (chunk, metadata) => {
        if (failure) return;
        try {
          if (!chunkMetadata && metadata?.decoderConfig) chunkMetadata = metadata;
          spool.enqueue(chunk);
        } catch (error) {
          noteFailure(error, 'video-encode-spool-error');
        }
      },
      error: (error) => noteFailure(error, 'video-encode-error'),
    });
    encoder.configure(encoderConfig);

    decoder = new VideoDecoder({
      output: (frame) => {
        if (failure) {
          frame.close();
          return;
        }
        try {
          const timestamp = Number(frame.timestamp) || 0;
          const duration =
            Number(frame.duration) ||
            Math.round(1_000_000 / Math.max(1, frameRate));
          const source = rotatedFrameSource(frame, rotatedCanvas, rotation);
          paintToCanvas(sceneCanvas, source, assets.meta, assets.config, assets.logo);
          if (targetCanvas.width !== width || targetCanvas.height !== height) {
            targetCanvas.width = width;
            targetCanvas.height = height;
            targetContext = targetCanvas.getContext('2d', { alpha: false });
          }
          targetContext.setTransform(1, 0, 0, 1, 0, 0);
          targetContext.fillStyle = '#000000';
          targetContext.fillRect(0, 0, width, height);
          targetContext.drawImage(sceneCanvas, 0, 0);
          const outFrame = new VideoFrame(targetCanvas, { timestamp, duration });
          encoder.encode(outFrame, {
            keyFrame: framesEncoded % keyInterval === 0,
          });
          outFrame.close();
          framesEncoded += 1;
          if (framesEncoded - lastProgress >= 5) {
            lastProgress = framesEncoded;
            self.postMessage({ type: 'progress', frames: framesEncoded });
          }
        } catch (error) {
          noteFailure(error, 'video-render-error');
        } finally {
          frame.close();
        }
      },
      error: (error) => noteFailure(error, 'video-decode-error'),
    });
    decoder.configure(decoderConfig);

    for (let index = 0; index < samples.length; index += 1) {
      if (failure) throw failure;
      const sample = samples[index];
      const bytes = await fetchFileSample(data.file, sample);
      if (!bytes) throw new Error('读取视频帧失败');
      decoder.decode(
        new EncodedVideoChunk({
          type: sample.sync ? 'key' : 'delta',
          timestamp: sample.timestamp,
          duration: sample.duration,
          data: bytes,
        }),
      );
      // Bound decoder, encoder and OPFS queues independently. Large videos
      // must not build a multi-frame backlog per Worker.
      if (decoder.decodeQueueSize > 6) await waitForDecoderQueue(decoder, 6);
      if (encoder.encodeQueueSize > 6) await waitForEncoderQueue(encoder, 6);
      if (spool.pending > 20) await spool.waitForBacklog(20);
      if (failure) throw failure;
    }
    await decoder.flush();
    if (failure) throw failure;
    await encoder.flush();
    if (failure) throw failure;
    if (!framesEncoded) throw new Error('分段没有生成视频帧');
    if (!chunkMetadata) throw new Error('分段编码器没有返回参数集');
    const file = await spool.finish();
    self.postMessage({
      type: 'done',
      index: segmentIndex,
      framesEncoded,
      metadata: chunkMetadata,
      file,
    });
  } catch (error) {
    const failureError = failure || asError(error, 'video-segment-error');
    try {
      await spool?.abort();
    } catch {
      /* ignore */
    }
    self.postMessage({
      type: 'error',
      index: segmentIndex,
      message: failureError.message || String(failureError),
    });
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
    try {
      sceneCanvas?.width && (sceneCanvas.width = 0);
      targetCanvas?.width && (targetCanvas.width = 0);
    } catch {
      /* ignore */
    }
  }
}

async function fetchFileSample(file, sample) {
  if (
    !file ||
    !sample ||
    !Number.isFinite(Number(sample.offset)) ||
    !Number.isFinite(Number(sample.size))
  ) {
    return null;
  }
  const bytes = await file
    .slice(Number(sample.offset), Number(sample.offset) + Number(sample.size))
    .arrayBuffer();
  return new Uint8Array(bytes);
}

self.onmessage = (event) => {
  const data = event.data;
  if (!data || data.type !== 'run') return;
  void runSegment(data);
};
