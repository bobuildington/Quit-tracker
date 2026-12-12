#!/usr/bin/env python3
"""Build a single searchable JSON index from an official Python HTML docs ZIP.

Usage:
  python scripts/build_docs_index.py --version 3.14
  python scripts/build_docs_index.py --version 3.14 --archive /path/to/python-3.14-docs-html.zip
"""
from __future__ import annotations

import argparse
import html
import json
import re
import urllib.request
import zipfile
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path


class DocumentationText(HTMLParser):
    SKIP_TAGS = {"script", "style", "noscript", "svg", "nav", "header", "footer"}
    VOID_TAGS = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}
    SKIP_CLASSES = {
        "sphinxsidebar", "related", "headerlink", "footer", "wy-nav-side",
        "wy-side-nav-search", "breadcrumbs", "viewcode-link",
    }

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self.title_parts: list[str] = []
        self.in_title = False
        self.stack: list[tuple[str, bool]] = []

    def _inside_skipped_element(self) -> bool:
        return bool(self.stack and self.stack[-1][1])

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attrs_map = dict(attrs)
        classes = set((attrs_map.get("class") or "").split())
        inherited_skip = self._inside_skipped_element()
        skip = inherited_skip or tag in self.SKIP_TAGS or bool(classes & self.SKIP_CLASSES)
        if tag not in self.VOID_TAGS:
            self.stack.append((tag, skip))
        if tag == "title" and not skip:
            self.in_title = True
        if not skip and tag in {"p", "div", "section", "article", "li", "dd", "dt", "h1", "h2", "h3", "h4", "pre", "tr"}:
            self.parts.append(" ")

    def handle_endtag(self, tag: str) -> None:
        if tag == "title":
            self.in_title = False
        for index in range(len(self.stack) - 1, -1, -1):
            if self.stack[index][0] == tag:
                del self.stack[index:]
                break
        if not self._inside_skipped_element() and tag in {"p", "div", "section", "article", "li", "dd", "dt", "h1", "h2", "h3", "h4", "pre", "tr"}:
            self.parts.append(" ")

    def handle_data(self, data: str) -> None:
        if self.in_title and not self._inside_skipped_element():
            self.title_parts.append(data)
        if not self._inside_skipped_element():
            self.parts.append(data)

def parse_page(source: str, fallback_title: str) -> tuple[str, str]:
    parser = DocumentationText()
    parser.feed(source)
    title = re.sub(r"\s+", " ", html.unescape(" ".join(parser.title_parts))).strip()
    text = re.sub(r"\s+", " ", html.unescape(" ".join(parser.parts))).strip()
    if not title:
        heading = re.search(r"<h1[^>]*>(.*?)</h1>", source, re.I | re.S)
        if heading:
            title = re.sub(r"<[^>]+>", " ", heading.group(1))
            title = re.sub(r"\s+", " ", html.unescape(title)).strip()
    return title or fallback_title, text


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--version", required=True, help="Python documentation minor version, e.g. 3.14")
    parser.add_argument("--archive", type=Path, help="Use an already-downloaded official HTML ZIP")
    parser.add_argument("--output", type=Path, help="Output JSON path")
    args = parser.parse_args()

    if not re.fullmatch(r"3\.\d+", args.version):
        parser.error("--version must look like 3.14")
    archive = args.archive
    if archive is None:
        url = f"https://docs.python.org/{args.version}/archives/python-{args.version}-docs-html.zip"
        archive = Path(f"/tmp/python-{args.version}-docs-html.zip")
        print(f"Downloading {url}", flush=True)
        urllib.request.urlretrieve(url, archive)

    output = args.output or Path(f"docs/indexes/python-{args.version}.json")
    output.parent.mkdir(parents=True, exist_ok=True)
    prefix = f"python-{args.version}-docs-html/"
    pages: list[dict[str, str]] = []
    with zipfile.ZipFile(archive) as bundle:
        names = [
            name for name in bundle.namelist()
            if name.lower().endswith((".html", ".htm"))
            and "/_sources/" not in name
            and not name.rsplit("/", 1)[-1].startswith("_")
        ]
        if not any(prefix in name for name in names):
            raise SystemExit(f"Archive does not contain the expected {prefix} directory.")
        for number, name in enumerate(names, 1):
            raw = bundle.read(name)
            source = raw.decode("utf-8", errors="replace")
            relative = name.split(prefix, 1)[-1]
            title, text = parse_page(source, relative.rsplit("/", 1)[-1])
            if len(text) < 60:
                continue
            pages.append({
                "path": relative,
                "title": title,
                "text": text.lower(),
                "snippet": text[:360],
            })
            if number % 250 == 0:
                print(f"Processed {number:,} / {len(names):,} HTML files", flush=True)

    if not pages:
        raise SystemExit("No searchable documentation pages were found.")
    payload = {
        "format": "python-studio-docs-index",
        "schema": 1,
        "version": args.version,
        "source": f"https://docs.python.org/{args.version}/",
        "generated": datetime.now(timezone.utc).isoformat(),
        "pageCount": len(pages),
        "pages": pages,
    }
    output.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    size_mb = output.stat().st_size / (1024 * 1024)
    print(f"Wrote {len(pages):,} pages ({size_mb:.1f} MiB) to {output}", flush=True)


if __name__ == "__main__":
    main()
