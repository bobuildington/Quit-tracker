#!/usr/bin/env python3
"""Build one self-contained, compressed Python documentation file per version.

Usage:
  python scripts/build_docs_index.py --version 3.14
  python scripts/build_docs_index.py --version 3.14 --archive /path/to/python-3.14-docs-html.zip
"""
from __future__ import annotations

import argparse
import base64
import gzip
import html
import json
import mimetypes
import re
import urllib.parse
import urllib.request
import zipfile
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path


ALLOWED_TAGS = {
    "a", "abbr", "article", "aside", "b", "blockquote", "br", "button", "caption", "cite", "code", "dd",
    "del", "details", "div", "dl", "dt", "em", "figcaption", "figure",
    "h1", "h2", "h3", "h4", "h5", "h6", "hr", "i", "img", "kbd", "li",
    "ol", "p", "pre", "s", "samp", "small", "span", "strong", "sub",
    "summary", "sup", "table", "tbody", "td", "th", "thead", "tr", "ul", "main", "nav", "section", "header", "footer",
    "var",
}
VOID_TAGS = {"br", "hr", "img"}
SKIP_TAGS = {"script", "style", "noscript", "svg"}
SKIP_CLASSES = {
    "sphinxsidebar", "related", "headerlink", "footer", "wy-nav-side",
    "wy-side-nav-search", "breadcrumbs", "viewcode-link", "rst-versions",
}


def clean_attributes(attrs: list[tuple[str, str | None]], page_path: str, version: str) -> str:
    values = dict(attrs)
    output: list[str] = []
    for key in ("class", "id", "title", "alt", "colspan", "rowspan", "scope", "start", "open", "width", "height", "lang"):
        value = values.get(key)
        if value is not None:
            output.append(f' {key}="{html.escape(value, quote=True)}"')

    href = values.get("href")
    if href:
        absolute = urllib.parse.urljoin(
            f"https://docs.python.org/{version}/{page_path}", href
        )
        parsed = urllib.parse.urlsplit(absolute)
        if parsed.scheme in {"http", "https"} and parsed.netloc == "docs.python.org":
            prefix = f"/{version}/"
            if parsed.path.startswith(prefix):
                local_path = urllib.parse.unquote(parsed.path[len(prefix):])
                if local_path.endswith((".html", ".htm")):
                    target = local_path + (("#" + parsed.fragment) if parsed.fragment else "")
                    output.append(f' data-doc-link="{html.escape(target, quote=True)}"')
                elif parsed.fragment and not local_path:
                    output.append(f' href="#{html.escape(parsed.fragment, quote=True)}"')
        elif parsed.scheme in {"http", "https", "mailto"}:
            output.append(f' href="{html.escape(absolute, quote=True)}"')
            if parsed.scheme in {"http", "https"}:
                output.append(' target="_blank" rel="noopener noreferrer"')

    src = values.get("src")
    if src:
        absolute = urllib.parse.urljoin(
            f"https://docs.python.org/{version}/{page_path}", src
        )
        parsed = urllib.parse.urlsplit(absolute)
        prefix = f"/{version}/"
        if parsed.netloc == "docs.python.org" and parsed.path.startswith(prefix):
            local_path = urllib.parse.unquote(parsed.path[len(prefix):])
            output.append(f' src="asset:{html.escape(local_path, quote=True)}"')
    return "".join(output)


class DocumentationHTML(HTMLParser):
    def __init__(self, page_path: str, version: str) -> None:
        super().__init__(convert_charrefs=True)
        self.page_path = page_path
        self.version = version
        self.output: list[str] = []
        self.title_parts: list[str] = []
        self.stack: list[tuple[str, bool]] = []
        self.in_title = False

    def _skipping(self) -> bool:
        return bool(self.stack and self.stack[-1][1])

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = dict(attrs)
        classes = set((values.get("class") or "").split())
        skip = self._skipping() or tag in SKIP_TAGS or bool(classes & SKIP_CLASSES)
        if tag not in VOID_TAGS:
            self.stack.append((tag, skip))
        if tag == "title" and not skip:
            self.in_title = True
        if skip or tag not in ALLOWED_TAGS:
            return
        self.output.append(f"<{tag}{clean_attributes(attrs, self.page_path, self.version)}>")
    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self.handle_starttag(tag, attrs)
        self.handle_endtag(tag)

    def handle_endtag(self, tag: str) -> None:
        if tag == "title":
            self.in_title = False
        found = None
        for index in range(len(self.stack) - 1, -1, -1):
            if self.stack[index][0] == tag:
                found = index
                break
        if found is None:
            return
        popped = self.stack[found:]
        del self.stack[found:]
        if any(item[1] for item in popped) or self._skipping():
            return
        if tag in ALLOWED_TAGS and tag not in VOID_TAGS:
            self.output.append(f"</{tag}>")

    def handle_data(self, data: str) -> None:
        if self.in_title and not self._skipping():
            self.title_parts.append(data)
            return
        if not self._skipping():
            self.output.append(html.escape(data, quote=False))

    def handle_entityref(self, name: str) -> None:
        self.handle_data(html.unescape(f"&{name};"))

    def handle_charref(self, name: str) -> None:
        self.handle_data(html.unescape(f"&#{name};"))


def parse_page(source: str, fallback_title: str, page_path: str = "", version: str = "3.14") -> tuple[str, str, str]:
    parser = DocumentationHTML(page_path, version)
    parser.feed(source)
    title = re.sub(r"\s+", " ", " ".join(parser.title_parts)).strip()
    rendered = "".join(parser.output)
    text_parser = HTMLText()
    text_parser.feed(rendered)
    text = re.sub(r"\s+", " ", " ".join(text_parser.parts)).strip()
    return title or fallback_title, text, rendered


class HTMLText(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
    def handle_data(self, data: str) -> None:
        self.parts.append(data)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--version", required=True, help="Python documentation minor version, e.g. 3.14")
    parser.add_argument("--archive", type=Path, help="Use an already-downloaded official HTML ZIP")
    parser.add_argument("--output", type=Path, help="Output compressed JSON path")
    args = parser.parse_args()

    if not re.fullmatch(r"3\.\d+", args.version):
        parser.error("--version must look like 3.14")
    archive = args.archive
    if archive is None:
        url = f"https://docs.python.org/{args.version}/archives/python-{args.version}-docs-html.zip"
        archive = Path(f"/tmp/python-{args.version}-docs-html.zip")
        print(f"Downloading {url}", flush=True)
        urllib.request.urlretrieve(url, archive)

    output = args.output or Path(f"docs/indexes/python-{args.version}.json.gz")
    output.parent.mkdir(parents=True, exist_ok=True)
    prefix = f"python-{args.version}-docs-html/"
    pages: list[dict[str, str]] = []
    assets: dict[str, str] = {}
    with zipfile.ZipFile(archive) as bundle:
        names = bundle.namelist()
        html_names = [
            name for name in names
            if name.lower().endswith((".html", ".htm"))
            and "/_sources/" not in name
            and prefix in name
        ]
        if not html_names:
            raise SystemExit(f"Archive does not contain HTML pages under {prefix}.")
        image_names = [
            name for name in names
            if prefix in name and name.split(prefix, 1)[-1].lower().endswith(
                (".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp")
            )
            and "/_static/" not in name
        ]
        for name in image_names:
            relative = name.split(prefix, 1)[-1]
            mime = mimetypes.guess_type(relative)[0] or "application/octet-stream"
            encoded = base64.b64encode(bundle.read(name)).decode("ascii")
            assets[relative] = f"data:{mime};base64,{encoded}"

        for number, name in enumerate(html_names, 1):
            raw = bundle.read(name)
            source = raw.decode("utf-8", errors="replace")
            relative = name.split(prefix, 1)[-1]
            title, text, rendered = parse_page(source, relative.rsplit("/", 1)[-1], relative, args.version)
            pages.append({
                "path": relative,
                "title": title,
                "terms": "|" + "|".join(sorted(set(re.findall(r"[a-z0-9_]+", text.lower())))) + "|",
                "snippet": text[:360],
                "html": rendered,
            })
            if number % 250 == 0:
                print(f"Processed {number:,} / {len(html_names):,} HTML files", flush=True)

    if len(pages) != len(html_names):
        raise SystemExit(f"Archive completeness check failed: found {len(html_names)} HTML files but indexed {len(pages)}.")
    if not pages:
        raise SystemExit("No documentation pages were found.")
    payload = {
        "format": "python-studio-docs",
        "schema": 2,
        "version": args.version,
        "generated": datetime.now(timezone.utc).isoformat(),
        "pageCount": len(pages),
        "assetCount": len(assets),
        "pages": pages,
        "assets": assets,
    }
    raw_json = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    with output.open("wb") as target:
        with gzip.GzipFile(fileobj=target, mode="wb", compresslevel=9, mtime=0) as compressed:
            compressed.write(raw_json)
    size_mb = output.stat().st_size / (1024 * 1024)
    raw_mb = len(raw_json) / (1024 * 1024)
    print(f"Wrote every one of {len(pages):,} HTML pages and {len(assets):,} images ({raw_mb:.1f} MiB expanded, {size_mb:.1f} MiB compressed) to {output}", flush=True)


if __name__ == "__main__":
    main()
