/* Two links per booking, and they are not the same thing.

   This file once minted `meet.google.com/xxx-xxxx-xxx` codes at random. They
   looked like Google Meet links and were not: nobody had created a room at
   that code, and clicking one landed on a Meet error page. It was then rewired
   to point at this product's own room, which existed but embedded a Jitsi
   conference — video the product ran itself.

   Video is Google Meet now, for real this time, which means the link is not
   ours to mint. A Meet room belongs to whoever created it, and the mentor
   created theirs: it sits on their profile, they are its host, and they can
   admit the founder. This file's job is to hand the right link to the right
   place, and to be honest when a mentor has not set one.

   So a booking carries two URLs:

     meetUrl  — the mentor's Google Meet room. Where the two of them talk.
                Null when the mentor has not set one, and null is a state the
                UI reports rather than hides.
     roomUrl  — this product's workspace at /meeting. The brief, the chat, the
                files, the notes, the mentor's recommendations. Always there,
                whether or not there is a Meet link yet.

   They open side by side. Google Meet cannot be embedded — meet.google.com
   refuses to be framed — so the video is a tab of its own and the workspace
   stays in this one. That constraint is why there are two links and not one. */

const ALPHABET = 'abcdefghijkmnopqrstuvwxyz';   // no 'l' — reads badly next to 1

const seg = n => Array.from({ length: n },
  () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');

/* The code is minted once when the booking is made and is the capability for
   the workspace: unguessable, stored on the booking, and the same on both
   sides. The gateway materialises `mt-x-<code>` into a real room the first
   time somebody opens it. */
export const newMeetCode = () => `${seg(3)}-${seg(4)}-${seg(3)}`;

/* The workspace is on the same origin as everything else, so the link is a
   path. PUBLIC_URL is only consulted for the calendar invitation below, which
   leaves the product and therefore has to be absolute. A hardcoded localhost
   was the old answer and it put the recipient's own machine in every
   invitation. */
const PUBLIC = (process.env.PUBLIC_URL || '').replace(/\/$/, '');

export const roomUrl = (code, role = 'founder') =>
  `/meeting?id=${encodeURIComponent(`mt-x-${code}`)}&role=${role}`;

/**
 * The mentor's Google Meet room, or null.
 *
 * Read straight off the mentor record — the gateway validated it on the way in
 * (`meetLinkOf` in gateway/server.js) and the registry carries it through, so
 * anything non-empty here is already a real meet.google.com URL. Nothing is
 * invented when it is empty: a booking with no Meet link says so, and the
 * mentor portal tells the mentor why their founders cannot join.
 */
export const meetLinkOf = (mentor) => mentor?.meetLink || null;

const absolute = (path) => (PUBLIC ? PUBLIC + path : path);

/* Start time is stored as a UTC date + hour; meetings run 45 minutes. */
export function calendarUrl(booking, mentor, minutes = 45) {
  const start = new Date(`${booking.date}T00:00:00Z`);
  start.setUTCHours(Math.floor(booking.utcHour), Math.round((booking.utcHour % 1) * 60), 0, 0);
  const end = new Date(start.getTime() + minutes * 60_000);

  const pad = n => String(n).padStart(2, '0');
  const z = d => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
                 `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;

  const meet = meetLinkOf(mentor);
  const room = absolute(roomUrl(booking.meet));

  /* `location` is the line a calendar app turns into a Join button on a phone
     lock screen, so it gets the video link when there is one. The body carries
     both, labelled, because a founder reading this an hour beforehand needs to
     know which tab is which. */
  const details = [
    booking.goal ?? '',
    '',
    meet
      ? `Video: ${meet}`
      : 'Video: your mentor has not added their Google Meet link yet — it will appear in the workspace below.',
    `Workspace (brief, chat, files, notes): ${room}`,
  ].join('\n');

  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: `ValwithProof · ${mentor?.name ?? 'Mentor'} — ${booking.topic}`,
    dates: `${z(start)}/${z(end)}`,
    details,
    location: meet ?? room,
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}
