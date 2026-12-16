"""Microsoft Store tile images for the packaged Windows app. Usage: python appx_assets.py OUTDIR"""
import os, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from icons import draw

BG = (10, 15, 34, 255)
def tile(w, h, icon_frac, out):
    img = Image.new('RGBA', (w, h), BG)
    s = max(16, int(min(w, h) * icon_frac))
    ic = draw(s, bg=False)
    img.alpha_composite(ic, ((w - s) // 2, (h - s) // 2))
    img.save(out)

if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    draw(50).save(os.path.join(out, 'StoreLogo.png'))
    draw(44).save(os.path.join(out, 'Square44x44Logo.png'))
    tile(150, 150, 0.8, os.path.join(out, 'Square150x150Logo.png'))
    tile(310, 150, 0.8, os.path.join(out, 'Wide310x150Logo.png'))
    tile(310, 310, 0.74, os.path.join(out, 'LargeTile.png'))
    tile(71, 71, 0.84, os.path.join(out, 'SmallTile.png'))
    tile(620, 300, 0.66, os.path.join(out, 'SplashScreen.png'))
    print('appx assets written to', out)
