import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { chromium } from "playwright";

const root=process.cwd();
const fixture=gzipSync(Buffer.from(JSON.stringify({format:"python-studio-docs",schema:2,version:"3.14",pageCount:3,pages:[
{path:"tutorial/offline-test.html",title:"Offline Python Test Reference",terms:"|unique|offline|archive|search|phrase|python|documentation|",snippet:"unique offline archive search phrase for Python documentation.",html:'<h1 id="offline-test">Offline Python Test Reference</h1><p>unique offline archive search phrase for Python documentation.</p><pre><code>print(\'offline docs\')</code></pre><a data-doc-link="tutorial/linked-page.html#linked">Open local linked page</a>'},
{path:"tutorial/introduction.html",title:"The Python Tutorial",terms:"|python|tutorial|introduction|",snippet:"The Python Tutorial",html:'<h1 id="tutorial">The Python Tutorial</h1><p>Introduction to Python.</p>'},
{path:"tutorial/linked-page.html",title:"Locally Linked Page",terms:"|linked|local|documentation|content|",snippet:"linked local documentation content",html:'<h1 id="linked">Locally Linked Page</h1><p>This page also comes from the local documentation bundle.</p>'}
],assets:{}})));
const mime={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".svg":"image/svg+xml",".webmanifest":"application/manifest+json"};
const server=createServer(async(req,res)=>{try{const pathname=decodeURIComponent(new URL(req.url,"http://localhost").pathname);if(pathname==="/docs/indexes/python-3.14.json.gz"){res.writeHead(200,{"content-type":"application/gzip"});res.end(fixture);return}const relative=pathname==="/"? "index.html":pathname.replace(/^\/+/, "");const file=path.resolve(root,relative);if(!file.startsWith(root+path.sep)&&file!==path.join(root,"index.html")){res.writeHead(403).end("Forbidden");return}res.writeHead(200,{"content-type":mime[path.extname(file)]||"application/octet-stream"});res.end(await readFile(file))}catch{res.writeHead(404).end("Not found")}});
let browser;
try{
await new Promise(resolve=>server.listen(4173,"127.0.0.1",resolve));
browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1280,height:900}});
await context.grantPermissions(["clipboard-read","clipboard-write"],{origin:"http://127.0.0.1:4173"});
const page=await context.newPage();
const errors=[];page.on("pageerror",error=>errors.push(error.message));
await page.goto("http://127.0.0.1:4173",{waitUntil:"networkidle"});
await page.waitForFunction(()=>document.querySelector("#docs-archive-status")?.textContent.includes("3 pages"));
assert.equal(await page.evaluate(async()=>!!(await caches.match(new URL("./docs/indexes/python-3.14.json.gz",location.href).href))),true,"the full bundle should be cached on its first successful load");
assert.equal(await page.locator("#view-playground").count(),0);
assert.equal(await page.locator("#view-projects").count(),0);
assert.equal(await page.locator("#view-lessons").count(),0);
assert.equal(await page.locator("#code-editor").count(),0);
assert.ok(await page.locator("#docs-topic-list .doc-nav-group").count()>0,"official documentation sections should populate the contents tree");
assert.match(await page.locator("#doc-article").innerText(),/The Python Tutorial/);
assert.equal(await page.locator("#doc-article [data-official-doc]").count(),0,"the guide should not use the old topic-summary flow");
await page.locator("#docs-search").fill("unique offline archive search phrase");
assert.equal(await page.locator('#official-doc-results [data-doc-path="tutorial/offline-test.html"]').count(),1);
await page.locator('#official-doc-results [data-doc-path="tutorial/offline-test.html"]').click();
assert.match(await page.locator("#doc-article").innerText(),/Offline Python Test Reference/);
assert.equal(await page.locator("#doc-article pre code").textContent(),"print('offline docs')");
assert.equal(await page.locator(".docs-copy-button").count(),1,"documentation code blocks should have copy controls");
await page.locator("#doc-article pre code").evaluate(el=>{el.textContent=">>> print('offline docs')\noffline docs"});
await page.locator(".docs-copy-button").click();
assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),"print('offline docs')","copy should strip interpreter prompts and output");
await page.locator('#doc-article a[data-doc-link]').click();
assert.match(await page.locator("#doc-article").innerText(),/This page also comes from the local documentation bundle/);
assert.equal(await page.locator('#doc-article a[href^="https://docs.python.org"]').count(),0);
await page.locator("#theme-toggle").click();
assert.equal(await page.locator("body").evaluate(el=>el.classList.contains("light-mode")),true);
await page.locator("#docs-search").fill("");
await page.setViewportSize({width:390,height:844});
assert.equal(await page.locator(".docs-layout").evaluate(el=>getComputedStyle(el).display),"block");
assert.equal(await page.locator("#docs-search").evaluate(el=>getComputedStyle(el).fontSize),"16px","mobile search should avoid iOS focus zoom");
assert.ok(await page.locator("#mobile-menu").evaluate(el=>el.getBoundingClientRect().height>=44),"mobile menu should have a comfortable touch target");
assert.ok(await page.locator(".official-doc-content").count()===0 || await page.locator(".doc-article").evaluate(el=>el.getBoundingClientRect().width>300),"article should use the available mobile width");
await page.locator("#mobile-menu").click();
assert.equal(await page.locator("#docs-topic-list").evaluate(el=>el.classList.contains("open")),true);
await page.locator('[data-doc-path="tutorial/introduction.html"]').click();
assert.match(await page.locator("#doc-article").innerText(),/The Python Tutorial/);
assert.deepEqual(errors,[],"page should not emit uncaught JavaScript errors");
console.log("Documentation-only browser tests passed: bundle loading, search, local page rendering, internal navigation, theme persistence, and mobile layout.");
}finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve))}
