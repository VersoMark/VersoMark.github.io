const SPOOL_PREFIX = 'versomark-video-segment-';
const CHUNK_HEADER_SIZE = 21;

function spoolFileName(exportId, segmentIndex) {
  return `${SPOOL_PREFIX}${exportId}-${String(segmentIndex).padStart(3, '0')}.bin`;
}

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

/**
 * A write queue for one encoded segment. Encoded chunks can arrive faster than
 * OPFS accepts writes, so the queue is bounded by the exporter before it feeds
 * more decoded frames. The compiler output never accumulates in JS memory.
 */
export class VideoChunkSpool {
  constructor(root, name, handle, writable) {
    this.root = root;
    this.name = name;
    this.handle = handle;
    this.writable = writable;
    this.queue = Promise.resolve();
    this.pending = 0;
    this.error = null;
    this.closed = false;
  }

  enqueue(chunk) {
    if (this.error) throw this.error;
    if (this.closed) throw new Error('分段临时文件已关闭');
    const data = new Uint8Array(chunk.byteLength);
    chunk.copyTo(data);
    const record = new Uint8Array(CHUNK_HEADER_SIZE + data.byteLength);
    const view = new DataView(record.buffer, record.byteOffset, CHUNK_HEADER_SIZE);
    view.setUint32(0, data.byteLength, true);
    view.setUint8(4, chunk.type === 'key' ? 1 : 0);
    view.setFloat64(5, Number(chunk.timestamp) || 0, true);
    view.setFloat64(13, Number(chunk.duration) || 0, true);
    record.set(data, CHUNK_HEADER_SIZE);
    this.pending += 1;
    this.queue = this.queue
      .then(() => this.writable.write(record))
      .catch((error) => {
        this.error = error instanceof Error ? error : new Error(String(error || 'segment-spool-error'));
      })
      .finally(() => {
        this.pending -= 1;
      });
  }

  async waitForBacklog(maxPending = 24) {
    while (!this.error && this.pending > maxPending) {
      await wait(8);
    }
    if (this.error) throw this.error;
  }

  async finish() {
    await this.queue;
    if (this.error) throw this.error;
    if (!this.closed) {
      await this.writable.close();
      this.closed = true;
    }
    return this.handle.getFile();
  }

  async abort() {
    try {
      await this.queue;
    } catch {
      /* ignore */
    }
    try {
      if (!this.closed) {
        await this.writable.abort();
        this.closed = true;
      }
    } catch {
      /* ignore */
    }
    await this.remove();
  }

  async remove() {
    try {
      await this.root.removeEntry(this.name);
    } catch {
      /* ignore */
    }
  }
}

export async function openVideoSpool(exportId, segmentIndex) {
  if (
    typeof navigator === 'undefined' ||
    !navigator.storage ||
    typeof navigator.storage.getDirectory !== 'function'
  ) {
    throw new Error('当前浏览器不支持分段临时存储');
  }
  const root = await navigator.storage.getDirectory();
  const name = spoolFileName(exportId, segmentIndex);
  const handle = await root.getFileHandle(name, { create: true });
  const writable = await handle.createWritable();
  return new VideoChunkSpool(root, name, handle, writable);
}

export async function cleanupVideoSpools(exportId, segmentCount) {
  try {
    const root = await navigator.storage.getDirectory();
    for (let index = 0; index < segmentCount; index += 1) {
      try {
        await root.removeEntry(spoolFileName(exportId, index));
      } catch {
        /* A segment that was never created needs no cleanup. */
      }
    }
  } catch {
    /* Cleanup must not hide the export result. */
  }
}

class RecordReader {
  constructor(file) {
    this.reader = file.stream().getReader();
    this.buffer = new Uint8Array(0);
    this.offset = 0;
    this.done = false;
  }

  async ensure(length) {
    while (this.buffer.byteLength - this.offset < length) {
      if (this.done) return false;
      const { done, value } = await this.reader.read();
      if (done) {
        this.done = true;
        return false;
      }
      const remaining = this.buffer.byteLength - this.offset;
      if (remaining === 0) {
        this.buffer = value;
        this.offset = 0;
      } else {
        const merged = new Uint8Array(remaining + value.byteLength);
        merged.set(this.buffer.subarray(this.offset), 0);
        merged.set(value, remaining);
        this.buffer = merged;
        this.offset = 0;
      }
    }
    return true;
  }

  async next() {
    if (!(await this.ensure(CHUNK_HEADER_SIZE))) {
      if (this.buffer.byteLength - this.offset > 0) {
        throw new Error('分段编码文件不完整');
      }
      return null;
    }
    const view = new DataView(
      this.buffer.buffer,
      this.buffer.byteOffset + this.offset,
      CHUNK_HEADER_SIZE,
    );
    const dataLength = view.getUint32(0, true);
    const type = view.getUint8(4) === 1 ? 'key' : 'delta';
    const timestamp = view.getFloat64(5, true);
    const duration = view.getFloat64(13, true);
    const totalLength = CHUNK_HEADER_SIZE + dataLength;
    if (!(await this.ensure(totalLength))) {
      throw new Error('分段编码文件不完整');
    }
    const data = this.buffer.slice(
      this.offset + CHUNK_HEADER_SIZE,
      this.offset + totalLength,
    );
    this.offset += totalLength;
    if (this.offset === this.buffer.byteLength) {
      this.buffer = new Uint8Array(0);
      this.offset = 0;
    } else if (this.offset > 1024 * 1024) {
      this.buffer = this.buffer.slice(this.offset);
      this.offset = 0;
    }
    return { data, type, timestamp, duration };
  }

  release() {
    try {
      this.reader.releaseLock();
    } catch {
      /* ignore */
    }
  }
}

export async function* readVideoSpool(file) {
  const reader = new RecordReader(file);
  try {
    while (true) {
      const record = await reader.next();
      if (!record) break;
      yield record;
    }
  } finally {
    reader.release();
  }
}
