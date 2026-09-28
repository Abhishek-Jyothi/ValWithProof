/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — the attachment store.

   Founders and mentors send each other pitch decks, validation reports,
   screenshots and signed documents. Three different conversations in this
   product needed to carry them — the inbox, the meeting room, and support —
   and each of the three was one `<input type="file">` away from inventing its
   own answer. This is the one answer.

   ── why the bytes are not in the JSON ─────────────────────────────────────

   `data/meetings.json` already holds files as data URLs, capped at 3 MB and
   30 per meeting. That works because a meeting is short-lived and the cap is
   small. An inbox is not: one thread can run for a year, and a 4 MB deck
   inlined into `threads.json` is re-read, re-parsed and re-serialised on
   every poll by every participant — the whole file, to add one line of chat.
   A store that gets slower the more it is used is a store that stops being
   used.

   So the record keeps a reference and the bytes go beside it:

     data/uploads/<id>            the bytes, exactly as uploaded
     data/uploads/_index.json     id → { name, type, size, at, by, sha }

   The message holds `{ id, name, type, size }`. Reading a thread costs the
   same whether or not anybody sent a 20 MB PDF.

   ── who may download one ─────────────────────────────────────────────────

   A file id is not a capability. `GET /api/files/:id` does not check that the
   id exists and hand it over — it asks the caller's session whether it is a
   party to a conversation that references that id, and 404s otherwise. That
   is deliberately the same answer for "no such file" and "not yours", because
   telling the two apart lets someone enumerate what other people sent.

   ── what may be uploaded ─────────────────────────────────────────────────

   An allowlist of types, checked against the file's actual leading bytes and
   not only against the type the browser claimed. A `.pdf` that starts with
   `<?xml` and a `<script>` is not a PDF, and the difference matters because
   these are served back over the product's own origin.

   HTML and SVG are refused outright: both are documents that can carry
   script, and no amount of Content-Disposition makes serving one from your
   own origin a good idea. Everything that is not an inline-previewable image
   is sent as an attachment with `Content-Disposition: attachment`, a nosniff
   header and a locked-down CSP, so a browser downloads it rather than
   deciding for itself what to run.
   ───────────────────────────────────────────────────────────────────────── */

import {
  createReadStream, existsSync, mkdirSync, readFileSync,
  renameSync, statSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { DATA_DIR } from './config.js';

const DIR = join(DATA_DIR, 'uploads');
const INDEX = join(DIR, '_index.json');

/* ── limits ───────────────────────────────────────────────────────────────
   Two ceilings rather than one. A photograph and a board deck are different
   things: 25 MB is a reasonable deck and an absurd screenshot, and a single
   limit generous enough for the first is generous enough to paste a video
   frame-by-frame into a chat. */
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_DOC_BYTES = 25 * 1024 * 1024;
/* Per message, so one drag-and-drop of a folder cannot become 40 uploads. */
export const MAX_PER_MESSAGE = 6;

/**
 * The allowlist.
 *
 * `magic` is what the file must actually begin with. Office formats are all
 * ZIP containers, so they share `PK\x03\x04`; the legacy .doc/.ppt/.xls
 * formats share the OLE2 header. That is as specific as sniffing gets without
 * parsing the container, and it is enough to reject the case that matters —
 * a text file with a script in it wearing a document's extension.
 *
 * `inline: true` means the browser may render it in place. Only raster images
 * qualify. Never SVG.
 */
const TYPES = {
  'image/jpeg': { ext: 'jpg', kind: 'image', inline: true, magic: [[0xff, 0xd8, 0xff]] },
  'image/png': { ext: 'png', kind: 'image', inline: true, magic: [[0x89, 0x50, 0x4e, 0x47]] },
  'image/gif': { ext: 'gif', kind: 'image', inline: true, magic: [[0x47, 0x49, 0x46, 0x38]] },
  'image/webp': { ext: 'webp', kind: 'image', inline: true, magic: [[0x52, 0x49, 0x46, 0x46]] },
  'application/pdf': { ext: 'pdf', kind: 'pdf', magic: [[0x25, 0x50, 0x44, 0x46]] },

  'application/vnd.openxmlformats-officedocument.presentationml.presentation':
    { ext: 'pptx', kind: 'slides', magic: [[0x50, 0x4b, 0x03, 0x04]] },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
    { ext: 'docx', kind: 'doc', magic: [[0x50, 0x4b, 0x03, 0x04]] },
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
    { ext: 'xlsx', kind: 'sheet', magic: [[0x50, 0x4b, 0x03, 0x04]] },

  'application/vnd.ms-powerpoint':
    { ext: 'ppt', kind: 'slides', magic: [[0xd0, 0xcf, 0x11, 0xe0]] },
  'application/msword':
    { ext: 'doc', kind: 'doc', magic: [[0xd0, 0xcf, 0x11, 0xe0]] },
  'application/vnd.ms-excel':
    { ext: 'xls', kind: 'sheet', magic: [[0xd0, 0xcf, 0x11, 0xe0]] },

  /* Plain text has no magic number — there is nothing a .txt or .csv must
     begin with. They are allowed because a founder pasting a log or a metrics
     export is a real thing, and they are safe for the same reason they have
     no signature: served as an attachment, text/plain runs nothing. */
  'text/plain': { ext: 'txt', kind: 'text', magic: null },
  'text/csv': { ext: 'csv', kind: 'text', magic: null },
  'text/markdown': { ext: 'md', kind: 'text', magic: null },
  'application/zip': { ext: 'zip', kind: 'archive', magic: [[0x50, 0x4b, 0x03, 0x04]] },
};

export const ACCEPT_ATTR = [
  'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf',
  '.ppt', '.pptx', '.doc', '.docx', '.xls', '.xlsx', '.txt', '.csv', '.md', '.zip',
].join(',');

export const kindOf = (type) => TYPES[type]?.kind ?? 'file';
export const isInline = (type) => Boolean(TYPES[type]?.inline);

/* ── the index ────────────────────────────────────────────────────────────
   Metadata only. Small enough to hold in memory and rewrite whole, which is
   what lets the write be atomic — a temp file and a rename, so a crash
   halfway through leaves the previous index rather than half of a new one. */
let index = Object.create(null);
try {
  if (existsSync(INDEX)) {
    const parsed = JSON.parse(readFileSync(INDEX, 'utf8'));
    if (parsed && typeof parsed === 'object') index = { ...parsed };
  }
} catch (err) {
  console.log(`  data/uploads/_index.json could not be read (${err.message}) — starting empty.`);
}

let saveTimer = null;
function saveIndex() {
  /* Coalesced: six attachments on one message is one write, not six. */
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      mkdirSync(DIR, { recursive: true });
      const tmp = `${INDEX}.${randomBytes(4).toString('hex')}.tmp`;
      writeFileSync(tmp, `${JSON.stringify(index, null, 2)}\n`);
      renameSync(tmp, INDEX);
    } catch (err) {
      console.log(`  Could not write the attachment index: ${err.message}`);
    }
  }, 40);
  if (saveTimer.unref) saveTimer.unref();
}

/* ── names ────────────────────────────────────────────────────────────────
   The filename is shown in two portals and offered to a browser as a download
   name. Path separators, control characters and leading dots all come out;
   what is left is a label, and the id is what addresses the bytes. */
function safeName(raw, ext) {
  let n = String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[\\/]/g, '-')
    .replace(/^\.+/, '')
    .trim()
    .slice(0, 120);
  if (!n) n = `attachment.${ext}`;
  if (!/\.[a-z0-9]{1,8}$/i.test(n)) n += `.${ext}`;
  return n;
}

function looksRight(buf, spec) {
  if (!spec.magic) return true;
  return spec.magic.some((sig) => sig.every((b, i) => buf[i] === b));
}

/**
 * Store one attachment.
 *
 * Takes what a JSON body can carry — a data URL — because that is what the
 * three chats already post and adding a multipart parser to a `node:http`
 * server for one field is a dependency and a second code path. The cost is
 * base64's 33% inflation on the wire, which is why the browser side downscales
 * images before it ever gets here.
 *
 * Returns `{ ok: true, file }` or `{ ok: false, error }` — a thrown exception
 * for "that file is too big" would make every caller wrap it, and this is an
 * expected outcome rather than a fault.
 */
/**
 * Validate an upload without storing it — the same type allowlist, size caps
 * and leading-bytes check as put(). For callers that keep the bytes somewhere
 * other than data/uploads (the success tracker keeps proofs in the durable
 * store, because data/uploads does not survive a redeploy on a disk-less host).
 */
export function inspect({ dataUrl, name, maxBytes = null }) {
  const m = /^data:([a-zA-Z0-9!#$&^_.+-]+\/[a-zA-Z0-9!#$&^_.+-]+);base64,([\s\S]+)$/.exec(String(dataUrl ?? ''));
  if (!m) return { ok: false, error: 'that attachment was not readable' };
  const type = m[1].toLowerCase();
  const spec = TYPES[type];
  if (!spec) return { ok: false, error: `${type} files cannot be attached — images, PDF, Office documents, text and zip only` };
  let buf;
  try { buf = Buffer.from(m[2], 'base64'); } catch { return { ok: false, error: 'that attachment was not readable' }; }
  if (!buf.length) return { ok: false, error: 'that file is empty' };
  const cap = Math.min(maxBytes ?? Infinity, spec.kind === 'image' ? MAX_IMAGE_BYTES : MAX_DOC_BYTES);
  if (buf.length > cap) return { ok: false, error: `that file is ${mb(buf.length)} — the limit is ${mb(cap)}` };
  if (!looksRight(buf, spec)) return { ok: false, error: `that file is not really a ${spec.ext.toUpperCase()} — its contents do not match its type` };
  return { ok: true, type, kind: spec.kind, name: safeName(name, spec.ext), size: buf.length, buf };
}

export function put({ dataUrl, name, by = '' }) {
  const m = /^data:([a-zA-Z0-9!#$&^_.+-]+\/[a-zA-Z0-9!#$&^_.+-]+);base64,([\s\S]+)$/.exec(String(dataUrl ?? ''));
  if (!m) return { ok: false, error: 'that attachment was not readable' };

  const type = m[1].toLowerCase();
  const spec = TYPES[type];
  if (!spec) {
    return { ok: false, error: `${type} files cannot be attached — images, PDF, Office documents, text and zip only` };
  }

  let buf;
  try {
    buf = Buffer.from(m[2], 'base64');
  } catch {
    return { ok: false, error: 'that attachment was not readable' };
  }
  if (!buf.length) return { ok: false, error: 'that file is empty' };

  const cap = spec.kind === 'image' ? MAX_IMAGE_BYTES : MAX_DOC_BYTES;
  if (buf.length > cap) {
    return { ok: false, error: `that file is ${mb(buf.length)} — the limit is ${mb(cap)}` };
  }
  if (!looksRight(buf, spec)) {
    /* The extension and the bytes disagree. Said plainly rather than as a
       generic failure: nine times out of ten this is a renamed file and the
       person can fix it, and the tenth time it is exactly what should be
       refused. */
    return { ok: false, error: `that file is not really a ${spec.ext.toUpperCase()} — its contents do not match its type` };
  }

  const fileId = `f_${Date.now().toString(36)}${randomBytes(6).toString('hex')}`;
  const rec = {
    id: fileId,
    name: safeName(name, spec.ext),
    type,
    kind: spec.kind,
    size: buf.length,
    at: Date.now(),
    by: String(by ?? '').slice(0, 60),
    sha: createHash('sha256').update(buf).digest('hex').slice(0, 32),
  };

  try {
    mkdirSync(DIR, { recursive: true });
    const tmp = join(DIR, `${fileId}.tmp`);
    writeFileSync(tmp, buf);
    renameSync(tmp, join(DIR, fileId));
  } catch (err) {
    console.log(`  Could not store an attachment: ${err.message}`);
    return { ok: false, error: 'the server could not store that file' };
  }

  index[fileId] = rec;
  saveIndex();
  return { ok: true, file: publicFile(rec) };
}

/** What a message carries, and what the two portals render from. */
export function publicFile(rec) {
  if (!rec) return null;
  return {
    id: rec.id,
    name: rec.name,
    type: rec.type,
    kind: rec.kind ?? kindOf(rec.type),
    size: rec.size,
    inline: isInline(rec.type),
    url: `/api/files/${rec.id}`,
    at: rec.at,
  };
}

export const meta = (fileId) => index[fileId] ?? null;
export const has = (fileId) => Boolean(index[fileId]);

/**
 * Did this session upload this file?
 *
 * The three conversation gates all ask "is this file in something you are part
 * of", and between choosing a file and pressing Send it is in nothing — so the
 * preview in the composer's own staging tray was a 404 for the person who had
 * just picked the image. Uploading is its own entitlement: you may always read
 * back what you put there.
 */
export function uploadedBy(session, fileId) {
  if (!session?.sub || !fileId) return false;
  return index[fileId]?.by === session.sub;
}

/**
 * Normalise the `files` array on an inbound message.
 *
 * The caller posts `[{ id }, …]` for files it has already uploaded. This drops
 * anything unknown and re-reads name, type and size from the index rather than
 * from the request — otherwise a client could show one filename and one size
 * beside somebody else's bytes.
 */
export function adoptFiles(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const f of list.slice(0, MAX_PER_MESSAGE)) {
    const rec = index[typeof f === 'string' ? f : f?.id];
    if (rec) out.push(publicFile(rec));
  }
  return out;
}

/** Stream one file to a response, with the headers that make it safe. */
export function send(res, fileId, { download = true } = {}) {
  const rec = index[fileId];
  if (!rec) return false;
  const path = join(DIR, fileId);
  if (!existsSync(path)) return false;

  let size = rec.size;
  try { size = statSync(path).size; } catch { /* fall back to the recorded size */ }

  const inline = !download && isInline(rec.type);
  res.writeHead(200, {
    'Content-Type': rec.type,
    'Content-Length': size,
    /* RFC 5987 for the non-ASCII case, plus a plain fallback for old clients.
       Quotes in the name are stripped rather than escaped — a filename does
       not need them and escaping is where header injection lives. */
    'Content-Disposition': `${inline ? 'inline' : 'attachment'}; `
      + `filename="${rec.name.replace(/["\\]/g, '')}"; `
      + `filename*=UTF-8''${encodeURIComponent(rec.name)}`,
    'X-Content-Type-Options': 'nosniff',
    /* Belt and braces: even if a document type slipped through, nothing in it
       may load, run or navigate. */
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Cross-Origin-Resource-Policy': 'same-origin',
    /* Content-addressed by id, so it never changes. Private, because the
       authorisation check is per-session and a shared cache must not answer
       for the next person. */
    'Cache-Control': 'private, max-age=31536000, immutable',
  });
  createReadStream(path).pipe(res);
  return true;
}

/**
 * Forget a file. Used when the thing that referenced it is deleted; the bytes
 * go with the reference, because an orphan attachment is a document nobody can
 * see, nobody can find, and nobody is going to clean up later.
 */
export function drop(fileId) {
  if (!index[fileId]) return false;
  delete index[fileId];
  try { unlinkSync(join(DIR, fileId)); } catch { /* already gone */ }
  saveIndex();
  return true;
}

const mb = (n) => `${(n / (1024 * 1024)).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)} MB`;

export function stats() {
  const all = Object.values(index);
  return { count: all.length, bytes: all.reduce((n, f) => n + (f.size || 0), 0) };
}
