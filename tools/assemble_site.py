#!/usr/bin/env python3
"""Assemble the companion, the built book and the legacy page redirects."""

from html import escape
import json
from pathlib import Path
from posixpath import relpath
import shutil
from tempfile import TemporaryDirectory
from urllib.parse import quote


ROOT = Path(__file__).resolve().parents[1]
BOOK = ROOT / "_build/html"
SOURCE = ROOT / "site"
VIEWER = SOURCE / "media/viewer"
DESTINATION = ROOT / "_site"


def redirect(target):
    url = escape(target, quote=True)
    js_url = json.dumps(target)
    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Reproduce the paper</title>
  <script>location.replace({js_url} + location.search + location.hash);</script>
  <noscript><meta http-equiv="refresh" content="0; url={url}"></noscript>
  <link rel="canonical" href="{url}">
</head>
<body>
  <p><a href="{url}">Continue to the notebook section</a></p>
</body>
</html>
"""


def site_bar(root):
    """The companion navigation, placed above every notebook page."""
    links = [("", "Home"), ("histology.html", "Histology and model"), ("reproduce/", "Reproduce the paper"), ("cite.html", "Cite")]
    nav = "".join(
        f'<a href="{root}{href}"{" aria-current=\"page\"" if href == "reproduce/" else ""}>{label}</a>'
        for href, label in links
    )
    return (
        '<header class="site-bar"><div class="site-bar-inner">'
        f'<a class="site-bar-brand" href="{root}"><img src="{root}media/logo/softened-wall.svg" width="26" height="26" alt="">'
        '<span>A computational model of soft fibroblastic foci in lung fibrosis</span></a>'
        f'<nav aria-label="Main navigation">{nav}</nav></div></header>'
    )


def add_site_bar(book):
    count = 0
    for page in book.rglob("*.html"):
        parts = page.relative_to(book).parts
        if any(part.startswith(("_", ".")) for part in parts[:-1]):
            continue
        html = page.read_text(encoding="utf-8")
        body = html.find("<body")
        if body < 0 or 'class="site-bar"' in html:
            continue
        end = html.index(">", body) + 1
        depth = len(parts) - 1
        root = "../" * (depth + 1)
        page.write_text(html[:end] + site_bar(root) + html[end:], encoding="utf-8")
        count += 1
    return count


def assemble():
    if not (BOOK / "index.html").is_file():
        raise FileNotFoundError("Build the Jupyter Book before assembling the site.")
    manifest = json.loads((VIEWER / "manifest.json").read_text())
    files = ["manifest.json", "curves.json", *(item["binary"] for item in manifest["boundaries"].values())]
    pages = sorted(
        p.relative_to(BOOK) for p in BOOK.rglob("*.html")
        if not any(part.startswith(("_", ".")) for part in p.relative_to(BOOK).parts[:-1])
    )

    with TemporaryDirectory(prefix=".assemble-", dir=ROOT) as temp:
        staging = Path(temp) / "site"
        shutil.copytree(SOURCE, staging, ignore=shutil.ignore_patterns(".DS_Store"))
        shutil.copytree(BOOK, staging / "reproduce", ignore=shutil.ignore_patterns(".DS_Store"))
        add_site_bar(staging / "reproduce")
        logo = staging / "media/logo"
        logo.mkdir(parents=True)
        shutil.copy2(ROOT / "media/logo/softened-wall.svg", logo)
        missing = [name for name in files if not (staging / "media/viewer" / name).is_file()]
        if missing:
            raise FileNotFoundError(f"Missing viewer data {missing}. Run the export tools first.")

        for page in pages:
            if page == Path("index.html"):
                continue
            output = staging / page
            if output.exists():
                raise FileExistsError(f"A companion page overlaps the legacy book URL {page}.")
            target = quote(relpath(Path("reproduce") / page, page.parent))
            output.parent.mkdir(parents=True, exist_ok=True)
            output.write_text(redirect(target), encoding="utf-8")

        previous = Path(temp) / "previous"
        if DESTINATION.exists():
            if DESTINATION.is_symlink() or not DESTINATION.is_dir():
                raise ValueError(f"{DESTINATION} must be a site directory.")
            DESTINATION.rename(previous)
        try:
            staging.rename(DESTINATION)
        except OSError:
            if previous.exists():
                previous.rename(DESTINATION)
            raise
    print(f"Assembled {DESTINATION.relative_to(ROOT)}/ with {len(pages) - 1} legacy page redirects.")
    for page in pages:
        if page != Path("index.html"):
            print(f"  {page.as_posix()} -> reproduce/{page.as_posix()}")


if __name__ == "__main__":
    assemble()
