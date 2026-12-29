"""Export the README cards from Signal Quest with transparent rounded corners.

Install FFmpeg, run python -m pip install playwright and python -m playwright install chromium
once, then python tools/render_cards.py from the profile repository.
"""
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def export_card(element, name):
    screenshot = element.screenshot(omit_background=True)
    subprocess.run([
        "ffmpeg", "-v", "error", "-y", "-i", "pipe:0", "-c:v", "libwebp",
        "-quality", "81", "-compression_level", "6", str(ROOT / "art" / f"{name}.webp")
    ], input=screenshot, check=True)


def main():
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch()
        except Exception:
            browser = pw.chromium.launch(channel="msedge")
        page = browser.new_page(viewport={"width": 1240, "height": 1024},
                                device_scale_factor=2, reduced_motion="reduce")
        page.goto((ROOT / "docs/index.html").as_uri())
        page.add_style_tag(content="""
            body { background:transparent }
            .cover,.card { border:none; box-shadow:none }
            .card { border-radius:32px }
            #switchCover { display:none }
        """)
        for name in ("sky", "archive", "rescue"):
            export_card(page.locator(f'.card[href="#{name}"]'), name)
        export_card(page.locator(".cover"), "cover")
        browser.close()


if __name__ == "__main__":
    main()
