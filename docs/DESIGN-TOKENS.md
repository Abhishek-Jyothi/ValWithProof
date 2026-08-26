# One design system, four engines

The four features were built separately and each arrived with its own visual
identity: Reports light editorial, Prototypes dark navy, the API engine light
Tailwind slate, Experts light green. Behind one dark shell, moving between them
felt like leaving one product and entering another.

This is the single palette they now share. **The shell's identity wins** — it is
the first thing anyone sees, and it is the one that was designed for this product
rather than inherited from a predecessor.

**The product is light.** It was navy first; the tables below are the light set
that replaced it. Nothing but the `:root` block of four stylesheets changed to
move it — every component already read its colour from a token, which is the
whole reason a theme swap is a morning's work rather than a rewrite. The one
exception is the meeting room, which stays dark on purpose: every video tool is,
because a bright frame around a face is what makes the face look wrong.

Nothing about any feature's *layout* changed. Only colour, radius, shadow and
type scale. Every component, every screen and every interaction is where it was.

---

## The tokens

### Surfaces — cool paper, brighter as it comes forward

The dark set ran darkest at the back. This one runs *lightest* at the front,
which is the same idea upside down: depth still reads, and no component needed
to know.

| Role | Value | Where |
|---|---|---|
| Page | `#F7F9FC` | the canvas behind everything |
| Deepest | `#EEF2F8` | behind the page — the body under the app |
| App chrome | `#FFFFFF` | sidebar |
| Surface | `#FFFFFF` | cards, panels |
| Surface raised | `#F3F6FB` | inputs, hover states |
| Surface hover | `#E9EFF7` | the top of the stack |

### Lines

| Role | Value |
|---|---|
| Hairline | `rgba(15, 23, 42, .10)` |
| Emphasis | `rgba(15, 23, 42, .18)` |

Borders are alpha rather than solid on purpose: they hold up over any surface in
the stack without needing a variant per layer.

### Text

| Role | Value | Contrast on `#FFFFFF` |
|---|---|---|
| Primary | `#0F172A` | 16.9:1 |
| Secondary | `#475569` | 8.6:1 |
| Tertiary | `#64748B` | 4.8:1 — and now passes for body text, which it did not on navy |

### Brand

| Role | Value |
|---|---|
| Indigo | `#4F5EEA` |
| Blue | `#2563EB` |
| Blue, pressed | `#1D4ED8` |
| Cyan | `#0EA5E9` |
| Gradient | `linear-gradient(100deg, #4F5EEA, #2563EB 46%, #0EA5E9)` |

Each is a step darker than the navy theme's. `#3B82F6` and `#38BDF8` were built
to carry on a dark surface; on paper they are decorative colours rather than
legible ones, and anything a person has to read moved down the ramp.

Status colours moved the same way — `#059669`, `#B45309`, `#DC2626`, the 600
level, where they hold up on white.

### Elevation

The dark theme's `--glow` was a blue halo. On paper a coloured halo reads as a
printing error, so it is a shadow: `0 10px 24px -10px rgba(37, 99, 235, .45)`
for the primary button, plain neutral shadows everywhere else.

The gradient runs indigo → cyan and is reserved for two things: the words "with
proof" in the hero, and the primary button fill. Used anywhere else it stops
meaning anything.

### Status

| Role | Value |
|---|---|
| Success | `#34D399` |
| Warning | `#FBBF24` |
| Danger | `#F87171` |

All three are the 400-level shade rather than the 500. On a dark surface the
darker stop reads as muddy; the lighter one carries.

### Type

`Inter`, with the system stack behind it. One scale everywhere:

```
  h1  clamp(42px, 5.6vw, 82px)   hero only
  h2  clamp(28px, 3vw, 40px)     section heads
  h3  18px / 650
  body 15px / 1.6
  small 13.5px
  micro 11.5px, uppercase, .08em tracking
```

Two weights carry almost everything: 400 and 600. 700 and 800 appear only in the
hero and in numbers that are the point of the screen.

### Radius and depth

```
  --r-sm  8px     chips, tags
  --r-md  12px    inputs, buttons, small cards
  --r-lg  16px    cards, panels
  --r-full 999px  pills
```

Shadows on dark surfaces are near-black and generous rather than tight and grey —
a light-mode shadow (`rgba(16,24,40,.06)`) is invisible on `#101828`, which is why
each feature's original shadow set had to be replaced rather than reused.

---

## How each feature adopts it

The point of the approach: **no component was rewritten.** Each feature already
routed its colours through variables or utility classes, so the palette is
swapped at the root and every screen follows.

| Feature | How |
|---|---|
| **Reports** | Its `:root` block already used `--bg`, `--text`, `--border`, `--brand-500` — the same names the shell uses, and the same brand blue. Only the values changed, light to dark. Zero component edits. |
| **Prototypes** | Already dark. Its navy was a few degrees off (`#0b0d12` vs `#0B1120`) and its accent was indigo `#6d7cff` rather than the brand blue. Values realigned; structure untouched. |
| **Experts** | The largest shift — a light green theme to dark navy. Its `--g500…--g900` green ramp is remapped onto the brand blues, so every `var(--g600)` in the app picks up the new colour without being found and edited. |
| **APIs** | Written in Tailwind utilities (`bg-white`, `text-slate-900`, `border-slate-200`) hardcoded across components. Rather than rewrite them, `tailwind.config.js` redefines `white` and **inverts the `slate` ramp** — `slate-50` becomes the darkest, `slate-900` the lightest. Every existing utility resolves to the right dark-mode colour on its own. |

That last one is the trick worth remembering. Inverting a colour ramp in config
turns a light-mode Tailwind app dark without touching a single `className`.
