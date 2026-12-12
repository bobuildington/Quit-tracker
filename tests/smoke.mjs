import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { chromium } from "playwright";

const root = process.cwd();
const docsIndexFixture = gzipSync(Buffer.from(JSON.stringify({format:"python-studio-docs",schema:2,version:"3.14",pages:[{path:"tutorial/offline-test.html",title:"Offline Python Test Reference",terms:"|unique|offline|archive|search|phrase|for|python|documentation|and|functions|",snippet:"unique offline archive search phrase for Python documentation and functions.",html:'<h1 id="offline-test">Offline Python Test Reference</h1><p>unique offline archive search phrase for Python documentation.</p><pre><code>print(\'offline docs\')</code></pre><a data-doc-link="tutorial/linked-page.html#linked">Open local linked page</a>'},{path:"tutorial/linked-page.html",title:"Locally Linked Page",terms:"|linked|local|documentation|content|",snippet:"linked local documentation content",html:'<h1 id="linked">Locally Linked Page</h1><p>This page also comes from the local documentation bundle.</p>'}],assets:{}})));
const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json"
};
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    if (pathname === "/docs/indexes/python-3.14.json.gz") { res.writeHead(200, { "content-type": "application/gzip" }); res.end(docsIndexFixture); return; }
    const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const file = path.resolve(root, relative);
    if (!file.startsWith(root + path.sep) && file !== path.join(root, "index.html")) {
      res.writeHead(403).end("Forbidden");
      return;
    }
    const body = await readFile(file);
    res.writeHead(200, { "content-type": mime[path.extname(file)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404).end("Not found");
  }
});

let browser;
try {
  await new Promise(resolve => server.listen(4173, "127.0.0.1", resolve));
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.addInitScript(() => {
    window.JSZip = {
      loadAsync: async () => {
        const files = {
          "python-3.14-docs-html/tutorial/offline-test.html": {
            dir: false,
            name: "python-3.14-docs-html/tutorial/offline-test.html",
            async: async () => "<html><head><title>Offline Python Test Reference</title></head><body><main><h1>Offline Python Test Reference</h1><p>unique offline archive search phrase for Python documentation.</p><pre><code>print('offline docs')</code></pre></main></body></html>"
          }
        };
        return { files, file: path => files[path] };
      }
    };
  });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.goto("http://127.0.0.1:4173", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Open playground →" }).click();

  // File creation, validation, rename, and deletion.
  await page.locator("#new-file").click();
  await page.locator("#file-dialog-name").fill("not valid.py");
  await page.locator("#file-dialog-submit").click();
  assert.equal(await page.locator("#file-dialog").evaluate(el => el.open), true, "invalid filename should keep the dialog open");
  await page.locator("#file-dialog-name").fill("helpers.py");
  await page.locator("#file-dialog-submit").click();
  assert.equal(await page.locator('.file-item[data-file="helpers.py"]').count(), 1, "new file should appear in the file list");

  await page.locator("#rename-file").click();
  await page.locator("#file-dialog-name").fill("utilities.py");
  await page.locator("#file-dialog-submit").click();
  assert.equal(await page.locator('.file-item[data-file="utilities.py"]').count(), 1, "renamed file should appear");

  await page.locator("#new-file").click();
  await page.locator("#file-dialog-name").fill("temporary.py");
  await page.locator("#file-dialog-submit").click();
  await page.locator("#delete-file").click();
  await page.locator("#file-dialog-submit").click();
  assert.equal(await page.locator('.file-item[data-file="temporary.py"]').count(), 0, "deleted file should disappear");
  assert.equal(await page.locator('.file-item[data-file="main.py"]').count(), 1, "the original file should remain");

  // Theme preference and responsive phone editor layout.
  await page.locator("#theme-toggle").click();
  assert.equal(await page.locator("body").evaluate(el => el.classList.contains("light-mode")), true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload({ waitUntil: "networkidle" });
  assert.equal(await page.locator(".file-workspace").evaluate(el => getComputedStyle(el).flexDirection), "column");
  assert.equal(await page.locator(".mobile-editor-tools").evaluate(el => getComputedStyle(el).display), "flex");
  assert.equal(await page.locator("#code-editor").evaluate(el => getComputedStyle(el).fontSize), "16px");
  await page.locator("#mobile-menu").click();
  assert.equal(await page.locator("#sidebar").evaluate(el => el.classList.contains("open")), true);
  await page.locator('[data-view="playground"]').click();
  assert.equal(await page.locator("#sidebar").evaluate(el => el.classList.contains("open")), false);

  // The complete Python reference is searched and rendered from one local bundle.
  await page.locator("#mobile-menu").click();
  await page.locator('[data-view="home"]').click();
  await page.getByRole("button", { name: "Explore documentation" }).click();
  assert.equal(await page.locator(".docs-nav").evaluate(el => getComputedStyle(el).flexDirection), "column");
  await page.waitForFunction(() => document.querySelector("#docs-archive-status")?.textContent.includes("2 pages"));
  await page.locator("#docs-search").fill("unique offline archive search phrase");
  await page.locator('[data-official-doc="tutorial/offline-test.html"]').click();
  assert.match(await page.locator("#doc-article").innerText(), /Offline Python Test Reference/);
  assert.equal(await page.locator("#doc-article pre code").textContent(), "print('offline docs')");
  assert.equal(await page.locator("#doc-article a").getAttribute("data-doc-link"), "tutorial/linked-page.html#linked");
  await page.locator('#doc-article a[data-doc-link]').click();
  assert.match(await page.locator("#doc-article").innerText(), /This page also comes from the local documentation bundle/);
  assert.equal(await page.locator('#doc-article a[href^="https://docs.python.org"]').count(), 0);
  // The lesson entry point is the overview feature card, not a sidebar nav item.
  await page.reload({ waitUntil: "networkidle" });
  await page.locator('#view-home [data-go="lessons"]').click();
  assert.equal(await page.locator("#view-lessons").evaluate(el => el.classList.contains("active")), true);
  assert.equal(await page.locator("#lesson-list .lesson-choice").count(), 11);
  assert.equal(await page.locator("#lesson-progress-label").textContent(), "0 of 11 lessons completed");
  assert.equal(await page.locator("#check-lesson").count(), 1);
  assert.equal(await page.locator("#lesson-progress-fill").getAttribute("role"), "progressbar");
  await page.locator("#lesson-list [data-lesson=\"1\"]").click();
  assert.match(await page.locator("#lesson-content").textContent(), /Variables and types/);
  await page.locator("#reset-lesson-progress").click();
  assert.equal(await page.locator("#lesson-progress-label").textContent(), "0 of 11 lessons completed");

  assert.deepEqual(pageErrors, [], "page should not emit uncaught JavaScript errors");
  console.log("Browser smoke tests passed: file management, validation, theme persistence, mobile editor, and navigation.");
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
