/**
 * A ZIP archive writer in ~150 lines, using nothing but `node:zlib`.
 *
 * The engine has no dependencies and the export path does not get to be the
 * exception, so `archiver` and `jszip` are out. What is left is the format
 * itself, which is small: a local header per file, a central directory, an
 * end-of-central-directory record.
 *
 * Two properties matter more than speed here:
 *
 *   Determinism — the same prototype must produce a byte-identical zip. That
 *   rules out the usual `new Date()` in the modification-time field, so every
 *   entry is stamped 1980-01-01 (the zero point of the DOS time format) and
 *   entries are emitted in sorted path order.
 *
 *   Correctness — the archive has to open in Explorer, Finder, `unzip`, and
 *   whatever the founder's machine has. That means UTF-8 filenames flagged
 *   properly (bit 11), forward slashes, and real CRC-32s.
 */

import { deflateRawSync } from 'node:zlib';

const LOCAL_SIG = 0x04034b50;
const CENTRAL_SIG = 0x02014b50;
const EOCD_SIG = 0x06054b50;

// 1980-01-01 00:00:00 in DOS date/time. The earliest value the format can hold,
// and the only one that keeps the archive reproducible.
const DOS_TIME = 0;
const DOS_DATE = 0x0021;

// Unix `0100644` (regular file, rw-r--r--) in the high 16 bits, which is where
// the "version made by = UNIX" convention puts the mode.
// `<< 16` overflows into a negative int32 in JS, hence the unsigned shift back.
const FILE_MODE = (0o100644 << 16) >>> 0;
const DIR_MODE = (((0o040755 << 16) >>> 0) | 0x10) >>> 0; // 0x10 = MS-DOS directory bit

const METHOD_STORE = 0;
const METHOD_DEFLATE = 8;

/* ------------------------------------------------------------------ crc32 */

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c;
  }
  return table;
})();

export function crc32(buffer) {
  let crc = -1;
  for (let i = 0; i < buffer.length; i++) crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ -1) >>> 0;
}

/* ----------------------------------------------------------------- writer */

export class ZipWriter {
  constructor() {
    /** @type {Map<string, {data: Buffer, dir: boolean}>} */
    this.entries = new Map();
  }

  /**
   * @param {string} path  forward-slash path relative to the archive root
   * @param {string|Buffer} content
   */
  add(path, content) {
    const clean = normalizePath(path);
    if (!clean) throw new Error('ZipWriter: entry path cannot be empty.');
    const data = Buffer.isBuffer(content) ? content : Buffer.from(String(content ?? ''), 'utf8');
    this.entries.set(clean, { data, dir: false });
    return this;
  }

  /** Explicit directory entry. Only needed for directories with no files. */
  addDirectory(path) {
    const clean = normalizePath(path).replace(/\/*$/, '/');
    if (clean === '/') return this;
    this.entries.set(clean, { data: Buffer.alloc(0), dir: true });
    return this;
  }

  /** @param {Record<string, string|Buffer>} files */
  addAll(files) {
    for (const [path, content] of Object.entries(files)) this.add(path, content);
    return this;
  }

  get size() {
    return this.entries.size;
  }

  /**
   * @param {object} [options]
   * @param {number} [options.level=9]  zlib level; 0 stores without compressing
   * @returns {Buffer} the complete archive
   */
  toBuffer(options = {}) {
    const level = options.level ?? 9;
    const names = [...this.entries.keys()].sort(); // sorted => reproducible
    const chunks = [];
    const central = [];
    let offset = 0;

    for (const name of names) {
      const { data, dir } = this.entries.get(name);
      const nameBuf = Buffer.from(name, 'utf8');

      // Deflate only when it actually wins. Tiny files and already-dense bytes
      // get bigger under deflate, and a stored entry is one less thing to go
      // wrong in an old unzip implementation.
      let method = METHOD_STORE;
      let payload = data;
      if (!dir && level > 0 && data.length > 64) {
        const deflated = deflateRawSync(data, { level });
        if (deflated.length < data.length) {
          method = METHOD_DEFLATE;
          payload = deflated;
        }
      }

      const crc = dir ? 0 : crc32(data);
      const local = Buffer.alloc(30);
      local.writeUInt32LE(LOCAL_SIG, 0);
      local.writeUInt16LE(20, 4); // version needed: 2.0
      local.writeUInt16LE(0x0800, 6); // flags: bit 11 = filename is UTF-8
      local.writeUInt16LE(method, 8);
      local.writeUInt16LE(DOS_TIME, 10);
      local.writeUInt16LE(DOS_DATE, 12);
      local.writeUInt32LE(crc, 14);
      local.writeUInt32LE(payload.length, 18);
      local.writeUInt32LE(data.length, 22);
      local.writeUInt16LE(nameBuf.length, 26);
      local.writeUInt16LE(0, 28); // no extra field

      chunks.push(local, nameBuf, payload);

      const dirEntry = Buffer.alloc(46);
      dirEntry.writeUInt32LE(CENTRAL_SIG, 0);
      dirEntry.writeUInt16LE(0x031e, 4); // made by: UNIX (3), zip 3.0
      dirEntry.writeUInt16LE(20, 6);
      dirEntry.writeUInt16LE(0x0800, 8);
      dirEntry.writeUInt16LE(method, 10);
      dirEntry.writeUInt16LE(DOS_TIME, 12);
      dirEntry.writeUInt16LE(DOS_DATE, 14);
      dirEntry.writeUInt32LE(crc, 16);
      dirEntry.writeUInt32LE(payload.length, 20);
      dirEntry.writeUInt32LE(data.length, 24);
      dirEntry.writeUInt16LE(nameBuf.length, 28);
      dirEntry.writeUInt16LE(0, 30); // extra len
      dirEntry.writeUInt16LE(0, 32); // comment len
      dirEntry.writeUInt16LE(0, 34); // disk number
      dirEntry.writeUInt16LE(0, 36); // internal attrs
      dirEntry.writeUInt32LE(dir ? DIR_MODE : FILE_MODE, 38);
      dirEntry.writeUInt32LE(offset, 42);

      central.push(dirEntry, nameBuf);
      offset += local.length + nameBuf.length + payload.length;
    }

    const centralBuf = Buffer.concat(central);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(EOCD_SIG, 0);
    eocd.writeUInt16LE(0, 4); // this disk
    eocd.writeUInt16LE(0, 6); // disk with central directory
    eocd.writeUInt16LE(names.length, 8);
    eocd.writeUInt16LE(names.length, 10);
    eocd.writeUInt32LE(centralBuf.length, 12);
    eocd.writeUInt32LE(offset, 16);
    eocd.writeUInt16LE(0, 20); // no archive comment

    return Buffer.concat([...chunks, centralBuf, eocd]);
  }
}

function normalizePath(path) {
  return String(path)
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/\/{2,}/g, '/')
    .split('/')
    .filter((part) => part !== '' && part !== '.' && part !== '..')
    .join('/');
}

/** Convenience: `{ 'a/b.txt': '...' } -> Buffer`. */
export function zipFiles(files, options) {
  return new ZipWriter().addAll(files).toBuffer(options);
}
