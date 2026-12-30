"""Draw the hand-made figures (street, work programme, co-delivery) with a headless browser."""
import sys, asyncio, http.server, threading
from pathlib import Path
from playwright.async_api import async_playwright
root = str(Path(__file__).resolve().parents[2]); OUT = Path("figures"); OUT.mkdir(exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=root, **k)
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8123), Q); threading.Thread(target=srv.serve_forever, daemon=True).start()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); 
        for n, out in zip(sys.argv[1::2], sys.argv[2::2]):
            pg = await b.new_page(viewport=dict(width=1700, height=1000), device_scale_factor=2.4); pg.on("pageerror", lambda e: print("ERR", e)); pg.on("console", lambda m: print("LOG", m.text) if m.type == "error" else None)
            await pg.goto(f"http://127.0.0.1:8123/analysis/figures_html/{n}.html"); await pg.wait_for_selector("svg", state="attached"); await pg.wait_for_timeout(2500 if n == "fig_method" else 200); s = await pg.query_selector("#fig") or await pg.query_selector("svg"); bb = await s.bounding_box(); await s.screenshot(path=str(OUT / f"{out}.png")); 
            await pg.pdf(path=str(OUT / f"{out}.pdf"), width=f"{bb['width']}px", height=f"{bb['height']+1}px", print_background=True); print(out, bb)
        await b.close()
asyncio.run(main())
