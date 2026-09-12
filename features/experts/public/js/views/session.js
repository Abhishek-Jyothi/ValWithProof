/* ─────────────────────────────────────────────────────────────────────────
   Session setup — the founder's half.

   WHY A FOUNDER NEEDS A ROOM AT ALL.

   For most of this product's life the answer was that they did not: every
   meeting ran in the mentor's own Google Meet room, because a Meet room
   belongs to whoever created it and the host is the only person who can let
   anybody in. That is still right for the direction it was written for — a
   founder rings a mentor, and lands at the mentor's door.

   It stopped covering the other direction. A mentor can now ring a founder
   they already know, and in that moment the mentor is the one knocking: the
   founder is at their desk, the founder is the one being interrupted, and the
   founder is therefore the one who should own the door. So the rule the
   product actually follows is not "the mentor hosts" — it is:

       THE PERSON WHO WAS CALLED IS THE HOST.

   This page is the founder's side of that. One field, one link, reused for
   every mentor and every session, and a mentor cannot ring a founder who has
   not set it.

   WHY THE INSTRUCTIONS SIT BESIDE THE FIELD rather than under a "how does
   this work?" link: the field asks for a URL that does not exist yet. Nobody
   has a Google Meet link lying around — you have to go and make one, and the
   making of it is three clicks somewhere else. A form that asks for something
   you must leave the page to obtain, and does not say where to go, is a form
   people abandon. So the two columns are the whole design: what to paste on
   the left, where to get it on the right, side by side, readable at a glance.
   ───────────────────────────────────────────────────────────────────────── */

import { el, mount } from '../dom.js';
import { toast } from '../ui.js';
import { setMeetLink } from '../store.js';

/* The same shape the gateway stores and the mentor console validates. Said
   here as well so a founder is told while they are looking at the field,
   rather than after a round trip — the server's answer is still the one that
   counts, and a link this accepts but the server rejects comes back as ''. */
const MEET_RE = /^(https?:\/\/)?meet\.google\.com\/([a-z]{3}-[a-z]{4}-[a-z]{3}|lookup\/[A-Za-z0-9_-]{1,60})\/?$/i;
const meetOk = (v) => MEET_RE.test(String(v ?? '').trim().split('?')[0]);

export function sessionView(root) {
  const wrap = el('div');
  mount(root, wrap);
  load();

  async function load() {
    mount(wrap, el('div.card.pad', el('p.help', 'Loading your session setup…')));
    let profile = null;
    try {
      const r = await fetch('/api/founder/profile', { cache: 'no-store', credentials: 'same-origin' });
      if (!r.ok) throw new Error(`the gateway answered ${r.status}`);
      profile = (await r.json()).profile ?? {};
      setMeetLink(profile.meetLink ?? '');
    } catch (err) {
      mount(wrap, el('div.card.pad',
        el('p.help', `Could not load your session setup — ${err.message}`),
        el('button.btn', { onclick: load, style: { marginTop: '10px' } }, 'Try again')));
      return;
    }
    paint(profile.meetLink ?? '');
  }

  function paint(saved) {
    let value = saved;
    let busy = false;

    const input = el('input.inp', {
      value,
      placeholder: 'meet.google.com/abc-defg-hij',
      oninput: (e) => { value = e.target.value; sync(); },
      onkeydown: (e) => { if (e.key === 'Enter') save(); },
      style: { width: '100%' },
    });

    const note = el('div.help', { style: { marginTop: '8px' } });
    const saveBtn = el('button.btn.p', { onclick: () => save() }, 'Save link');
    const clearBtn = el('button.btn', { onclick: () => save('') }, 'Remove');

    function sync() {
      const clean = value.trim();
      const valid = meetOk(clean);
      const dirty = clean !== saved;
      saveBtn.disabled = busy || !valid || !dirty;
      saveBtn.textContent = busy ? 'Saving…' : saved ? 'Update link' : 'Save link';
      /* `display`, not the `hidden` attribute: `.btn` in this stylesheet sets
         `display:inline-flex`, which wins over the user-agent rule behind
         `[hidden]` — so a hidden Remove button was drawn anyway, offering to
         remove a link that had never been set. */
      clearBtn.style.display = (saved && !busy) ? '' : 'none';
      input.className = `inp${clean ? (valid ? ' good' : ' bad') : ''}`;

      mount(note, clean && !valid
        ? ['That is not a Google Meet link. It should look like ',
           el('b', 'meet.google.com/abc-defg-hij'),
           ' — a Zoom or Teams link, or a Meet page that asks you to sign in first, will not work here.']
        : saved && !dirty
          ? ['✓ Mentors you have met can ring you, and the call opens at ',
             el('b', saved.replace(/^https:\/\//, '')), '.']
          : !saved
            ? ['Until this is set, a mentor cannot start an instant meeting with you — '
               + 'there is no room to open.']
            : ['Press Update to change the room mentors are taken to.']);
    }

    async function save(next) {
      const clean = (next === undefined ? value : next).trim();
      if (busy) return;
      busy = true; sync();
      try {
        const r = await fetch('/api/founder/profile', {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ meetLink: clean }),
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.detail || d.error || `the server answered ${r.status}`);
        /* The server's copy, not the one that was typed. A link it would not
           accept comes back as '' and this page must say so rather than show
           a saved state that is not true. */
        const stored = d.profile?.meetLink ?? '';
        if (clean && !stored) throw new Error('That link was not accepted — check it is a Google Meet address.');
        saved = stored;
        value = stored;
        input.value = stored;
        setMeetLink(stored);
        toast(stored ? 'Meeting room saved' : 'Meeting room removed');
      } catch (err) {
        toast(err.message);
      } finally {
        busy = false; sync();
      }
    }

    const setup = el('div.card.pad',
      el('h2', 'Session setup'),
      el('p.help', { style: { marginBottom: '13px' } },
        'Paste the Google Meet link for your own room. It is reusable — one link, '
        + 'every mentor, every session, and you are the host so you can let people in.'),
      el('label.f', { for: 'fMeet' }, 'Your meeting link'),
      input,
      note,
      el('div.row', { style: { gap: '8px', marginTop: '12px' } }, saveBtn, clearBtn));

    const steps = [
      ['1', 'Open ', el('a', { href: 'https://meet.google.com/new', target: '_blank', rel: 'noopener noreferrer' },
        'meet.google.com/new')],
      ['2', 'Copy the meeting link out of the address bar'],
      ['3', 'Paste it into the box on the left and save'],
    ];

    const how = el('div.card.pad',
      el('h2', 'How to set up a session'),
      el('ol.howto',
        steps.map(([n, ...body]) => el('li', el('i', n), el('span', body)))),
      el('p.help', { style: { marginTop: '12px', marginBottom: 0 } },
        'The link does not expire and nobody can enter the room while you are not in it.'));

    mount(wrap,
      el('div',
        el('h1', 'Session setup'),
        el('p.sub', 'Where your meetings happen.')),
      /* The sentence this page exists for, at the top rather than in a
         footnote: this is not a preference, it is what stands between a
         founder and being reachable. */
      el('div.banner' + (saved ? '' : '.warn'), { style: { margin: '0 0 16px' } },
        el('span', saved ? '✓' : '!'),
        el('div', saved
          ? ['Your room is set. Mentors you have met or messaged can start an instant meeting with you, '
             + 'and it opens here.']
          : [el('b', 'This is required to attend an online meeting with a mentor. '),
             'A mentor ringing you opens your room — until there is a link on your profile there is '
             + 'nothing to open, and the instant option stays off on both sides.'])),
      el('div.grid.g2', setup, how));

    sync();
  }
}
