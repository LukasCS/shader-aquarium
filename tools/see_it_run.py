"""Opens the gallery in a headless Chrome, checks that all shaders compiled and that every tile shows a picture.

Use: python tools/see_it_run.py [url]     (needs: pip install playwright, and Chrome installed)
Without a url the script serves web/ itself. Pictures go to shots/. Ends with exit code 1 when a check fails.
"""
import functools
import http.server
import pathlib
import sys
import threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = ROOT / "shots"
SHOTS.mkdir(exist_ok=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = None
if len(sys.argv) > 1:
    url = sys.argv[1]
else:
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT / "web")))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_address[1]}/"

# For each tile: how many different colours are among 400 sampled pixels. A blank tile has 1.
COLOURS = """() => [...document.querySelectorAll('.tile canvas')].map(c => {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, seen = new Set();
  for (let i = 0; i < 400; i++) { const k = Math.floor(i * d.length / 4 / 400) * 4; seen.add(d[k] << 16 | d[k + 1] << 8 | d[k + 2]); }
  return seen.size; })"""

failed = False
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)
        page = browser.new_page(viewport={"width": 1280, "height": 1000})
        errors = []
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        page.wait_for_function("window.aquarium !== undefined", timeout=20000)
        page.wait_for_timeout(1500)
        programs = page.evaluate("window.aquarium.programs")
        colours = page.evaluate(COLOURS)
        for prog, n in zip(programs, colours):
            good = prog["ok"] and n > 20
            failed = failed or not good
            print(f"{'ok  ' if good else 'FAIL'} {prog['name']:<20} colours in tile: {n:<4} {prog['error'] or ''}")
        page.screenshot(path=str(SHOTS / "gallery.png"), full_page=True)
        for number in (1, 8, 5):
            page.locator(".tile").nth(number - 1).click()
            page.wait_for_timeout(1500)
            page.screenshot(path=str(SHOTS / f"view_{number}.png"))
            print("large view", number, "|", page.locator("#v-name").inner_text(), "|", page.locator("#v-meta").inner_text())
            page.keyboard.press("Escape")
        print("errors", errors)
        failed = failed or bool(errors)
        browser.close()
finally:
    if server:
        server.shutdown()
sys.exit(1 if failed else 0)
