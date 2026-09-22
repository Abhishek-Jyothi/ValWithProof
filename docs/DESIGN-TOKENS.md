# Three colours

```
  Navy   #0B2545   primary brand
  Teal   #16B8B0   accent
  White  #FFFFFF   the background of the product
```

Nothing else. Not "mostly these" — every colour in every stylesheet of this
product is one of those three, or one of them at an alpha over another, plus
one red whose reason is given at the bottom. The ladder of alphas is
enumerated below; a value that is not a rung of it is a bug, and
`scripts/` has no tolerance for one because there is nothing to tolerate: the
whole palette fits on a screen.

This replaced a five-step teal ramp, a navy, a slate, an amber, a red, a
green and a set of categorical tints — 201 distinct colours across the
product. The count is now 30.

---

## The one rule that shapes everything else

**`#16B8B0` is 2.47:1 on white.**

That is not a small inconvenience to design around; it decides the system.
The teal cannot be body text, it cannot be a thin icon on paper, and it
cannot carry white text — white on the teal is *also* 2.47:1, which is worse
than most people expect their brand colour to be. Every design system that
ignores this ends up with an accent used for buttons nobody can read.

So the navy does the work and the teal is the accent, precisely:

| | Where it goes |
|---|---|
| **Navy** | all type, every filled button, every dark ground, every icon on paper, every shadow |
| **Teal** | the mark's arm · the 3px bar on the current nav row · the underline under "with proof" · the hairline under every top bar · the current tab's underline · the halo on a focus ring · **fills that carry NAVY text** (6.24:1) · anything on a navy ground (6.24:1) · pale washes at 6–20% |
| **White** | the page, every card, every panel, all type on the navy |

Two corollaries that catch people out, both of which this product got wrong
before they were written down:

- **On a navy ground everything inverts.** Hairlines are white at an alpha,
  not navy at an alpha — a navy line on navy is not a subtle line, it is no
  line. The meeting room and the consoles' call panel follow the same three
  colours read the other way up.
- **An accent ground with a navy glyph, never an accent glyph.** A teal icon
  on any pale surface is under 3:1 and reads as disabled. The teal is the
  *field*; the navy is the mark drawn on it.

---

## The ladder

Every value in the product is one of these.

### Navy over white

| Alpha | Value | On white | Used for |
|---|---|---|---|
| 3% | `#F8F8F9` | — | the body behind the app |
| 4% | `#F5F6F8` | — | inputs, wells, a section band |
| 6% | `#F0F2F4` | — | hover |
| 10% | `#E7E9EC` | — | a solid hairline |
| 14% | `#DDE0E5` | — | a divider |
| 18% | `#D3D8DE` | — | an emphasised border |
| 30% | `#B6BEC7` | 1.9 | a disabled edge |
| 45% | `#919DAB` | 2.8 | decorative only |
| 70% | `#54667D` | 5.9 | tertiary ink — hints, timestamps |
| 78% | `#41556E` | 7.6 | secondary ink |
| 100% | `#0B2545` | 15.4 | primary ink, every filled control |

Lines are declared as `rgba(11, 37, 69, α)` rather than as the flattened hex
wherever they sit over more than one surface, so one value holds everywhere.

### Teal over white

| Alpha | Value | Used for |
|---|---|---|
| 6% | `#F1FBFA` | an accented ground |
| 10% | `#E8F8F7` | an info panel |
| 14% | `#DEF5F4` | a tag, a selected chip, an icon's field |
| 20% | `#D0F1EF` | a progress track |
| 30% | `#B9EAE7` | a chart's second series |
| 45% | `#96DFDB` | decorative |
| 100% | `#16B8B0` | the accent |

### White over navy — the dark rooms

| Alpha | Value | Used for |
|---|---|---|
| 7% | `#1C3452` | a panel |
| 12% | `#283F5B` | a raised panel |
| 14% | `#2D445F` | a hairline |
| 20% | `#3C516A` | an emphasised border |
| 45% | `#919DAB` | tertiary ink (4.6:1 on the panel) |
| 62% | `#A2ACB8` | secondary ink (5.5:1) |
| 92% | `#EBEEF0` | ink |
| 100% | `#FFFFFF` | primary ink (12.6:1) |

---

## Why there is a red

`--down` is the one colour here that is not in the brand, and it is not a
compromise — it is a requirement. This product takes payments, holds money
and issues refunds. A failed capture and a confirmed booking must not be
distinguishable only by reading the words, and navy-versus-navy is exactly
that.

| | Value | Contrast |
|---|---|---|
| `--down` | `#B3261E` | 6.54:1 on white, and white on it is 6.54:1 |
| `--down-lift` | `#E9776C` | 5.36:1 on the navy, for the dark rooms |
| `--down-wash` | `#F9EEED` | red 8% |

One red, muted, at two lightnesses. There is no amber and no green:

- **Warning** is the navy, carried by an icon and by wording. An amber would
  be a fourth colour doing a job a word already does.
- **Success** and **info** are the teal — as a fill with navy on it, or as a
  dot. `--ok` and `--ok-mark` are two tokens for this reason: `--ok` is
  *read*, so it is the navy; `--ok-mark` is a dot or a tick, so it is the
  teal. One token doing both is how an accent ends up as 2.47:1 body text.

The only other exception in the entire product is Google's own G in the
"Sign in with Google" button. It is a third-party mark with brand rules of
its own; recolouring it is not ours to do, and a monochrome G is a misuse
of it.

---

## Flat

There are no colour gradients left. `--grad`, `--grad-btn` and `--grad-teal`
survive as token names — forty call sites read them, and
`background-clip: text` needs an image rather than a colour — but each is now
a single colour stated twice.

They used to run navy into teal, which is the mark's own move and was the
right idea one pass ago. A gradient under a label is a surface whose contrast
changes across the word, and a three-colour palette has no room for that. The
hero is the clearest case: "with proof" was the gradient clipped to the text,
so the last word of the headline finished at 2.47:1 — the least legible thing
on the page was the product's own promise. The word is navy now and the
accent is a rule underneath it.

The one gradient that remains is `--grad-hair`, and it is decorative by
definition: a 2px teal rule that fades out at both ends, under the top bar of
every screen.

---

## Type

`IBM Plex Sans`, with `IBM Plex Mono` beside it for figures that change in
place — a countdown, a price, a fit score — where proportional digits make
the whole line jump on every tick.

```
  --t-display 32px   --t-h2 24px   --t-h3 18px   --t-body 16px
  --t-ui 15px        --t-sm 14px   --t-xs 13px   --t-eyebrow 11px

  400  read as a sentence — body copy, descriptions, help text
  500  operated — buttons, labels, tags, tabs
  600  scanned — headings, names, prices
  700  the one number a tile exists to show
```

## Radius

```
  --r-sm   8px     chips, tags, inputs
  --r-md   12px    buttons, small cards
  --r-lg   16px    cards, panels, sheets
  --r-full 999px   pills, avatars, dots
```

## Motion

Three durations and two curves, named in `shell/assets/shell.css` and
mirrored in each feature's own sheet.

```
  --t-fast .16s    hover, focus, colour
  --t-mid  .28s    an arrival
  --t-slow .5s     the mark on first paint

  --ease           cubic-bezier(.22,.61,.36,1)    standard decelerate
  --ease-out-back  cubic-bezier(.34,1.4,.64,1)    overshoot — for things that ARRIVE
```

Four rules:

1. Motion explains a **change**. Nothing loops, nothing moves for decoration,
   nothing animates that was already on screen and did not change. The one
   exception is `.vwp-attn`, which marks something still waiting on a person.
2. Arrivals under 400 ms, hovers under 200 ms.
3. Nothing travels more than ~10px.
4. **Opacity and transform only.** Both composite; neither reflows.

`--ease-out-back` is never used on a hover, where overshoot reads as a wobble.
Containers **fade**; the things inside them move — `transform` makes an
element a containing block for `position: fixed` descendants, so a modal
inside a pane that is mid-rise would be positioned against the pane and would
jump when the animation ended.

Every rule is named `vwp-*` and every one is switched off in a single
`prefers-reduced-motion` block at the end of `shell/assets/brand.css` — with
`animation: none`, not a 0.001 ms duration, because a zero-length animation
with `both` still paints its FROM state for a frame, which on a rise is the
whole page flashing transparent for the people who asked for no motion.

## The lockup

`shell/assets/logo.svg` — one 64×64 drawing that is the favicon at 16px, the
rail mark at 30px and the brand mark at 200px. `logo-mark.svg` and
`logo-mark-light.svg` sit beside it with the ground removed, for the rare
placement that wants the artwork rather than an app icon.

The tile stays on the default. A free-standing mark is prettier on paper, but
this file sits on white chrome, on the auth screens and in the dark meeting
room, and a ground that is part of the drawing is the only version legible in
all three.

**The wordmark is text, not artwork** — the product's own typeface at the
product's own weight. It inherits the page's colour on a dark bar, takes its
size from one token, and is selectable, searchable and translatable, which a
flattened SVG wordmark is none of.

Top-left, going home, on every screen with chrome:

```html
<a class="vwp-brand" href="/">
  <img class="vwp-brand-mark" src="/assets/logo.svg" width="30" height="30" alt="" aria-hidden="true">
  <span class="vwp-brand-name">ValWithProof</span>
</a>
```

Under 560px the words come off and the mark stands alone — possible only
because the mark has a ground of its own. The centred auth and door screens
keep their mark in the card head instead; a second one in the corner would be
the same logo twice on a page with nothing else on it.

The canonical spelling is **ValWithProof**, capital W.

---

## How each surface adopts it

No component was rewritten. Each feature routes its colour through variables
or utility classes, so the palette is swapped at the root and every screen
follows.

| Surface | How |
|---|---|
| **Shell + portals** | `shell/assets/shell.css` holds the tokens; each portal's `:root` carries the same names. `polish.css` and `brand.css` load last in all eight documents — the first for accessibility floors, the second for the lockup and the motion layer. |
| **Experts** | Its `--g500…--g900` ramp keeps its names and collapses onto the navy, because what those five steps were actually used for was "the strong colour". `--teal` is the accent and appears where the table above allows. |
| **Reports** | Its `:root` already used `--bg`, `--text`, `--border`, `--brand-500` — the same names the shell uses. Only the values changed. |
| **APIs** | Written in hardcoded Tailwind utilities, so `tailwind.config.js` redefines the ramps: `slate` keeps its lightness curve and becomes the navy, `blue` and `emerald` become the brand. Not one `className` changed. |

That last one is the trick worth remembering, and it is the third time this
file has recorded it: **redefining a colour ramp in config rethemes a
Tailwind app without touching a single `className`.**
