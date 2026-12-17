"""Store screenshots for Kıvılcım. Env: APP, OUT, LANGS, SIZE."""
import asyncio, os
from playwright.async_api import async_playwright
APP = os.environ.get('APP', 'http://localhost:8765/')
OUT = os.environ.get('OUT', 'shots')
LANGS = os.environ.get('LANGS', 'en,tr').split(',')
SIZE = tuple(int(x) for x in os.environ.get('SIZE', '1920x1080').split('x'))
SCENES = [('1-swarm', 'meadow'), ('2-boss', 'boss'), ('3-caves', 'cave'), ('4-volcano', 'volcano'), ('5-levelup', 'levelup'), ('6-heroes', 'chars'), ('7-upgrades', 'shop'), ('8-title', 'title'), ('9-lake', 'lake'), ('10-achievements', 'achs'), ('bg-art', 'artbg')]
async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for lang in LANGS:
            for fname, scene in SCENES:
                ctx = await b.new_context(viewport={'width': SIZE[0], 'height': SIZE[1]}, device_scale_factor=1, locale=lang)
                pg = await ctx.new_page()
                errs = []
                pg.on('pageerror', lambda e: errs.append(str(e)))
                await pg.goto(APP + '?lang=' + lang)
                await pg.wait_for_function('window.__kv')
                await pg.wait_for_timeout(600)
                await pg.evaluate(f"() => window.__kv.shot('{scene}')")
                await pg.wait_for_timeout(900)
                path = os.path.join(OUT, f'{lang}-{fname}.png')
                await pg.screenshot(path=path)
                print(path, errs)
                if errs: raise SystemExit('page errors: ' + '; '.join(errs))
                await ctx.close()
        await b.close()
asyncio.run(main())
