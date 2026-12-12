const $=selector=>document.querySelector(selector);
let docs=[],docsByPath=new Map(),assets={},ready=false,loading=false,currentPath="";
const SECTION_LABELS={tutorial:"The Python Tutorial",library:"Library Reference",reference:"Language Reference",using:"Python Setup and Usage",howto:"HOWTOs",whatsnew:"What's New",installing:"Installing Python Modules",distributing:"Distributing Python Modules",extending:"Extending and Embedding",capi:"Python/C API",faq:"FAQs",glossary:"Glossary",about:"About Python",license:"History and License"};
const SECTION_ORDER=["tutorial","library","reference","using","howto","whatsnew","installing","distributing","extending","capi","faq","glossary","about","license"];
function esc(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function setStatus(message,error=false){const node=$("#docs-archive-status");node.textContent=message;node.classList.toggle("error",error)}
function renderNavigation(){
 const groups=new Map();
 for(const page of docs){if(page.path==="index.html")continue;const section=page.path.includes("/")?page.path.split("/")[0]:"other";if(!groups.has(section))groups.set(section,[]);groups.get(section).push(page)}
 const sections=[...groups.keys()].sort((a,b)=>{const ai=SECTION_ORDER.indexOf(a),bi=SECTION_ORDER.indexOf(b);return (ai<0?999:ai)-(bi<0?999:bi)||a.localeCompare(b)});
 const home=docsByPath.has("index.html")?'<button class="doc-nav-home" type="button" data-doc-path="index.html">Python documentation home</button>':"";
 $("#docs-topic-list").innerHTML=home+sections.map(section=>{
  const pages=groups.get(section).sort((a,b)=>a.title.localeCompare(b.title)||a.path.localeCompare(b.path));
  const label=SECTION_LABELS[section]||section.replace(/[-_]/g," ").replace(/\b\w/g,c=>c.toUpperCase());
  return '<details class="doc-nav-group" '+(section==="tutorial"?"open":"")+'><summary>'+esc(label)+' <span>'+pages.length+'</span></summary><div class="doc-nav-pages">'+pages.map(page=>'<button type="button" class="doc-nav-link '+(page.path===currentPath?"active":"")+'" data-doc-path="'+esc(page.path)+'" title="'+esc(page.path)+'">'+esc(page.title.replace(/ — Python 3\.14\.\d+ documentation$/,""))+'</button>').join("")+'</div></details>'
 }).join("");
}
function renderSearch(query){
 const box=$("#official-doc-results"),q=query.trim().toLowerCase();
 if(!ready||q.length<2){box.innerHTML="";return}
 const terms=q.split(/\s+/).filter(Boolean),matches=[];
 for(const page of docs){
  const title=page.title.toLowerCase(),snippet=(page.snippet||"").toLowerCase(),path=page.path.toLowerCase();
  let score=0,valid=true;
  for(const term of terms){
   const exact=page.terms.includes("|"+term+"|"),prefix=page.terms.split("|").some(word=>word.startsWith(term));
   if(!exact&&!prefix&&!title.includes(term)&&!path.includes(term)){valid=false;break}
   score+=title.includes(term)?14:snippet.includes(term)?5:path.includes(term)?4:exact?2:1;
  }
  if(valid){if(title===q)score+=35;else if(title.includes(q))score+=18;matches.push({page,score})}
 }
 matches.sort((a,b)=>b.score-a.score||a.page.title.localeCompare(b.page.title));
 const shown=matches.slice(0,30);
 box.innerHTML=shown.length?'<div class="docs-results-heading">'+matches.length.toLocaleString()+' matching pages</div>'+shown.map(({page})=>'<button class="official-doc-result" type="button" data-doc-path="'+esc(page.path)+'"><b>'+esc(page.title)+'</b><span>'+esc(page.path)+'</span><small>'+esc((page.snippet||"").slice(0,190))+'</small></button>').join(""):'<p class="docs-empty">No matching pages. Try fewer or different words.</p>';
}
function homePath(){return docsByPath.has("index.html")?"index.html":docsByPath.has("tutorial/index.html")?"tutorial/index.html":docsByPath.has("tutorial/introduction.html")?"tutorial/introduction.html":docs[0]?.path}
function addCodeCopyButtons(){
 const content=$("#doc-article .official-doc-content");
 content.querySelectorAll("pre").forEach(pre=>{
  if(pre.parentElement.classList.contains("docs-code-block"))return;
  const wrapper=document.createElement("div");wrapper.className="docs-code-block";
  pre.parentNode.insertBefore(wrapper,pre);wrapper.appendChild(pre);
  const button=document.createElement("button");button.type="button";button.className="docs-copy-button";button.dataset.copyCode="";button.textContent="Copy";button.setAttribute("aria-label","Copy code example");
  wrapper.appendChild(button);
 });
}
function codeForClipboard(pre){
 const raw=pre.innerText.replace(/\r/g,"").replace(/\n+$/,"");
 const lines=raw.split("\n");
 if(!lines.some(line=>/^\s*(>>>|\.\.\.) ?/.test(line)))return raw;
 const copied=[];let reading=false;
 for(const line of lines){
  const primary=line.match(/^\s*>>> ?(.*)$/),continuation=line.match(/^\s*\.\.\. ?(.*)$/);
  if(primary){reading=true;copied.push(primary[1]);continue}
  if(continuation&&reading){copied.push(continuation[1]);continue}
  reading=false;
 }
 return copied.join("\n").replace(/\n+$/,"");
}
function renderDoc(path,fragment=""){
 const page=docsByPath.get(path);
 if(!page){setStatus("This page is not included in the downloaded Python documentation archive.",true);return}
 currentPath=path;renderNavigation();
 const html=page.html.replace(/src="asset:([^"]+)"/g,(_,asset)=>'src="'+(assets[asset]||"")+'"');
 $("#doc-article").innerHTML='<div class="official-doc-toolbar"><button type="button" class="secondary-button" id="home-docs">⌂ Documentation home</button><span>'+esc(page.title)+'</span></div><div class="official-doc-content">'+html+'</div>';
 addCodeCopyButtons();
 $("#doc-article").scrollTop=0;
 if(fragment)requestAnimationFrame(()=>document.getElementById(decodeURIComponent(fragment))?.scrollIntoView({block:"start"}));
 else window.scrollTo(0,0);
}
async function loadDocs(){
 if(ready||loading)return;loading=true;setStatus("Loading the complete local Python 3.14 documentation…");
 try{
  const response=await fetch("./docs/indexes/python-3.14.json.gz",{cache:"force-cache"});
  if(!response.ok)throw new Error("Bundle request failed ("+response.status+").");
  if(!("DecompressionStream"in window))throw new Error("This browser cannot decompress the local documentation archive.");
  const compressed=await response.arrayBuffer();
  if("caches"in window){try{const cache=await caches.open("python-docs-v2");await cache.put(new Request(new URL("./docs/indexes/python-3.14.json.gz",location.href)),new Response(compressed.slice(0),{headers:{"Content-Type":"application/gzip"}}))}catch{}}
  const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream("gzip"));
  const data=await new Response(stream).json();
  if(data.format!=="python-studio-docs"||data.schema!==2||data.version!=="3.14"||!Array.isArray(data.pages))throw new Error("The downloaded documentation archive has an unsupported format.");
  docs=data.pages.filter(page=>page&&typeof page.path==="string"&&typeof page.title==="string"&&typeof page.terms==="string"&&typeof page.html==="string");
  docsByPath=new Map(docs.map(page=>[page.path,page]));assets=data.assets||{};
  if(docs.length!==data.pageCount)throw new Error("Archive integrity check failed: expected "+data.pageCount+" pages but loaded "+docs.length+".");
  ready=true;renderNavigation();
  setStatus("Official Python 3.14 archive loaded · "+docs.length.toLocaleString()+" pages · "+Object.keys(assets).length.toLocaleString()+" image assets.");
  $("#retry-docs").hidden=true;
  const home=homePath();
  if(home)renderDoc(home);
  renderSearch($("#docs-search").value);
 }catch(error){setStatus("Could not load the local Python reference. "+String(error),true);$("#retry-docs").hidden=false}
 finally{loading=false}
}
function closeMobileNav(){$("#docs-topic-list").classList.remove("open");document.body.classList.remove("mobile-nav-open");$("#mobile-menu").setAttribute("aria-expanded","false")}
function init(){
 $("#docs-search").addEventListener("input",event=>renderSearch(event.target.value));
 $("#official-doc-results").addEventListener("click",event=>{const button=event.target.closest("[data-doc-path]");if(button){renderDoc(button.dataset.docPath);closeMobileNav()}});
 $("#docs-topic-list").addEventListener("click",event=>{const button=event.target.closest("[data-doc-path]");if(button){renderDoc(button.dataset.docPath);closeMobileNav()}});
 $("#doc-article").addEventListener("click",event=>{
  const copyButton=event.target.closest("[data-copy-code]");
  if(copyButton){
   const pre=copyButton.parentElement.querySelector("pre");
   navigator.clipboard.writeText(codeForClipboard(pre)).then(()=>{copyButton.textContent="Copied";setTimeout(()=>{copyButton.textContent="Copy"},1400)}).catch(()=>{copyButton.textContent="Copy failed"});
   return;
  }
  if(event.target.closest("#home-docs")){renderDoc(homePath());return}
  const link=event.target.closest("[data-doc-link]");
  if(link){event.preventDefault();const [path,fragment=""]=link.dataset.docLink.split("#");renderDoc(path,fragment)}
 });
 $("#mobile-menu").addEventListener("click",()=>{const open=$("#docs-topic-list").classList.toggle("open");document.body.classList.toggle("mobile-nav-open",open);$("#mobile-menu").setAttribute("aria-expanded",String(open))});
 document.addEventListener("click",event=>{if(document.body.classList.contains("mobile-nav-open")&&!event.target.closest("#docs-topic-list")&&!event.target.closest("#mobile-menu"))closeMobileNav()});
 $("#theme-toggle").addEventListener("click",()=>{const light=document.body.classList.toggle("light-mode");localStorage.setItem("python-docs-theme",light?"light":"dark");$("#theme-toggle").textContent=light?"☀":"◐"});
 if(localStorage.getItem("python-docs-theme")==="light"){document.body.classList.add("light-mode");$("#theme-toggle").textContent="☀"}
 $("#retry-docs").addEventListener("click",()=>{loading=false;loadDocs()});
 $("#docs-search").addEventListener("keydown",event=>{if(event.key==="Escape"){event.target.value="";renderSearch("")}});
 loadDocs();
 if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
}
init();
