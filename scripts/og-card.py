#!/usr/bin/env python3
"""Render shell/assets/og.png — the card a pasted valwithproof.com link becomes.

    python3 scripts/og-card.py

Why a script rather than a hand-made image: the card carries the headline and
the record count, and both of those are claims that change. A card is a
promise printed at 1200x630 and then forgotten about, so this regenerates it
from the values below and from the product's own mark and gradient.

The face: IBM Plex Sans, the product's typeface, if it can be found on this
machine — the paths below cover a local checkout, an npm install, and a system
font directory. Falling back to Liberation Sans rather than refusing to draw:
a card in a neutral grotesque is worth having, and a link with no card at all
is not. FONT_USED is printed at the end so you know which one you got.
"""
from pathlib import Path
import sys

try:
    from PIL import Image, ImageDraw, ImageFilter, ImageFont
except ImportError:
    sys.exit('Pillow is needed:  pip install --break-system-packages Pillow')

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'shell' / 'assets' / 'og.png'
MARK = ROOT / 'shell' / 'assets' / 'favicon-512.png'

W, H = 1200, 630

# The card is flat navy, and the accent is the rule under the headline.
#
# It used to run navy into teal across the whole 1200x630. The product has
# three colours now — #000000, #16B8B0, #FFFFFF — and a gradient between two
# of them is a surface whose contrast changes across the words sitting on it.
# Stated as a three-stop ramp anyway, because the renderer below wants one and
# because a flat card is a ramp with three equal stops.
#
# If --grad moves in shell/assets/shell.css, move these with it: a link
# preview in last season's colours is the one surface nobody checks.
GRAD = [(0.00, (0x00, 0x00, 0x00)),
        (0.48, (0x00, 0x00, 0x00)),
        (1.00, (0x00, 0x00, 0x00))]
CYAN = (0x16, 0xB8, 0xB0)

HEADLINE = 'Validate your startup idea\nwith proof, not opinions.'
WORDMARK = 'ValWithProof'
FOOTER = ('An evidence-backed report, the right APIs, and answers'
          '\nfrom operators who have shipped something like it.')

PLEX = ['IBMPlexSans-SemiBold.ttf', 'IBMPlexSans-Regular.ttf', 'IBMPlexSans-Bold.ttf']
SEARCH = [
    ROOT / 'shell' / 'assets' / 'fonts',
    Path('node_modules/@ibm/plex/IBM-Plex-Sans/fonts/complete/ttf'),
    Path('/usr/share/fonts/truetype/ibm-plex'),
    Path.home() / '.fonts',
]
FALLBACK = {
    'semibold': '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
    'regular': '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf',
    'bold': '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
}
FONT_USED = 'IBM Plex Sans'


def face(weight, size):
    """A font file for a weight, at a size. Plex if it is here, else fallback."""
    global FONT_USED
    want = {'semibold': 'SemiBold', 'regular': 'Regular', 'bold': 'Bold'}[weight]
    for d in SEARCH:
        p = d / f'IBMPlexSans-{want}.ttf'
        if p.exists():
            return ImageFont.truetype(str(p), size)
    FONT_USED = 'Liberation Sans (IBM Plex Sans not found on this machine)'
    try:
        return ImageFont.truetype(FALLBACK[weight], size)
    except OSError:
        return ImageFont.load_default()


def gradient(w, h):
    """The brand gradient, on the diagonal the CSS uses (100deg ≈ down-right)."""
    img = Image.new('RGB', (w, h))
    px = img.load()
    # one horizontal ramp, then sheared by drawing on a projected t
    for y in range(h):
        for x in range(0, w, 2):
            t = (x / w) * 0.86 + (y / h) * 0.14
            t = min(1.0, max(0.0, t))
            for i in range(len(GRAD) - 1):
                t0, c0 = GRAD[i]
                t1, c1 = GRAD[i + 1]
                if t0 <= t <= t1:
                    k = 0 if t1 == t0 else (t - t0) / (t1 - t0)
                    c = tuple(round(c0[j] + (c1[j] - c0[j]) * k) for j in range(3))
                    break
            else:
                c = GRAD[-1][1]
            px[x, y] = c
            if x + 1 < w:
                px[x + 1, y] = c
    return img


def main():
    img = gradient(W, H)
    d = ImageDraw.Draw(img, 'RGBA')

    # A teal bloom behind the headline's first line, so the top-left corner —
    # where the eye lands in a feed — is the brightest thing. Blurred hard:
    # drawn sharp, an ellipse this size reads as a circle somebody left on the
    # artwork rather than as light.
    bloom = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(bloom).ellipse([-300, -360, 700, 400], fill=CYAN + (34,))
    bloom = bloom.filter(ImageFilter.GaussianBlur(150))
    img = Image.alpha_composite(img.convert('RGBA'), bloom).convert('RGB')
    d = ImageDraw.Draw(img, 'RGBA')

    PAD = 76

    # ── the mark and the wordmark ────────────────────────────────────────────
    y = PAD
    if MARK.exists():
        mark = Image.open(MARK).convert('RGBA')
        size = 64
        mark = mark.resize((size, size), Image.LANCZOS)
        img.paste(mark, (PAD, y), mark)
        wm_x = PAD + size + 20
    else:
        wm_x = PAD
    f_wm = face('semibold', 31)
    d.text((wm_x, y + 16), WORDMARK, font=f_wm, fill=(255, 255, 255, 255))

    # ── the headline ────────────────────────────────────────────────────────
    f_h = face('semibold', 68)
    d.multiline_text((PAD, 214), HEADLINE, font=f_h, fill=(255, 255, 255),
                     spacing=18)

    # ── a rule, then the proof line ─────────────────────────────────────────
    d.rectangle([PAD, 432, PAD + 78, 436], fill=CYAN)

    f_f = face('regular', 25)
    d.multiline_text((PAD, 474), FOOTER, font=f_f,
                     fill=(214, 235, 232), spacing=12)

    # ── the domain, bottom right ────────────────────────────────────────────
    f_d = face('semibold', 25)
    txt = 'valwithproof.com'
    right = d.textlength(txt, font=f_d)
    d.text((W - PAD - right, H - PAD - 16), txt, font=f_d, fill=CYAN)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUT, 'PNG', optimize=True)
    kb = OUT.stat().st_size / 1024
    print(f'{OUT.relative_to(ROOT)}  {W}x{H}  {kb:.0f} KB')
    print(f'type set in: {FONT_USED}')
    if 'Liberation' in FONT_USED:
        print('  to get Plex: put IBMPlexSans-{Regular,SemiBold}.ttf in '
              'shell/assets/fonts/ and re-run')


if __name__ == '__main__':
    main()
