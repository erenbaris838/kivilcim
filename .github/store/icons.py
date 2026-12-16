"""Draw Kıvılcım PNG icons (same design as icon.svg). Usage: python icons.py OUTDIR"""
import math, sys
from PIL import Image, ImageDraw, ImageFilter

def radial(S, c0, c1, cx=0.5, cy=0.45, r=0.7):
    g = Image.new('RGBA', (S, S)); px = g.load()
    for y in range(0, S, 2):
        for x in range(0, S, 2):
            t = min(1, math.hypot(x / S - cx, y / S - cy) / r)
            col = tuple(int(c0[i] + (c1[i] - c0[i]) * t) for i in range(3)) + (255,)
            px[x, y] = col; px[min(S - 1, x + 1), y] = col; px[x, min(S - 1, y + 1)] = col; px[min(S - 1, x + 1), min(S - 1, y + 1)] = col
    return g

def draw(size, maskable=False, bg=True):
    S = 4 * size if size < 256 else 2 * size
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    u = S / 512
    if bg:
        mask = Image.new('L', (S, S), 0); md = ImageDraw.Draw(mask)
        if maskable: md.rectangle([0, 0, S, S], fill=255)
        else: md.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(112 * u), fill=255)
        img.paste(radial(S, (42, 47, 110), (10, 15, 34)), (0, 0), mask)
    sc = 0.8 if maskable else 1.0
    o = S * (1 - sc) / 2; v = u * sc
    P = lambda x, y: (o + x * v, o + y * v)
    glow = Image.new('RGBA', (S, S), (0, 0, 0, 0)); gd = ImageDraw.Draw(glow)
    (x0, y0), (x1, y1) = P(256 - 150, 262 - 150), P(256 + 150, 262 + 150); gd.ellipse([x0, y0, x1, y1], fill=(255, 170, 60, 150))
    glow = glow.filter(ImageFilter.GaussianBlur(40 * v)); img = Image.alpha_composite(img, glow)
    rays = Image.new('RGBA', (S, S), (0, 0, 0, 0)); rd = ImageDraw.Draw(rays)
    for i in range(8):
        a = i * math.pi / 4 - math.pi / 2; L = 205 if i % 2 == 0 else 165; w = 0.11
        pts = [P(256 + math.cos(a - w) * 95, 262 + math.sin(a - w) * 95), P(256 + math.cos(a) * L, 262 + math.sin(a) * L), P(256 + math.cos(a + w) * 95, 262 + math.sin(a + w) * 95)]
        rd.polygon(pts, fill=(255, 226, 122, 235 if i % 2 == 0 else 190))
    img = Image.alpha_composite(img, rays)
    core = Image.new('RGBA', (S, S), (0, 0, 0, 0)); cd = ImageDraw.Draw(core)
    (x0, y0), (x1, y1) = P(256 - 99, 262 - 99), P(256 + 99, 262 + 99); cd.ellipse([x0, y0, x1, y1], fill=(224, 160, 32, 255))
    (x0, y0), (x1, y1) = P(256 - 93, 262 - 93), P(256 + 93, 262 + 93); cd.ellipse([x0, y0, x1, y1], fill=(255, 196, 58, 255))
    (x0, y0), (x1, y1) = P(256 - 70, 250 - 72), P(256 + 60, 250 + 58); cd.ellipse([x0, y0, x1, y1], fill=(255, 236, 160, 255))
    (x0, y0), (x1, y1) = P(256 - 40, 236 - 40), P(256 + 20, 236 + 20); cd.ellipse([x0, y0, x1, y1], fill=(255, 252, 235, 255))
    img = Image.alpha_composite(img, core); d = ImageDraw.Draw(img)
    for ex in (226, 286):
        (x0, y0), (x1, y1) = P(ex - 13, 252 - 19), P(ex + 13, 252 + 19); d.ellipse([x0, y0, x1, y1], fill=(42, 22, 64))
        (x0, y0), (x1, y1) = P(ex - 9, 245 - 5), P(ex + 1, 245 + 5); d.ellipse([x0, y0, x1, y1], fill=(255, 255, 255))
    (x0, y0), (x1, y1) = P(234, 270), P(278, 306); d.arc([x0, y0, x1, y1], 20, 160, fill=(42, 22, 64), width=max(2, int(7 * v)))
    return img.resize((size, size), Image.LANCZOS)

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else '.'
    draw(192).save(f'{out}/icon-192.png'); draw(512).save(f'{out}/icon-512.png'); draw(512, True).save(f'{out}/icon-maskable-512.png')
    print('icons ok')
