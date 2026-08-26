/* ─────────────────────────────────────────────────────────────────────────
   Install the log before anything else has a chance to write to it.

   This module exists only for its side effect, and only because of the order
   ES modules evaluate in: every import of a module is fully evaluated before
   the importing module's own body runs. So `installConsole()` called in the
   body of server.js is called AFTER auth.js, config.js and the money layer
   have already been evaluated — and anything they print while being imported
   (a missing data directory, a store driver announcing itself, a
   configuration warning) escapes ungated and unredacted.

   Imported first in server.js, this runs first, and there is no such window.

   It is a separate file rather than a side effect of log.js because importing
   log.js should let you WRITE a line, not silently reach in and replace the
   global console for the whole process. One of those is a utility; the other
   is a decision, and a decision deserves a name you can see in the import
   list.
   ───────────────────────────────────────────────────────────────────────── */

import { installConsole } from './log.js';

installConsole();

export { default as log } from './log.js';
