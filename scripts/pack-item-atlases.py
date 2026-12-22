"""
Supersample Blender 512x512 RGBA studio renders cleanly (premultiplied-alpha safe)
into 256x256 RGBA atlas cells and pack equipment.webp, relics.webp, armory.webp,
plus a dark-slot inspection contact sheet.
"""

import os
from PIL import Image, ImageDraw, ImageFilter

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
RENDER_DIR = os.path.join(REPO_ROOT, '.tmp-blender-studio', 'renders')
ASSETS_DIR = os.path.join(REPO_ROOT, 'src', 'assets')
SHEET_PATH = os.path.join(REPO_ROOT, '.tmp-blender-studio', 'contact_sheet.png')

CELL = 256

ATLASES = {
    'equipment.webp': (2, 2, ['badge', 'flask', 'lantern', 'axe']),
    'relics.webp': (2, 2, ['clue0', 'clue1', 'clue2', 'sallet']),
    'armory.webp': (3, 3, [
        'pike_pole', 'sledge', 'thurible',
        'coat_choir', 'plate_bell', 'oil_vial',
        'parish_key', 'remnant_fiend', 'remnant_bell',
    ]),
}


def load_and_downsample(item_id):
    p = os.path.join(RENDER_DIR, f'{item_id}.png')
    im = Image.open(p).convert('RGBA')

    # Add subtle alpha-safe optical halation ONLY around genuinely saturated emissive pixels
    # (embers / ghost flame / stained glass), NEVER around neutral metallic specular highlights!
    w, h = im.size
    px = im.load()
    emissive = Image.new('RGB', (w, h), (0, 0, 0))
    epx = emissive.load()
    for y in range(h):
        for x in range(w):
            rv, gv, bv, av = px[x, y]
            if av < 24:
                continue
            hi = max(rv, gv, bv)
            lo = min(rv, gv, bv)
            sat = (hi - lo) / max(1, hi)
            # Only bloom hot saturated emissives (fire orange-red or ghost-flame cyan-blue)
            if hi > 205 and sat > 0.32:
                gain = min(1.0, (hi - 205) / 48.0) * min(1.0, (sat - 0.32) / 0.35)
                epx[x, y] = (int(rv * gain), int(gv * gain), int(bv * gain))
    glow_img = emissive.filter(ImageFilter.GaussianBlur(radius=7))

    # Premultiplied-alpha safe resize from 512 -> 256 (zero dark edge halos)
    gpx = glow_img.load()
    premul = Image.new('RGBA', (w, h))
    ppx = premul.load()
    for y in range(h):
        for x in range(w):
            rv, gv, bv, av = px[x, y]
            hr, hg, hb = gpx[x, y]
            hlum = max(hr, hg, hb)
            af = av / 255.0
            pr = min(255, int(rv * af + hr * 0.30))
            pg = min(255, int(gv * af + hg * 0.30))
            pb = min(255, int(bv * af + hb * 0.30))
            na = min(255, max(av, int(hlum * 0.38)))
            ppx[x, y] = (pr, pg, pb, na)

    resized = premul.resize((CELL, CELL), Image.Resampling.LANCZOS)
    # Un-premultiply back to straight RGBA for clean WebP encoding
    out = Image.new('RGBA', (CELL, CELL))
    rpx = resized.load()
    opx = out.load()
    for y in range(CELL):
        for x in range(CELL):
            pr, pg, pb, av = rpx[x, y]
            if av == 0:
                opx[x, y] = (0, 0, 0, 0)
            else:
                inv = 255.0 / av
                opx[x, y] = (
                    min(255, int(pr * inv + 0.5)),
                    min(255, int(pg * inv + 0.5)),
                    min(255, int(pb * inv + 0.5)),
                    av,
                )
    return out


def main():
    cells = {}
    for fname, (cols, rows, ids) in ATLASES.items():
        atlas = Image.new('RGBA', (cols * CELL, rows * CELL), (0, 0, 0, 0))
        for idx, item_id in enumerate(ids):
            cell_im = load_and_downsample(item_id)
            cells[item_id] = cell_im
            cx = (idx % cols) * CELL
            cy = (idx // cols) * CELL
            atlas.paste(cell_im, (cx, cy))
        out_path = os.path.join(ASSETS_DIR, fname)
        atlas.save(out_path, format='WEBP', quality=92, method=6)
        print(f'[Atlas] Wrote {fname:16s} ({cols * CELL}x{rows * CELL}) -> {os.path.getsize(out_path):,} bytes')

    # Build a dark Bloodborne-slot contact sheet for visual QA of all 17 icons
    ordered = [
        'badge', 'flask', 'lantern', 'axe',
        'clue0', 'clue1', 'clue2', 'sallet',
        'pike_pole', 'sledge', 'thurible', 'coat_choir',
        'plate_bell', 'oil_vial', 'parish_key', 'remnant_fiend',
        'remnant_bell',
    ]
    tile = 210
    pad = 16
    cols = 5
    rows = (len(ordered) + cols - 1) // cols
    sheet = Image.new('RGB', (pad + cols * (tile + pad), pad + rows * (tile + pad + 22)), (8, 10, 13))
    draw = ImageDraw.Draw(sheet)
    for idx, item_id in enumerate(ordered):
        c = idx % cols
        r = idx // cols
        x0 = pad + c * (tile + pad)
        y0 = pad + r * (tile + pad + 22)
        draw.rectangle([x0, y0, x0 + tile, y0 + tile], fill=(14, 17, 21), outline=(72, 82, 92), width=1)
        im = cells[item_id].resize((tile - 12, tile - 12), Image.Resampling.LANCZOS)
        sheet.paste(im, (x0 + 6, y0 + 6), im)
        draw.text((x0 + 6, y0 + tile + 4), item_id, fill=(190, 200, 210))
    sheet.save(SHEET_PATH)
    print(f'[QA] Wrote contact sheet -> {SHEET_PATH}')


if __name__ == '__main__':
    main()
