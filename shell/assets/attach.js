/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — attachments, client side.

   Four conversations in this product needed to carry files: the founder ↔
   mentor inbox, the meeting room, the founder's support chat and the mentor's.
   They are written in three different styles — two React documents compiled in
   the browser, one vanilla app with its own hyperscript helper, one more
   React document — so there is no component to share between them. What CAN be
   shared, and is the part worth getting right once, is everything between
   "the person chose a file" and "the server has a reference to it":

     picking            a dialog, a drop, or a paste — three ways in, one path
     downscaling        a 4 MB phone photo becomes a ~200 KB image before it
                        ever touches the network
     uploading          POST /api/files, partial failure reported per file
     describing         icon, colour, human size, and whether it previews

   Deliberately a classic script rather than an ES module, and deliberately on
   `window`. The two portals compile their JSX in the browser with Babel
   standalone, which does not resolve imports, and the Experts app is served
   from a different port when it runs standalone. A global that is either there
   or is not — and that every caller checks for — degrades in exactly the way
   this product already degrades everywhere else: the feature disappears and
   says so, rather than throwing.
   ───────────────────────────────────────────────────────────────────────── */

(function attachModule(global) {
  'use strict';

  /* Kept in step with gateway/files.js. Duplicated rather than fetched: this
     is used to build an `accept` attribute at render time, and a file picker
     that has to wait for a round trip before it can open is a file picker that
     opens late. The server is still the authority — it re-checks everything,
     including the leading bytes, and a disagreement is refused there. */
  var ACCEPT = [
    'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf',
    '.ppt', '.pptx', '.doc', '.docx', '.xls', '.xlsx', '.txt', '.csv', '.md', '.zip'
  ].join(',');

  var MAX_IMAGE = 8 * 1024 * 1024;
  var MAX_DOC = 25 * 1024 * 1024;
  var MAX_PER_MESSAGE = 6;

  /* Images are downscaled to this on the long edge before upload. 1600 px is
     legible full-screen on a laptop and about a fifteenth of the bytes of what
     a phone camera produces. Screenshots of dashboards are the common case and
     they stay readable at this width, which is the actual test. */
  var IMAGE_MAX_EDGE = 1600;
  var IMAGE_QUALITY = 0.85;
  /* Below this, re-encoding is more likely to make the file bigger than
     smaller — a 90 KB PNG screenshot of flat UI colour becomes a 260 KB JPEG. */
  var IMAGE_SKIP_UNDER = 260 * 1024;

  var KINDS = {
    image:   { icon: 'image', label: 'Image',        tint: '#000000' },
    pdf:     { icon: 'doc', label: 'PDF',          tint: '#b3261e' },
    slides:  { icon: 'chart', label: 'Presentation', tint: '#000000' },
    doc:     { icon: 'doc', label: 'Document',     tint: '#000000' },
    sheet:   { icon: 'chart', label: 'Spreadsheet',  tint: '#000000' },
    text:    { icon: 'note', label: 'Text',         tint: '#000000' },
    archive: { icon: 'archive',  label: 'Archive',      tint: '#000000' },
    file:    { icon: 'clip', label: 'File',         tint: '#000000' }
  };

  function describe(kind) { return KINDS[kind] || KINDS.file; }

  /* "4.2 MB", "812 KB", "0.9 KB" — never "0 KB" for a file that exists, and
     never four significant figures for a number nobody is going to add up. */
  function humanSize(bytes) {
    var n = Number(bytes) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return Math.max(1, Math.round(n / 1024)) + ' KB';
    var mb = n / (1024 * 1024);
    return (mb < 10 ? mb.toFixed(1) : Math.round(mb)) + ' MB';
  }

  function isImage(file) { return /^image\//i.test(file && file.type || ''); }

  /* An extension is not a type, but a browser that hands us
     `application/octet-stream` for a .pptx has told us nothing, and refusing
     the file for that would be refusing it for the browser's mistake. The
     server sniffs the real bytes either way. */
  var EXT_TYPE = {
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    pdf: 'application/pdf', txt: 'text/plain', csv: 'text/csv',
    md: 'text/markdown', zip: 'application/zip',
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
    gif: 'image/gif', webp: 'image/webp'
  };

  function typeOf(file) {
    var t = (file && file.type || '').toLowerCase();
    if (t && t !== 'application/octet-stream') return t;
    var m = /\.([a-z0-9]+)$/i.exec(file && file.name || '');
    return (m && EXT_TYPE[m[1].toLowerCase()]) || t || 'application/octet-stream';
  }

  function readAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result)); };
      r.onerror = function () { reject(new Error('that file could not be read')); };
      r.readAsDataURL(file);
    });
  }

  /* Force the data URL's declared type to the one we resolved above, so a
     .pptx the browser called octet-stream arrives as a .pptx. Only the label
     changes; the base64 payload is untouched. */
  function retype(dataUrl, type) {
    var comma = dataUrl.indexOf(',');
    if (comma < 0) return dataUrl;
    return 'data:' + type + ';base64' + dataUrl.slice(comma);
  }

  /**
   * Downscale and re-encode an image, or hand back the original when doing so
   * would not help. GIFs are never touched — a canvas re-encode keeps the
   * first frame and silently throws the animation away, and a person who
   * attaches a GIF wants the GIF.
   */
  function compressImage(file) {
    return readAsDataUrl(file).then(function (original) {
      if (/^image\/gif/i.test(file.type)) return original;
      if (file.size < IMAGE_SKIP_UNDER) return original;

      return new Promise(function (resolve) {
        var url = URL.createObjectURL(file);
        var img = new Image();
        img.onload = function () {
          URL.revokeObjectURL(url);
          try {
            var w = img.naturalWidth, h = img.naturalHeight;
            var scale = Math.min(1, IMAGE_MAX_EDGE / Math.max(w, h));
            var cw = Math.max(1, Math.round(w * scale));
            var ch = Math.max(1, Math.round(h * scale));
            var cv = document.createElement('canvas');
            cv.width = cw; cv.height = ch;
            var cx = cv.getContext('2d');
            cx.imageSmoothingQuality = 'high';
            /* A white mat under transparent PNGs. Without it, transparency
               becomes black in JPEG and a screenshot with a clear background
               arrives looking like it was taken at night. */
            cx.fillStyle = '#ffffff';
            cx.fillRect(0, 0, cw, ch);
            cx.drawImage(img, 0, 0, cw, ch);
            var out = cv.toDataURL('image/jpeg', IMAGE_QUALITY);
            /* Keep whichever is actually smaller. Re-encoding is a means, not
               a goal, and flat-colour images genuinely do get bigger. */
            resolve(out.length < original.length ? out : original);
          } catch (e) { resolve(original); }
        };
        img.onerror = function () { URL.revokeObjectURL(url); resolve(original); };
        img.src = url;
      });
    });
  }

  /** Local checks, so an obvious refusal happens instantly instead of after a
   *  25 MB upload. Not the authority — gateway/files.js is. */
  function preflight(file) {
    var type = typeOf(file);
    if (!file.size) return 'that file is empty';
    var image = /^image\//i.test(type);
    var cap = image ? MAX_IMAGE : MAX_DOC;
    if (file.size > cap && !image) {
      return 'that file is ' + humanSize(file.size) + ' — the limit is ' + humanSize(cap);
    }
    if (/^image\/svg/i.test(type)) {
      return 'SVG files cannot be attached — they can carry script. Export it as a PNG.';
    }
    if (/(^text\/html|\.html?$)/i.test(type + ' ' + file.name)) {
      return 'HTML files cannot be attached — send a PDF or a screenshot instead.';
    }
    return null;
  }

  /**
   * Upload files and return `{ files, failed }`.
   *
   * Partial success is reported as partial success. Four attachments going up
   * and one being refused for being a renamed executable is a different thing
   * from "upload failed", and collapsing the two loses the only sentence that
   * tells the person what to do next.
   *
   * `onProgress(done, total, name)` fires per file so a caller can show which
   * one is being worked on — a spinner over a 25 MB deck with no name on it is
   * indistinguishable from a hang.
   */
  function upload(fileList, opts) {
    opts = opts || {};
    var files = Array.prototype.slice.call(fileList || []).slice(0, MAX_PER_MESSAGE);
    var progress = opts.onProgress || function () {};
    var out = { files: [], failed: [] };
    if (!files.length) return Promise.resolve(out);

    var prepared = [];
    var chain = Promise.resolve();

    files.forEach(function (file, i) {
      chain = chain.then(function () {
        progress(i, files.length, file.name);
        var bad = preflight(file);
        if (bad) { out.failed.push({ name: file.name, error: bad }); return null; }
        var type = typeOf(file);
        var step = isImage(file) ? compressImage(file) : readAsDataUrl(file);
        return step.then(function (dataUrl) {
          prepared.push({ name: file.name, dataUrl: retype(dataUrl, isImage(file) && /^data:image\/jpeg/.test(dataUrl) ? 'image/jpeg' : type) });
        }).catch(function (err) {
          out.failed.push({ name: file.name, error: err.message || 'could not be read' });
        });
      });
    });

    return chain.then(function () {
      if (!prepared.length) return out;
      progress(files.length, files.length, '');
      return fetch('/api/files', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ files: prepared })
      }).then(function (res) {
        return res.text().then(function (text) {
          var data = null;
          if (text) { try { data = JSON.parse(text); } catch (e) { /* not JSON */ } }
          if (!res.ok) {
            var msg = (data && data.error) || (res.status === 413
              ? 'that is too large to upload'
              : res.status === 401
                ? 'your session has expired — sign in again'
                : 'the upload failed (' + res.status + ')');
            prepared.forEach(function (p) { out.failed.push({ name: p.name, error: msg }); });
            return out;
          }
          out.files = (data && data.files) || [];
          if (data && data.failed) out.failed = out.failed.concat(data.failed);
          return out;
        });
      }).catch(function () {
        prepared.forEach(function (p) {
          out.failed.push({ name: p.name, error: 'could not reach the server' });
        });
        return out;
      });
    });
  }

  /** Open a file dialog. Resolves with a FileList, or an empty array if the
   *  person cancelled — cancelling is not an error and must not reject. */
  function pick(opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var input = document.createElement('input');
      input.type = 'file';
      input.accept = opts.accept || ACCEPT;
      if (opts.multiple !== false) input.multiple = true;
      input.style.position = 'fixed';
      input.style.left = '-9999px';
      document.body.appendChild(input);
      input.addEventListener('change', function () {
        var chosen = Array.prototype.slice.call(input.files || []);
        input.remove();
        resolve(chosen);
      });
      /* No reliable cancel event exists across browsers. The input is removed
         on the next change or when the page goes; a stray hidden input is a
         smaller problem than a promise that never settles. */
      input.click();
    });
  }

  /**
   * Wire a node for drag-and-drop.
   *
   * `dragenter`/`dragleave` fire for every child the pointer crosses, so a
   * naive implementation flickers the highlight the whole way across the drop
   * zone. Counting enters and leaves is what makes it steady.
   *
   * Returns a teardown function.
   */
  function dropzone(node, onFiles, opts) {
    if (!node) return function () {};
    opts = opts || {};
    var depth = 0;
    var onClass = opts.className || 'is-dragging';

    function stop(e) { e.preventDefault(); e.stopPropagation(); }
    function enter(e) {
      if (!e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') < 0) return;
      stop(e); depth += 1; node.classList.add(onClass);
    }
    function leave(e) { stop(e); depth = Math.max(0, depth - 1); if (!depth) node.classList.remove(onClass); }
    function over(e) {
      if (!e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') < 0) return;
      stop(e); e.dataTransfer.dropEffect = 'copy';
    }
    function drop(e) {
      stop(e); depth = 0; node.classList.remove(onClass);
      var list = e.dataTransfer && e.dataTransfer.files;
      if (list && list.length) onFiles(Array.prototype.slice.call(list));
    }

    node.addEventListener('dragenter', enter);
    node.addEventListener('dragleave', leave);
    node.addEventListener('dragover', over);
    node.addEventListener('drop', drop);
    return function () {
      node.removeEventListener('dragenter', enter);
      node.removeEventListener('dragleave', leave);
      node.removeEventListener('dragover', over);
      node.removeEventListener('drop', drop);
    };
  }

  /** Screenshot → Ctrl+V → sent. The single most used way to attach an image
   *  to a conversation, and the one people are most surprised to find missing. */
  function pasteZone(node, onFiles) {
    if (!node) return function () {};
    function onPaste(e) {
      var items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      var found = [];
      for (var i = 0; i < items.length; i += 1) {
        if (items[i].kind !== 'file') continue;
        var f = items[i].getAsFile();
        if (f) found.push(f);
      }
      if (!found.length) return;
      /* Only swallow the paste when there really were files in it. Pasting
         text into the composer has to keep working. */
      e.preventDefault();
      onFiles(found);
    }
    node.addEventListener('paste', onPaste);
    return function () { node.removeEventListener('paste', onPaste); };
  }

  /** The download URL for a stored file. `meeting` is how an anonymous
   *  link-holder in a meeting room proves which room they are in. */
  function urlFor(file, opts) {
    opts = opts || {};
    var q = [];
    if (opts.inline) q.push('inline=1');
    if (opts.meeting) q.push('meeting=' + encodeURIComponent(opts.meeting));
    return (file && file.url ? file.url : '/api/files/' + (file && file.id))
      + (q.length ? '?' + q.join('&') : '');
  }

  global.VWPAttach = {
    ACCEPT: ACCEPT,
    MAX_PER_MESSAGE: MAX_PER_MESSAGE,
    MAX_IMAGE: MAX_IMAGE,
    MAX_DOC: MAX_DOC,
    describe: describe,
    humanSize: humanSize,
    typeOf: typeOf,
    preflight: preflight,
    compressImage: compressImage,
    readAsDataUrl: readAsDataUrl,
    upload: upload,
    pick: pick,
    dropzone: dropzone,
    pasteZone: pasteZone,
    urlFor: urlFor
  };
}(window));
