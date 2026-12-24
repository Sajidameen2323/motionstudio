"""Turns the engine's display fonts into letter outlines for Text3D.

Baked once, because the usual 3D font loader downloads code while rendering, and renders must work
offline. Run `python packages/engine/fonts/build.py` after a change. Needs: pip install fonttools brotli skia-pathops
"""
import json
from pathlib import Path

from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from pathops import Path as Shape

HERE = Path(__file__).parent
FONTS = HERE.parents[2] / "node_modules/@fontsource-variable"
TEXT = "".join(map(chr, range(32, 127))) + "£€©®°±×÷–—‘’“”…•ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØÙÚÛÜÝßàáâãäåæçèéêëìíîïñòóôõöøùúûüýÿ"


class Outline(BasePen):
    """Writes the command letters that three's FontLoader reads: end points come first."""

    def __init__(self, glyphs):
        super().__init__(glyphs)
        self.parts = []

    def add(self, letter, *points):
        self.parts.append(letter)
        self.parts.extend(f"{value:.2f}".rstrip("0").rstrip(".") for point in points for value in point)

    def _moveTo(self, p):
        self.add("m", p)

    def _lineTo(self, p):
        self.add("l", p)

    def _qCurveToOne(self, control, end):
        self.add("q", end, control)

    def _curveToOne(self, a, b, end):
        self.add("b", end, a, b)


def bake(package, family, weight=700):
    files = FONTS / package / "files"
    if files.exists():
        font = instancer.instantiateVariableFont(TTFont(files / f"{package}-latin-wght-normal.woff2"), {"wght": weight})
    else:  # Fonts with a single weight.
        font = TTFont(FONTS.parent / "@fontsource" / package / "files" / f"{package}-latin-{weight}-normal.woff2")
    glyphs, names = font.getGlyphSet(), font.getBestCmap()
    out = {}
    for letter in TEXT:
        name = names.get(ord(letter))
        if name is None:
            continue
        # Variable fonts draw strokes across each other, and a crossing outline is filled in when it gets depth.
        shape = Shape()
        glyphs[name].draw(shape.getPen(glyphSet=glyphs))
        shape.simplify(fix_winding=True, clockwise=shape.clockwise)
        pen = Outline(glyphs)
        shape.draw(pen)
        out[letter] = {"ha": round(glyphs[name].width), "o": " ".join(pen.parts)}
    head, hhea = font["head"], font["hhea"]
    data = {
        "familyName": family, "resolution": head.unitsPerEm, "underlineThickness": 50,
        "boundingBox": {"xMin": head.xMin, "xMax": head.xMax, "yMin": hhea.descent, "yMax": hhea.ascent},
        "glyphs": out,
    }
    target = HERE / f"{package}.json"
    target.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8", newline="\n")
    print(target.name, len(out), "letters", target.stat().st_size // 1024, "KB")


# The display font of every style, at the weight the style uses.
bake("fredoka", "Fredoka")
bake("bricolage-grotesque", "Bricolage Grotesque")
bake("unbounded", "Unbounded")
bake("syne", "Syne", 800)
bake("shantell-sans", "Shantell Sans")
bake("grandstander", "Grandstander", 800)
bake("lexend", "Lexend")
bake("marcellus", "Marcellus", 400)
bake("libre-franklin", "Libre Franklin", 800)
bake("big-shoulders", "Big Shoulders", 900)
bake("literata", "Literata", 800)
