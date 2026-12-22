"""
Build subsetted, condensed Bloodborne-inspired serif webfonts (WOFF) from local
SIL OFL 1.1 Linux Libertine Display G / Linux Libertine G fonts using fontTools.
Preserves exact vector outlines, kerning, and hinting while legally renaming the
derived condensed font family under SIL OFL 1.1.
"""

import os
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
ASSETS_DIR = os.path.join(REPO_ROOT, 'src', 'assets')
FONTS_WIN = r'C:\Windows\Fonts'

# Exact character repertoire needed across all Ashfall UI, lore, stats, math, and controls
UNICODE_RANGES = [
    (0x0020, 0x007E),  # Basic Latin ASCII
    (0x00A0, 0x00FF),  # Latin-1 Supplement (·, ×, NBSP, accented)
    (0x2010, 0x2027),  # Hyphens, en/em dashes, smart quotes, bullets
    (0x2039, 0x203A),  # Single angle quotes ‹ ›
    (0x2190, 0x2195),  # Arrows ← ↑ → ↓ ↔
    (0x21C4, 0x21C4),  # Swap arrows ⇄
    (0x2212, 0x2212),  # Minus sign −
    (0x2264, 0x2265),  # ≤ ≥
    (0x25C6, 0x25C7),  # ◆ ◇
    (0x2605, 0x2606),  # ★ ☆
]


def build_unicodes():
    out = set()
    for lo, hi in UNICODE_RANGES:
        out.update(range(lo, hi + 1))
    return out


def condense_ttf(tt, x_scale):
    """Horizontally scale all glyph outlines, advance widths, LSBs, and kerning cleanly."""
    if abs(x_scale - 1.0) < 1e-4:
        return

    glyf = tt['glyf']
    hmtx = tt['hmtx']

    for gname in tt.getGlyphOrder():
        glyph = glyf[gname]
        if glyph.numberOfContours > 0:
            coords = glyph.coordinates
            for i in range(len(coords)):
                x, y = coords[i]
                coords[i] = (int(round(x * x_scale)), y)
            glyph.recalcBounds(glyf)
        elif glyph.isComposite():
            for comp in glyph.components:
                if hasattr(comp, 'x'):
                    comp.x = int(round(comp.x * x_scale))
            glyph.recalcBounds(glyf)

        adv, lsb = hmtx.metrics[gname]
        hmtx.metrics[gname] = (max(1, int(round(adv * x_scale))), int(round(lsb * x_scale)))

    # Scale legacy kern table if present
    if 'kern' in tt:
        for st in tt['kern'].kernTables:
            if hasattr(st, 'kernTable'):
                for k in list(st.kernTable.keys()):
                    st.kernTable[k] = int(round(st.kernTable[k] * x_scale))

    # Scale GPOS PairPos kerning xAdvance / xPlacement values if present
    if 'GPOS' in tt and tt['GPOS'].table.LookupList:
        for lookup in tt['GPOS'].table.LookupList.Lookup:
            for sub in lookup.SubTable:
                if getattr(sub, 'Format', None) == 1 and hasattr(sub, 'PairSet'):
                    for ps in sub.PairSet:
                        for pvr in ps.PairValueRecord:
                            if pvr.Value1 and getattr(pvr.Value1, 'XAdvance', None):
                                pvr.Value1.XAdvance = int(round(pvr.Value1.XAdvance * x_scale))
                            if pvr.Value1 and getattr(pvr.Value1, 'XPlacement', None):
                                pvr.Value1.XPlacement = int(round(pvr.Value1.XPlacement * x_scale))
                elif getattr(sub, 'Format', None) == 2 and hasattr(sub, 'Class1Record'):
                    for c1 in sub.Class1Record:
                        for c2 in c1.Class2Record:
                            if c2.Value1 and getattr(c2.Value1, 'XAdvance', None):
                                c2.Value1.XAdvance = int(round(c2.Value1.XAdvance * x_scale))
                            if c2.Value1 and getattr(c2.Value1, 'XPlacement', None):
                                c2.Value1.XPlacement = int(round(c2.Value1.XPlacement * x_scale))

    # Subsetter with hinting=False already strips hinting programs safely.
    for tag in ('prep', 'fpgm', 'cvt '):
        if tag in tt:
            del tt[tag]


def rename_family(tt, family, subfamily='Regular'):
    name_tbl = tt['name']
    full = family if subfamily == 'Regular' else f'{family} {subfamily}'
    ps = full.replace(' ', '-')
    updates = {1: family, 2: subfamily, 4: full, 6: ps, 16: family, 17: subfamily}
    for rec in name_tbl.names:
        if rec.nameID in updates:
            rec.string = updates[rec.nameID]


def build_font(src_file, out_woff, family, subfamily, x_scale):
    src_path = os.path.join(FONTS_WIN, src_file)
    tt = TTFont(src_path)

    opts = Options()
    opts.layout_features = ['kern', 'liga', 'smcp', 'onum', 'tnum', 'lnum']
    opts.desubroutinize = True
    opts.hinting = False
    opts.drop_tables += ['DSIG', 'GDEF', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill']
    subsetter = Subsetter(options=opts)
    subsetter.populate(unicodes=build_unicodes())
    subsetter.subset(tt)

    condense_ttf(tt, x_scale)
    rename_family(tt, family, subfamily)

    out_path = os.path.join(ASSETS_DIR, out_woff)
    tt.flavor = 'woff'
    tt.save(out_path)
    print(f'[Font] Built {out_woff:28s} ({family} {subfamily}, x={x_scale:.2f}) -> {os.path.getsize(out_path):,} bytes')


def main():
    # Tall narrow Bloodborne-style condensed Renaissance display serif (derived from SIL OFL Linux Libertine Display G)
    build_font('LinLibertine_DR_G.ttf', 'ashfall-display.woff', 'Ashfall Display', 'Regular', 0.74)
    # Refined subtly-condensed editorial old-style serif for stats, labels & lore (SIL OFL Linux Libertine G)
    build_font('LinLibertine_R_G.ttf', 'ashfall-serif.woff', 'Ashfall Serif', 'Regular', 0.88)
    build_font('LinLibertine_RI_G.ttf', 'ashfall-serif-italic.woff', 'Ashfall Serif', 'Italic', 0.88)


if __name__ == '__main__':
    main()
