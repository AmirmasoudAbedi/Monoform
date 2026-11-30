"""Generate Monoform's app, tray, and favicon artwork from the logo SVG.

The logo is a polygon-only SVG (absolute M/L commands and Z), so Pillow can
rasterize it directly at a high supersample factor without extra dependencies.
Run with: npm run generate:icon
"""

from pathlib import Path
import re

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[1]
LOGO_PATH = ROOT / 'public' / 'monoform-logo.svg'
ICON_PATH = ROOT / 'assets' / 'monoform-icon.ico'
ICON_PNG_PATH = ROOT / 'assets' / 'monoform-icon.png'
TRAY_PATH = ROOT / 'assets' / 'tray-icon.ico'
TRAY_PNG_PATH = ROOT / 'assets' / 'tray-icon.png'
MARK_PATH = ROOT / 'public' / 'monoform-mark.svg'

BACKGROUND = '#1d1d1b'
FOREGROUND = '#f3f3ef'
APP_ICON_SIZE = 1024
APP_GLYPH_WIDTH = 780
TRAY_GLYPH_RATIO = 0.8
MARK_SIZE = 64
MARK_GLYPH_RATIO = 0.76
SUPERSAMPLE = 4

ICON_SIZES = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
TRAY_SIZES = [(16, 16), (20, 20), (24, 24), (32, 32), (40, 40), (48, 48), (64, 64)]


def load_subpaths():
    svg = LOGO_PATH.read_text(encoding='utf-8')
    match = re.search(r'\bd="([^"]+)"', svg)
    if not match:
        raise SystemExit(f'No path data found in {LOGO_PATH}.')
    path_data = match.group(1)

    subpaths = []
    for chunk in path_data.split('Z'):
        numbers = [float(value) for value in re.findall(r'-?\d+(?:\.\d+)?', chunk)]
        if len(numbers) >= 6:
            subpaths.append(list(zip(numbers[0::2], numbers[1::2])))
    if not subpaths:
        raise SystemExit(f'No polygon subpaths found in {LOGO_PATH}.')
    return path_data, subpaths


def bounds(points):
    xs = [point[0] for point in points]
    ys = [point[1] for point in points]
    return min(xs), max(xs), min(ys), max(ys)


def draw_glyph(size, subpaths, glyph_ratio, background=BACKGROUND, foreground=FOREGROUND):
    """Draw the glyph centered in a square tile, at a high resolution."""
    points = [point for subpath in subpaths for point in subpath]
    min_x, max_x, min_y, max_y = bounds(points)
    scale = size * glyph_ratio / (max_x - min_x)
    offset_x = (size - (max_x - min_x) * scale) / 2 - min_x * scale
    offset_y = (size - (max_y - min_y) * scale) / 2 - min_y * scale

    canvas_size = size * SUPERSAMPLE
    canvas = Image.new('RGBA', (canvas_size, canvas_size), background)
    draw = ImageDraw.Draw(canvas)
    for subpath in subpaths:
        scaled = [
            (
                round((offset_x + x * scale) * SUPERSAMPLE),
                round((offset_y + y * scale) * SUPERSAMPLE),
            )
            for x, y in subpath
        ]
        draw.polygon(scaled, fill=foreground)
    return canvas.resize((size, size), Image.Resampling.LANCZOS)


def save_ico(image, target, sizes):
    target.parent.mkdir(parents=True, exist_ok=True)
    image.save(target, format='ICO', sizes=sizes)
    print(f'Generated {target.relative_to(ROOT)}')


def make_mark_svg(path_data, subpaths):
    points = [point for subpath in subpaths for point in subpath]
    min_x, max_x, min_y, max_y = bounds(points)
    scale = MARK_SIZE * MARK_GLYPH_RATIO / (max_x - min_x)
    offset_x = (MARK_SIZE - (max_x - min_x) * scale) / 2 - min_x * scale
    offset_y = (MARK_SIZE - (max_y - min_y) * scale) / 2 - min_y * scale
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" '
        f'viewBox="0 0 {MARK_SIZE} {MARK_SIZE}" width="{MARK_SIZE}" '
        f'height="{MARK_SIZE}" role="img" aria-labelledby="title">\n'
        '  <title id="title">Monoform</title>\n'
        f'  <rect width="{MARK_SIZE}" height="{MARK_SIZE}" fill="{BACKGROUND}"/>\n'
        f'  <g transform="translate({offset_x:.3f} {offset_y:.3f}) '
        f'scale({scale:.6f})">\n'
        f'    <path fill="{FOREGROUND}" fill-rule="evenodd" clip-rule="evenodd" '
        f'd="{path_data}"/>\n'
        '  </g>\n'
        '</svg>\n'
    )


def main():
    path_data, subpaths = load_subpaths()
    full_icon = draw_glyph(
        APP_ICON_SIZE,
        subpaths,
        APP_GLYPH_WIDTH / APP_ICON_SIZE,
    )
    ICON_PNG_PATH.parent.mkdir(parents=True, exist_ok=True)
    full_icon.save(ICON_PNG_PATH, format='PNG')
    print(f'Generated {ICON_PNG_PATH.relative_to(ROOT)}')
    save_ico(full_icon, ICON_PATH, ICON_SIZES)

    tray_icon = draw_glyph(256, subpaths, TRAY_GLYPH_RATIO)
    tray_icon.save(TRAY_PNG_PATH, format='PNG')
    print(f'Generated {TRAY_PNG_PATH.relative_to(ROOT)}')
    save_ico(tray_icon, TRAY_PATH, TRAY_SIZES)

    MARK_PATH.write_text(make_mark_svg(path_data, subpaths), encoding='utf-8')
    print(f'Generated {MARK_PATH.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
