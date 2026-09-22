# One design system, four surfaces

The features were built separately and each arrived with its own visual
identity: Reports light editorial, the API engine Tailwind slate, Experts a
light green, the shell a Tailwind blue. Moving between them felt like leaving
one product and entering another.

This is the single palette they share. **The mark wins.** Not "a palette that
goes with the mark" — the mark's own two colours, and the family they belong
to. That distinction is the entire history of this file: the product has been
blue, then green, then a teal mixed by hand to sit *near* the logo, and each
time the interface and the logo were two different colours that a person could
not name the difference between but could see.

**The product is light**, with two deliberate exceptions: the meeting room and
the call panel in the consoles, which stay dark because a bright frame around a
video feed is what makes a face look wrong.

Nothing about any feature's *layout* has ever changed in one of these passes.
Only colour, and only at the `:root` of five stylesheets plus one Tailwind
config — every component already reads its colour from a token, which is the
whole reason a retheme is a morning's work rather than a rewrite.

---

## The two colours

Read off the supplied artwork, not approximated from it.

| | Value | What it is |
|---|---|---|
| Navy | `#0B2545` | primary brand colour — the ground the monogram sits on |
| Teal | `#16B8B0` | accent — the V's arm and the checkmark |
| White | `#FFFFFF` | the mark on a dark ground; every light surface |
| Teal, bright | `#22D0C8` | derived: the arm's light stop, for dark grounds and the gradient |

The first three are given. `#22D0C8` is the only colour in this file that is
not — it is `#16B8B0` lifted along its own hue, because the mark's arm is a
gradient rather than a flat fill and because a dark surface needs a step the
accent cannot reach (`#16B8B0` is 6.2:1 on the navy; `#22D0C8` is 8.0:1).

Everything below is those three plus the status hues that have to stay
distinguishable from them.

**Neither teal is legible as type on paper** — `#16B8B0` is 2.47:1 on white and
`#22D0C8` is 1.92:1. They own the mark, fills, hairlines, focus rings and every
dark ground in the product. Anything a person has to *read* comes from the ramp
below. A token used for both is a token that will eventually be used for the
wrong one.

## The working ramp

The teal's own family, one role per step. Contrast is measured on `#FFFFFF`.

| Token | Value | On white | Role |
|---|---|---|---|
| `--g50` | `#F2FCFB` | — | palest wash |
| `--g100` | `#CFF4F2` | — | tag and pill grounds |
| `--g500` | `#11928B` | 3.81:1 | fills, chart bars, selected chips — **not type** |
| `--g600` / `--brand` | `#0E7671` | 5.46:1 | primary buttons under white, accent text |
| `--g700` / `--brand-600` | `#0B5B57` | 7.93:1 | links, coloured text, hover of the above |
| `--g800` | `#094946` | 10.23:1 | emphasis |
| `--g900` | `#052E2C` | 14.65:1 | strongest |

Every step replaced a hand-mixed predecessor with **equal or better** contrast
(`--brand` 5.08 → 5.46, `--brand-600` 6.46 → 7.93), which is what makes the
change a brand correction rather than a legibility regression.

## Surfaces — cool paper, brighter as it comes forward

| Role | Value | Where |
|---|---|---|
| Deepest | `#EEF4F4` | the body under the app |
| Page | `#F7FBFA` | the canvas behind everything |
| App chrome | `#FFFFFF` | sidebar, top bar |
| Surface | `#FFFFFF` | cards, panels |
| Surface raised | `#F3F8F8` | inputs, wells |
| Surface hover | `#E5F3F2` | the top of the stack |

## Lines

| Role | Value |
|---|---|
| Hairline | `rgba(11, 37, 69, .10)` |
| Emphasis | `rgba(11, 37, 69, .18)` |

Alpha rather than solid, so they hold up over any surface in the stack without
needing a variant per layer. Tinted with the navy, not with a neutral grey —
Tailwind slate is a *blue*-grey, and under a teal mark that mismatch is the
hardest one to notice and the one that makes a page feel off.

## Text

| Role | Value | On `#FFFFFF` |
|---|---|---|
| Primary | `#0B2545` | 15.4:1 |
| Secondary | `#3D4C5F` | 8.8:1 |
| Tertiary | `#606F80` | 5.1:1 |

## Gradients

Two carry text or white text across their whole length, so the constraint is
the **lightest stop, not the average** — a gradient whose tail is illegible is
one that fades the end of every word it is clipped to.

```
  --grad      linear-gradient(100deg, #0B2545, #094946 48%, #0E7671)   15.4 → 5.5
  --grad-btn  linear-gradient(120deg, #0B2545, #0B5B57 55%, #0E7671)   15.4 → 5.5
```

Both start at the navy. That is the one visible change of the Sept 2026 pass:
it is the lockup's own move, navy into teal, so a filled button and a gradient
heading carry the same idea the mark does rather than merely being
brand-coloured. `--grad` is reserved for the words "with proof" in the hero;
`--grad-btn` for a primary button fill. Used anywhere else they stop meaning
anything.

Two more are decorative and free to be the mark's real colours, because nothing
is read on top of them:

```
  --grad-teal  linear-gradient(120deg, #22D0C8, #16B8B0)
  --grad-hair  linear-gradient(90deg, transparent, rgba(22, 184, 176,.55), transparent)
```

`--grad-hair` draws the 2px teal line under every top bar in the product, laid
*on* the existing 1px border so no bar changes height. It is the one piece of
pure decoration in the chrome and it earns its place: bar, rail and page are
three whites separated by three hairlines of the same grey, and without it a
person could cross four screens without meeting the colour of the logo anywhere
above the fold.

## Elevation

A coloured halo belongs on a dark surface; on paper it reads as a printing
error. So elevation is a shadow, and only the primary action gets a tinted one:

```
  --glow       0 10px 24px -10px rgba(14, 118, 113,.45), 0 1px 2px rgba(11, 37, 69,.07)
  --glow-teal  0 10px 30px -12px rgba(22, 184, 176,.5)
```

## Status

| Role | Value | On white |
|---|---|---|
| Success | `--brand` `#0E7671` | 5.46:1 |
| Warning | `#B45309` | 6.4:1 |
| Danger | `#DC2626` | 4.8:1 |

Success **is** the brand accent rather than a separate green. A teal product
cannot also own a distinct teal-green "success" — `#10B981` beside `#16B8B0`
reads as a mistake rather than as a second meaning. Warning and danger keep
hues of their own, because those two do have to be told apart at a glance.

## The dark surfaces

The accent rule inverts here. On paper the dark end of the ramp is the legible
one and `#22D0C8` is decoration; on these grounds it is the other way round.

| Role | Meeting room | Console call panel |
|---|---|---|
| Ground | `#070D15` | `#0D1929` |
| Panel | `#132132` | `#122133` |
| Panel, raised | `#1B2D43` | `#1F3249` |
| Ink | `#F0F3F7` (14.6:1) | `#E6F0F3` (14.0:1) |
| Ink, muted | `#9AA7B6` (6.6:1) | `#9AA7B6` (6.6:1) |
| Accent | `#22D0C8` (8.5:1) | `#5FE3DC` (11.4:1) |

The muted ink here is *lighter* than its counterpart on paper, not darker: the
product-wide `#606F80` is tuned for white and lands at about 3:1 on these.

## Type

`IBM Plex Sans`, with `IBM Plex Mono` beside it for figures that change in
place — a countdown, a price, a fit score — where proportional digits make the
whole line jump on every tick. Every document loads both faces and names them
in `--font` / `--mono`.

Worth stating because it was a real bug: Reports and the API engine both
*named* Inter and neither document ever *loaded* it, so those two set in the
system stack while the shell next door set in Plex. Two typefaces for one
product, and the one that was named was the one nobody saw.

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

Three durations and two curves, named once in `shell/assets/shell.css` and
mirrored in each feature's own sheet.

```
  --t-fast .16s    hover, focus, colour
  --t-mid  .28s    an arrival
  --t-slow .5s     the mark on first paint

  --ease           cubic-bezier(.22,.61,.36,1)    standard decelerate
  --ease-out-back  cubic-bezier(.34,1.4,.64,1)    overshoot — for things that ARRIVE
```

Four rules for everything that moves:

1. Motion explains a **change**. Nothing loops, nothing moves for decoration,
   and nothing animates that was already on screen and did not change. The one
   exception is `.vwp-attn`, which marks something still waiting on a person.
2. Arrivals stay under 400 ms; hovers under 200 ms. Past that a person is
   waiting on an animation, which is worse than no animation.
3. Nothing travels more than ~10px. A card that flies in from off-screen drags
   the eye away from where it is about to need to be.
4. **Opacity and transform only.** Both composite on the GPU; neither reflows.

`--ease-out-back` is never used on a hover, where overshoot reads as a wobble.

Containers **fade**; the things inside them move. `transform` makes an element a
containing block for `position: fixed` descendants, so a modal inside a pane
that is mid-rise would be positioned against the pane and would visibly jump
when the animation ended.

Every rule is named `vwp-*` and every one is switched off in a single
`prefers-reduced-motion` block at the end of `shell/assets/brand.css` — with
`animation: none`, not a 0.001 ms duration, because a zero-length animation
with `both` still paints its FROM state for a frame, which on a rise is the
whole page flashing transparent for the people who asked for no motion.

## The lockup

`shell/assets/logo.svg` — one 64×64 drawing that is the favicon at 16px, the
rail mark at 30px and the brand mark at 200px. Two variants sit beside it,
`logo-mark.svg` and `logo-mark-light.svg`, with the ground removed for the rare
placement that wants the artwork rather than an app icon.

The tile stays on the default. A free-standing mark is prettier on paper, but
this file sits on white chrome, on the navy auth screens and in the dark
meeting room, and a ground that is part of the drawing is the only version
legible in all three.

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

Under 560px the words come off and the mark stands alone — which is only
possible because the mark has a ground of its own. The centred auth and door
screens keep their mark in the card head instead; a second one in the corner
would be the same logo twice on a page with nothing else on it.

The canonical spelling is **ValWithProof**, capital W.

---

## How each surface adopts it

The point of the approach: **no component is rewritten.** Each feature already
routes its colour through variables or utility classes, so the palette is
swapped at the root and every screen follows.

| Surface | How |
|---|---|
| **Shell + portals** | `shell/assets/shell.css` holds the tokens; each portal's `:root` carries the same `--g500…--g900` names. `polish.css` and `brand.css` are loaded last by all eight documents — the first for accessibility floors, the second for the lockup and the motion layer. |
| **Experts** | Its `--g500…--g900` ramp keeps its names and its ordering and is pointed at the teal's real family, so every `var(--g600)` picks up the new colour without being found and edited. |
| **Reports** | Its `:root` already used `--bg`, `--text`, `--border`, `--brand-500` — the same names the shell uses. Only the values changed. Its surfaces came off Tailwind slate, which was the blue-grey problem described above. |
| **APIs** | Written in Tailwind utilities hardcoded across components. Rather than rewrite them, `tailwind.config.js` redefines the ramps: `slate` keeps its lightness curve and takes the mark's navy hue, and `blue` (and `emerald`) become the brand teal outright, cut so the steps that carry text are the legible ones. Not one `className` changed. |

That last one is the trick worth remembering, and it is the same trick that
took this app dark and light again before: **redefining a colour ramp in config
rethemes a Tailwind app without touching a single `className`.** The
categorical tints in `components/ui.tsx` — amber, rose, sky, violet, orange,
indigo — are deliberately left alone. They exist to tell one avatar from
another, and a set of distinguishable hues is exactly what they should be.
