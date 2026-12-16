"""Store logos and hero art for Kıvılcım (poster 2:3, box 1:1, hero 16:9). Usage: python art.py DIR (DIR holds en-bg-art.png)."""
import os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont
sys.path.insert(0, os.path.dirname(__file__))
from icons import draw

def font(size):
    for f in ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/noto/NotoSans-Black.ttf', '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf', 'C:/Windows/Fonts/segoeuib.ttf']:
        if os.path.exists(f): return ImageFont.truetype(f, size)
    return ImageFont.load_default()

def cover(src, w, h):
    s = max(w / src.width, h / src.height)
    im = src.resize((int(src.width * s) + 1, int(src.height * s) + 1), Image.LANCZOS)
    x, y = (im.width - w) // 2, (im.height - h) // 2
    return im.crop((x, y, x + w, y + h))

def title(img, cx, cy, size):
    d = ImageDraw.Draw(img)
    f1, f2 = font(size), font(int(size * 0.3))
    for text, f, y, fill in [('Kıvılcım', f1, cy, (255, 216, 74)), ('SWARM SURVIVORS', f2, cy + int(size * 1.12), (215, 222, 255))]:
        bb = d.textbbox((0, 0), text, font=f); tw = bb[2] - bb[0]
        sh = Image.new('RGBA', img.size, (0, 0, 0, 0)); ImageDraw.Draw(sh).text((cx - tw // 2, y + 6), text, font=f, fill=(0, 0, 0, 220))
        img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(10)))
        d.text((cx - tw // 2, y), text, font=f, fill=fill, stroke_width=max(2, size // 40), stroke_fill=(120, 50, 0))

def make(bg, w, h, icon_frac, icon_y, title_y, tsize):
    img = cover(bg, w, h).convert('RGBA').filter(ImageFilter.GaussianBlur(2))
    shade = Image.new('RGBA', (w, h), (10, 15, 34, 110)); img.alpha_composite(shade)
    s = int(min(w, h) * icon_frac); ic = draw(s, bg=False)
    img.alpha_composite(ic, ((w - s) // 2, int(icon_y - s / 2)))
    title(img, w // 2, int(title_y), tsize)
    return img.convert('RGB')

if __name__ == '__main__':
    d = sys.argv[1]
    src = os.path.join(d, 'en-bg-art.png')
    bg = Image.open(src) if os.path.exists(src) else Image.new('RGB', (1920, 1080), (10, 15, 34))
    make(bg, 1440, 2160, 0.62, 860, 1340, 190).save(os.path.join(d, 'poster-1440x2160.png'))
    make(bg, 2160, 2160, 0.42, 820, 1260, 220).save(os.path.join(d, 'box-2160x2160.png'))
    make(bg, 3840, 2160, 0.36, 760, 1180, 260).save(os.path.join(d, 'hero-3840x2160.png'))
    print('art ok')
