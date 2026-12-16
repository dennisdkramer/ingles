/* MOTOR 2 — control bar, camadas, fala (speechSynthesis), realces persistentes */
/* Behaviour contract: FUNCTION.md - read it before changing anything here. */
const LAYER_VER="v4-server-truth-20261006"; /* Bump to mark a fresh data era */
/* THE SITE ROOT AS THIS PAGE SEES IT: this file ships from engines/, so the repo root is the parent of
   that folder. Read from this script's own address, so a page at any depth — and the repo served under
   /<repo>/ on GitHub Pages — resolves to the same place. */
const SITE=new URL("../",(document.currentScript&&document.currentScript.src)||location.href).pathname;
/* A GUEST READS NOTHING FROM THE SERVER, AND A LOGGED-IN VISITOR READS EVERYTHING. A visitor to an open
   page who never logged in has no student, so the layer, the poll and the student list would be requests
   for rows that cannot exist; their answers stay on the screen and nowhere else, and the answer itself
   says so (guestCry). A visitor who IS logged in — of whatever track — takes the ordinary path: the
   server holds their answers and their layout, exactly as on a page of their own track.
   Set per page by engine1: GUEST is window.OPEN plus the session that was (or was not) found. */
const OPENPAGE=!!window.GUEST;
/* A GUEST'S ANSWER IS NOT WRITTEN, AND THE PAGE SAYS SO WHERE THEY ANSWER. A radio that stays checked
   and a gap that keeps its text look exactly like a saved answer, so the moment they choose or type the
   page names the one thing that would make it stick. */
function guestCry(){toast("Log In to save your answers")}
let wipeGuard=0; /* a Clear-page wipe in flight: the poll must not resurrect the rows it is deleting */
let lastPollChange=Date.now(); /* last time the poll saw a change — keeps the poll fast while the student watches */
let lastFull=""; /* the layer content signature used to detect that change */
let completeNow=false; /* optimistic state of the "Complete?" tag button */
/* THE LESSON'S TITLE IS IN ITS FILENAME, so a neighbour's address cannot be built from a number alone:
   lessons.json is read once, and every link in this file asks it. */
let LSN=null;
/* a lesson address is a PATH under the track: `lessons/<name>.html` — encoded per segment, so the slash survives */
function encPath(p){return String(p).split("/").map(encodeURIComponent).join("/");}
function lessonHref(n){const hit=(LSN||[]).find(x=>x.i===n);return hit&&hit.file?SITE+TRACK+"/"+encPath(hit.file):null;}

async function goLesson(n){
 if(!LSN){try{const r=await fetch(SITE+"lessons.json");if(r.ok){const j=await r.json();LSN=(j&&j[TRACK])||null;}}catch(e){}}
 const h=lessonHref(n);if(h)location.href=h;
}

/* ---- audio: the built-in voice (speechSynthesis) is the delivery — no clips, no manifest ----
   The page states its target locale. An older page without the attribute keeps the historical
   en-US behavior; a locale with no installed voice falls back to the browser default. */
const SPEECH_LOCALE=((document.documentElement&&document.documentElement.getAttribute("lang"))||"en-US").trim()||"en-US";
const SPEECH_LANG=SPEECH_LOCALE.toLowerCase().split("-")[0];
const SAY_VOICE_WANT=[/aria.*online/i,/jenny.*online/i,/michelle.*online/i,/samantha/i,/allison/i,/ava/i,/susan/i,/google us english/i,/zira/i];
function sayVoice(){
  let vs=[];try{vs=speechSynthesis.getVoices()||[];}catch(e){}
  const tag=v=>String(v.lang||"").toLowerCase().replace("_","-");
  const exact=vs.filter(v=>tag(v)===SPEECH_LOCALE.toLowerCase());
  const base=vs.filter(v=>tag(v).split("-")[0]===SPEECH_LANG);
  /* For the historical English default this preserves the old pool exactly (en-US + generic en). */
  const pool=exact.concat(base.filter(v=>!exact.includes(v)));
  for(const re of SAY_VOICE_WANT){const v=pool.find(x=>re.test(x.name));if(v)return v;}
  return pool.find(v=>!v.localService)||pool[0]||null;
}
function saySpeak(t,rate){
  try{
    const u=new SpeechSynthesisUtterance(t);u.lang=SPEECH_LOCALE;u.rate=rate||1;
    const v=sayVoice();if(v)u.voice=v;
    speechSynthesis.cancel();speechSynthesis.speak(u);
  }catch(e){}
}
function sayStop(){
  try{speechSynthesis.cancel();}catch(e){}
}
/* playSay(text[,rate]) — speaks the string with the built-in voice, stopping whatever was playing */
async function playSay(t,rate){
  if(!t)return;
  sayStop();
  saySpeak(t,rate||1);
}
window.playSay=playSay;window.saySpeak=saySpeak;
try{speechSynthesis.onvoiceschanged=()=>{};}catch(e){}
function wireListen(){document.querySelectorAll(".listen").forEach(b=>{b.onclick=()=>{if(editing)return;playSay(b.dataset.say)}})}
wireListen();
/* A `.write` BOX HAS A DEFAULT CHARACTER BUDGET, NOT A ROW LIMIT. `rows`/`--lines` fixes the box;
   this approximates two lines at the default width. A textarea that authors its own maxlength keeps it,
   and a textarea without the `.write` class (the remarks feed, for one) is not touched. */
const WRITE_MAX_CHARS=90;
document.querySelectorAll("textarea[data-answer]:not([maxlength])").forEach(function(t){
  t.setAttribute("maxlength",String(WRITE_MAX_CHARS));
});
document.querySelectorAll("[contenteditable]").forEach(function(n){n.removeAttribute("contenteditable");});
/* ---- content edit mode (teacher): a separate editable copy; live page + marks stay untouched ---- */
const contentId=()=>"content_"+TRACK+"_"+L;
let savedLive="",nbkVal="";
/* the solver's real run(), kept while edit mode holds it at a no-op — see toggleEditMode */
let eqRun=null;

/* THE HIGHLIGHTER STRIP IS FOR AN EXTENSION, NOT FOR THE PAGE. A highlighter leaves `background-color:
   rgb(...)`, a borrowed font or letter-spacing on a span. The page writes its own inline styles with
   pixels — `right:calc(100% + 8px)`, `margin-right:-10px` — so a rule keyed on `px` deleted authored
   styles from every save; a style that names a position, a margin, a width or a gap is the author's. */

/* THE COPY IS CLEANED BEFORE IT IS SERIALISED. A save taken while edit mode is open copies a live
   page that carries the tool's own marks — a `data-layout-grain` frame on every item a drag could
   take, and the chip, the panel and the drag line as body children — so the sweep runs inside the
   copy (`LayoutEditor.clean(cl)`) and the chrome is removed from it. A saved file is a page a reader
   opens: what the tool wrote on the page, the file does not write down. */
/* ---- THE SAVED FILE IS BROKEN WHERE THE PAGE ITSELF BREAKS ---------------------------------------
   A builder reads the file, not the screen, so the file is written the way the screen is laid out:
   one line per block, one indented line per child, one line per attribute run on a tag too long to
   read. `fullPageHTML()` runs everything it saves through this, so a page downloaded from the browser
   and the page in the repo have one shape.

   IT BREAKS ONLY WHERE WHITESPACE IS ALREADY INSIGNIFICANT — between children of a block, flex, grid
   or table container, and between the attributes of a tag. Whitespace that IS the page is written
   back: the space between two inline elements, the space inside `<b>Pass 1 </b>`, and every byte
   inside `<pre>`, `<textarea>`, `<script>` and `<style>`. A run of text has its newlines collapsed to
   one space (which is all a browser makes of them), so the output is stable — format it twice and the
   second pass returns the same bytes.

   WHICH ELEMENTS STACK IS THE PAGE'S OWN ANSWER: `displayMap()` reads the computed display of every
   class in the live document. A class that is inline here and block there is treated as inline, and
   an element that overrides its class with a `style="display:…"` is read from that style. Nothing is
   assumed from a tag name alone except the block set below. */
const PAGE_FORMAT = (function () {
  const BLOCK = new Set(("html head body main header footer nav section article aside div p h1 h2 h3 h4 h5 h6 " +
    "ul ol li dl dt dd table thead tbody tfoot tr td th caption colgroup figure figcaption details summary " +
    "blockquote form fieldset legend address hgroup dialog template noscript canvas video audio iframe hr " +
    "option optgroup").split(" "));
  const VOID = new Set("area base br col embed hr img input link meta param source track wbr".split(" "));
  const HOLD = new Set("pre textarea script style".split(" "));      /* written back byte for byte */
  const RAWTEXT = new Set("script style textarea title".split(" "));  /* ends only at its own close tag */
  const SVGTEXT = new Set("text tspan textpath title desc".split(" "));

  /* A RAW-TEXT ELEMENT ENDS ONLY AT ITS OWN CLOSE TAG. A `<script>` body may hold `'<script src=…>'` as
     a string; a generic scan for `>` would take that for a start tag and never find the end. */
  function tokens(html) {
    const out = [], n = html.length;
    let i = 0;
    while (i < n) {
      if (html[i] !== "<") {
        const k = html.indexOf("<", i), end = k < 0 ? n : k;
        out.push({ t: "text", raw: html.slice(i, end) });
        i = end; continue;
      }
      if (html.startsWith("<!--", i)) {
        const k = html.indexOf("-->", i + 4), end = k < 0 ? n : k + 3;
        out.push({ t: "comment", raw: html.slice(i, end) }); i = end; continue;
      }
      if (html.startsWith("<!", i) || html.startsWith("<?", i)) {
        const k = html.indexOf(">", i), end = k < 0 ? n : k + 1;
        out.push({ t: "doctype", raw: html.slice(i, end) }); i = end; continue;
      }
      let j = i + 1, q = null;
      while (j < n) {
        const ch = html[j];
        if (q) { if (ch === q) q = null; }
        else if (ch === '"' || ch === "'") q = ch;
        else if (ch === ">") { j++; break; }
        j++;
      }
      const tag = html.slice(i, j);
      const m = /^<\s*(\/?)\s*([a-zA-Z][\w:-]*)/.exec(tag);
      const name = (m ? m[2] : "").toLowerCase(), closing = !!(m && m[1]);
      if (!closing && RAWTEXT.has(name)) {
        const k = html.toLowerCase().indexOf("</" + name, j);
        const end = k < 0 ? n : (html.indexOf(">", k) + 1 || n);
        out.push({ t: "rawtext", raw: html.slice(i, end) }); i = end; continue;
      }
      out.push({ t: "tag", raw: tag, name: name, closing: closing,
        self: closing || VOID.has(name) || /\/\s*>$/.test(tag) });
      i = j;
    }
    return out;
  }

  function tree(list) {
    const root = { children: [] }, stack = [root];
    for (const t of list) {
      const top = stack[stack.length - 1];
      if (t.t === "tag" && t.closing) {
        let k = stack.length - 1;
        while (k > 0 && stack[k].name !== t.name) k--;
        if (k > 0 && stack[k].name === t.name) { stack[k].closeRaw = t.raw; stack.length = k; }
        else top.children.push(t);
        continue;
      }
      if (t.t === "tag" && !t.self) {
        const node = { t: "tag", raw: t.raw, name: t.name, children: [], closeRaw: "" };
        top.children.push(node); stack.push(node); continue;
      }
      top.children.push(t);
    }
    return root.children;
  }

  const rawOf = n => (n.t !== "tag" ? n.raw : n.raw + n.children.map(rawOf).join("") + (n.closeRaw || ""));
  const attr = (n, a) => {
    const m = new RegExp(a + '\\s*=\\s*"([^"]*)"', "i").exec(n.raw) || new RegExp(a + "\\s*=\\s*'([^']*)'", "i").exec(n.raw);
    return m ? m[1] : "";
  };

  /* WHICH BOX AN ELEMENT MAKES IS READ FROM THE PAGE, NOT GUESSED FROM ITS TAG. Every element of the
     live document is measured and its computed display written onto the matching node of the detached
     copy as `data-pf`; the two trees have the same shape because one is a clone of the other, so the
     walk is exact. The attribute never reaches the file — the formatter drops it as it writes. */
  function markDisplays(live, copy) {
    if (!live || !copy || !live.querySelectorAll) return 0;
    const a = live.querySelectorAll("*"), b = copy.querySelectorAll("*");
    if (a.length !== b.length) return 0;
    let n = 0;
    for (let i = 0; i < a.length; i++) {
      const d = getComputedStyle(a[i]).display;
      if (!d || d === "none") continue;
      b[i].setAttribute("data-pf", d); n++;
    }
    return n;
  }

  /* the display of every CLASS-SET the page uses, and — only as a fallback for a combination the page
     never shows — the display of a class used on its own. A modifier changes the box: `rows` is flex,
     `rows markup-row` is grid. Asked by single class alone those two answers disagree, the class is
     written off as inline, and the formatter stops indenting under every row on the page. So the exact
     set is what is recorded (under its sorted class list), and a class on its own is recorded under
     TOKEN + name. A set or class that still answers two ways is inline — a wrong break adds a space
     where a wrong join does not. */
  const TOKEN = "\u0001";
  function displayMap(root) {
    const map = new Map();
    if (!root || !root.querySelectorAll) return map;
    const exact = new Map(), single = new Map();
    const put = (m, k, d) => { if (!m.has(k)) m.set(k, d); else if (m.get(k) !== d) m.set(k, "inline"); };
    for (const el of root.querySelectorAll("*")) {
      const c = el.getAttribute("class"); if (!c) continue;
      const d = getComputedStyle(el).display;
      if (d === "none" || d === "contents") continue;
      const keys = c.trim().split(/\s+/).filter(Boolean).sort();
      if (!keys.length) continue;
      put(exact, keys.join(" "), d);
      if (keys.length === 1) put(single, keys[0], d);
    }
    for (const [k, d] of exact) map.set(k, d);
    for (const [k, d] of single) map.set(TOKEN + k, d);
    return map;
  }

  /* ---- the walk ------------------------------------------------------------------------------- */
  function format(html, map) {
    const MAP = map || new Map();
    const disp = node => {
      if (!node) return "block";
      const pf = attr(node, "data-pf");
      if (pf) return pf;
      const sd = attr(node, "style");
      const m = sd && /display\s*:\s*([a-z-]+)/i.exec(sd);
      if (m) return m[1].toLowerCase();
      const cl = attr(node, "class");
      const set = cl.trim().split(/\s+/).filter(Boolean).sort().join(" ");
      if (set && MAP.has(set)) return MAP.get(set);
      for (const k of cl.split(/\s+/)) if (k && MAP.has(TOKEN + k)) return MAP.get(TOKEN + k);
      return BLOCK.has(node.name) ? "block" : "inline";
    };
    /* `ruby` and `ruby-text` are inline-level boxes: a break inside <ruby> would put a space between a
       character and its reading */
    const stacks = node => !/^(inline|ruby)/.test(disp(node));
    const holdsFlexible = node => !!node && (node.name === "svg" || /(^|-)flex$/.test(disp(node)) || /(^|-)grid$/.test(disp(node)));
    const clean = tag => tag.replace(/\s+data-pf="[^"]*"/gi, "");
    /* a comment rides with the block it annotates; a closing tag that matched nothing has no line of
       its own — breaking before it would indent a fragment that is not a node */
    const breaks = (nd, parent) => {
      if (nd.t === "doctype") return true;
      if (nd.t === "comment") return holdsFlexible(parent);
      return holdsFlexible(parent) || stacks(nd);
    };
    const wrapTag = (tag, indent) => {
      if (tag.length <= 100) return tag;
      const m = /^<\s*([\w:-]+)([\s\S]*?)(\/?)\s*>$/.exec(tag);
      if (!m) return tag;
      const name = m[1], rest = m[2], tail = m[3] ? "/" : "";
      const parts = [];
      let i = 0;
      while (i < rest.length) {
        while (i < rest.length && /\s/.test(rest[i])) i++;
        if (i >= rest.length) break;
        let j = i, q = null;
        while (j < rest.length) {
          const ch = rest[j];
          if (q) { if (ch === q) q = null; }
          else if (ch === '"' || ch === "'") q = ch;
          else if (/\s/.test(ch)) break;
          j++;
        }
        parts.push(rest.slice(i, j).replace(/\s+/g, " ")); i = j;
      }
      if (parts.length < 2) return tag;
      const pad = " ".repeat(indent + 2);
      return "<" + name + "\n" + parts.map(a => pad + a).join("\n") + "\n" + " ".repeat(indent) + tail + ">";
    };

    const out = [];
    const walk = (nodes, indent, parent) => {
      const pad = " ".repeat(indent);
      const atLineStart = () => out.length > 0 && out[out.length - 1].endsWith("\n" + pad);
      /* A BREAK SUPPLIES THE SPACE ITSELF in an inline run and is invisible in a block one, so the
         spaces a break replaces are dropped — and only then. Everything else is written as found. */
      const newline = () => {
        while (out.length && /[ \t]+$/.test(out[out.length - 1])) out[out.length - 1] = out[out.length - 1].replace(/[ \t]+$/, "");
        out.push("\n" + pad);
      };
      let prev = null;
      for (let i = 0; i < nodes.length; i++) {
        const nd = nodes[i];
        if (nd.t === "text") {
          if (!/[^\s]/.test(nd.raw)) {
            /* WHITESPACE BETWEEN TWO INLINE THINGS IS A SPACE AND IS KEPT. It is dropped only where a
               newline replaces it — at the start of a line, or before a sibling that breaks. */
            if (atLineStart()) continue;
            let j = i + 1;
            while (j < nodes.length && nodes[j].t === "text" && !/[^\s]/.test(nodes[j].raw)) j++;
            if (j >= nodes.length) { if (parent && !stacks(parent) && !holdsFlexible(parent)) out.push(" "); continue; }
            if (!breaks(nodes[j], parent)) out.push(" ");
            continue;
          }
          /* a newline inside a run of text is only ever a space — HTML collapses it — so it is
             written as one, which is also what makes a second pass return the same bytes */
          let s = nd.raw.replace(/[ \t]*[\r\n]+[ \t]*/g, " ");
          let j = i + 1;
          while (j < nodes.length && nodes[j].t === "text" && !/[^\s]/.test(nodes[j].raw)) j++;
          const nxt = nodes[j];
          /* the last run in a block ends at the edge of a box, where a space cannot show */
          if ((!nxt || (nxt.t === "tag" && nxt.closing)) && parent && (stacks(parent) || holdsFlexible(parent))) s = s.replace(/\s+$/, "");
          if (atLineStart()) s = s.replace(/^\s+/, "");
          out.push(s); prev = nd;
          continue;
        }
        if (nd.t === "tag" && nd.closing) { out.push(nd.raw); prev = nd; continue; }
        let brk = breaks(nd, parent);
        if (prev && prev.t === "text") brk = false;
        if (brk && !atLineStart()) newline();
        if (nd.t === "rawtext") { out.push(clean(nd.raw)); prev = nd; continue; }
        out.push(nd.t === "tag" ? wrapTag(clean(nd.raw), indent) : nd.raw);
        if (nd.t === "tag" && nd.children) {
          if (HOLD.has(nd.name) || SVGTEXT.has(nd.name)) out.push(nd.children.map(rawOf).join(""));
          else if (nd.children.length) {
            if (holdsFlexible(nd) || stacks(nd)) {
              out.push("\n" + " ".repeat(indent + 2));
              walk(nd.children, indent + 2, nd);
              out.push("\n" + pad);
            } else walk(nd.children, indent, nd);
          }
          out.push(nd.closeRaw || ("</" + nd.name + ">"));
        }
        prev = nd;
      }
    };
    walk(tree(tokens(html)), 0, null);
    return out.join("");
  }

  return { tokens: tokens, tree: tree, rawOf: rawOf, attr: attr, displayMap: displayMap, format: format,
    markDisplays: markDisplays, BLOCK: BLOCK, VOID: VOID, HOLD: HOLD, SVGTEXT: SVGTEXT };
})();
/* THE SAVE IS THE PAGE'S OWN HTML, NOT A REBUILD OF IT. It used to be pushed through PAGE_FORMAT.format(),
   which re-tokenises and re-indents the whole document: a formatter bug became a broken file, and every
   save rewrote lines nobody touched — an attribute holding a `>` (data-mk-for=".chart:has(> tbody > …)")
   was cut at its first `>`, its tail lost, and the nodes after it were swallowed into the value. The
   clone already carries the authored whitespace, because the browser keeps the text nodes it parsed, so
   it is serialised as it stands. The only thing stripped is `data-pf`, the measuring attribute this build
   puts on the clone. tools/save-to-repo.mjs then aligns the download to the file it lands in, and refuses it
   if it would break the page's tags. */
function fullPageHTML(){const cl=document.documentElement.cloneNode(true);PAGE_FORMAT.markDisplays(document.documentElement,cl);const cb=cl.querySelector("#controlbar");if(cb)cb.innerHTML="";const to=cl.querySelector("#toast");if(to){to.textContent="";to.removeAttribute("style");}const fd=cl.querySelector("#feed");if(fd)fd.innerHTML="";cl.querySelectorAll("#hlLayer,#noteLayer,#printRoot,#errb,.pop,#completebtn,#completerow,.layout-chip,.layout-new,.layout-panel,.layout-line,.layout-grip,.fm-bar").forEach(n=>n.remove());cl.querySelectorAll("mark.nb").forEach(m=>{m.replaceWith(document.createTextNode(m.textContent))});cl.querySelectorAll("[contenteditable]").forEach(n=>n.removeAttribute("contenteditable"));const b=cl.querySelector("body");if(b){b.removeAttribute("class");b.removeAttribute("style");}cl.querySelectorAll("[data-glasp-print],.glasp-extension,.glasp-extension-toaster").forEach(n=>n.remove());cl.querySelectorAll("span[style],b[style],i[style],u[style]").forEach(s=>{const st=s.getAttribute("style")||"";if(/rgb\(|font-family|letter-spacing|font-style|background|text-shadow/.test(st)&&!/right:|left:|margin|width|gap/.test(st))s.removeAttribute("style")});cl.querySelectorAll(".content-area .block[data-state]").forEach(n=>n.removeAttribute("data-state"));try{if(window.LayoutEditor)window.LayoutEditor.clean(cl);}catch(e){}try{if(window.EqualizeRows)window.EqualizeRows.clean(cl);}catch(e){}try{if(window.FlipCards)window.FlipCards.clean(cl);}catch(e){}return "<!doctype html>"+cl.outerHTML.replace(/\s+data-pf="[^"]*"/gi,"");}
function contentAreaHTML(saved){const d=new DOMParser().parseFromString(saved,"text/html");const ca=d.querySelector(".content-area");return ca?ca.innerHTML:saved;}
function saveContent(){if(!document.querySelector(".content-area"))return;const o={action:"set",id:contentId(),type:"content",anchor:"",data:fullPageHTML(),email:gate.email,lesson:L,author:"prof",track:TRACK};notePending(o);outboxPush(o);scheduleFlush();}
/* ---- the layout layer, and the two buttons that finish an edit ---------------------------
   engines/layout-editor.js drags any node inside .content-area; it is loaded only for a teacher and only when
   edit mode opens, so a student's page never fetches it. The save path never serialises: the
   page itself is the artifact. "Save to repo" downloads the cleaned document under the page's
   own filename, and tools/save-to-repo.mjs (a local watcher) drops it into the lesson's canonical
   `tracks/<Name>/` folder and pushes.
   "Clear ink" deletes the rows that describe the OLD page — highlights, notes, answers and the
   Completed tag — because a moved block leaves them pointing at text that has moved. The
   notebook is the student's own writing and is kept. */
let layoutState = 0;   /* 0 = not asked · 1 = script loading · 2 = ready */
function loadLayout() {
  if (window.LayoutEditor) { LayoutEditor.enable(); return; }
  if (layoutState) return;
  layoutState = 1;
  const s = document.createElement("script");
  s.src = SITE+"engines/layout-editor.js";
  s.onload = function () { layoutState = 2; try { LayoutEditor.enable(); } catch (e) { } };
  s.onerror = function () { layoutState = 0; toast("Layout tool unavailable."); };
  document.body.appendChild(s);
}
function unloadLayout() {
  try { if (window.LayoutEditor) LayoutEditor.disable(); } catch (e) { }
}
function editingOnly(on) {
  ["saverepo", "clearink"].forEach(function (id) {
    const b = document.getElementById(id); if (b) b.hidden = !on;
  });
}
function saveToRepo() {
  const ca = document.querySelector(".content-area"); if (!ca) return;
  /* clean() strips the tool's own chrome first: the chip and the drag line are body children, so a
     clone taken now would carry them into the saved file. */
  try { if (window.LayoutEditor) LayoutEditor.clean(); } catch (e) { }
  const html = fullPageHTML();
  /* THE PAGE KEEPS ITS OWN NAME. `location.pathname` is percent-encoded, so a title with a space used to
     arrive as `lesson1-The-20Capability-20Map.html` — a file no watcher could match to the page it came
     from. Decoding first and then removing only the characters a filesystem refuses leaves the name the
     page actually has, spaces and all. */
  let name = "";
  try { name = decodeURIComponent(location.pathname.split("/").pop() || ""); } catch (e) { name = location.pathname.split("/").pop() || ""; }
  name = (name || "lesson.html").replace(/[<>:"/\\|?*\x00-\x1f]+/g, "-").trim() || "lesson.html";
  if (!/\.html?$/i.test(name)) name += ".html";
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
  a.download = name;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); if (a.parentNode) a.remove(); }, 5000);
  saveContent();                       /* the backend row stays the safety net, exactly as before */
  toast("Saved to Downloads — run `npm run saves` to land it in the file and push");
}
async function clearInk() {
  const gone = { highlight: 1, note: 1, answer: 1, complete: 1 };
  const rows = layer.filter(function (r) { return gone[r.type]; });
  if (!rows.length) { toast("Nothing stored on this page."); return; }
  const ok = await eodConfirm({
    title: "Clear this page's ink?",
    danger: true,
    body: rows.length + " stored item(s) — highlights, notes, answers and the Completed tag — belong to the old layout and will be deleted. The notebook is kept.",
    confirm: "Delete", cancel: "Keep"
  });
  if (!ok) return;
  rows.forEach(function (r) { send({ action: "del", id: r.id }); });
  layer = layer.filter(function (r) { return !gone[r.type]; });
  sig = layer.map(function (r) { return r.id; }).join(",");
  document.querySelectorAll("mark.nb").forEach(function (m) { m.remove(); });
  document.querySelectorAll("input[data-answer], textarea[data-answer]").forEach(function (el) {
    el.value = "";
  });
  document.querySelectorAll('input[type="radio"]').forEach(function (el) { el.checked = false; });
  doneBlocks();
  completeNow = false; renderCompleteBtn();
  try { hlReflow(); ntReflow(); } catch (e) { }
  toast("Cleared " + rows.length + " item(s)");
}
/* ---- TEXT MODE: ONE ITEM IS THE EDITING HOST ------------------------------------------------
   THE AREA IS NOT EDITABLE. An element may merge, delete and split only inside its editing host,
   so with `.content-area` as the host a Backspace at the start of a cell's paragraph reached into
   the row above, Enter built structure wherever it was pressed, Ctrl+A selected the whole page
   and a paste could arrive as markup. The host is the ITEM under the press — the nearest
   paragraph, list item, cell, heading, figure, table, summary or item div, never a `.rows` and
   never a `.block` — chosen on pointerdown, which runs before the browser places the caret.
   None of it reaches the saved page: fullPageHTML() strips every contenteditable, and leaving
   edit mode drops the host.
   INSIDE A HOST, AN EDIT NEVER BUILDS STRUCTURE: Enter and Shift+Enter are one line break, and a
   paste is its plain text, one line at a time. The break and the pasted text are the browser's own
   edit commands where it has them and written by hand where it declines, so the caret stays the
   browser's and undo keeps working. */
let hostEl = null;
const HOSTY = 'p,li,td,th,dt,dd,figure,table,pre,blockquote,h1,h2,h3,h4,h5,h6,summary';
function hostArea(){ return document.querySelector('.content-area'); }
/* the nearest item a press belongs to; null where there is none (a row's own padding, the page) */
function hostFor(t) {
  const area = hostArea();
  if (!area || !t || t.nodeType !== 1 || !area.contains(t)) return null;
  const box = (t.closest && (t.closest('.rows>*') || t.closest('.block'))) || null;
  let div = null;
  for (let n = t; n && n !== area; n = n.parentElement) {
    if (n.nodeType !== 1) break;
    if (n.matches(HOSTY)) return n;
    if (n.tagName === 'DIV' && n !== box && !(n.classList && n.classList.contains('rows'))) div = n;
    if (n === box) break;
  }
  return div || box;
}
function setHost(n) {
  if (hostEl === n) return;
  if (hostEl) hostEl.removeAttribute('contenteditable');
  hostEl = n && n.nodeType === 1 ? n : null;
  if (hostEl) hostEl.setAttribute('contenteditable', 'true');
}
/* the one door to the host: engines/layout-editor.js drops it for the length of a drag and hands a new block's
   headline to it, so no second file keeps its own idea of what is editable */
window.editText = { host: function () { return hostEl; }, set: setHost, drop: function () { setHost(null); } };
/* A LINE BREAK IS WRITTEN HERE, NOT BUILT: the browser's own command first, and a `<br>` by hand
   where it declines (a cancelled `beforeinput` is not always a command it will run). A break at
   the end of the item takes a second `<br>`, or the empty line the caret sits on has no height. */
function lineBreak() {
  const s = window.getSelection();
  if (!s || !s.rangeCount) return;
  try { if (document.execCommand('insertLineBreak')) return; } catch (e) { }
  const r = s.getRangeAt(0);
  r.deleteContents();
  const br = document.createElement('br');
  r.insertNode(br);
  let tail = br.nextSibling;
  while (tail && tail.nodeType === 3 && !tail.nodeValue.trim()) tail = tail.nextSibling;
  const caret = document.createRange();
  if (!tail && br.parentNode) {
    const pad = document.createElement('br');
    br.parentNode.insertBefore(pad, br.nextSibling);
    caret.setStartBefore(pad);
  } else caret.setStartAfter(br);
  caret.collapse(true);
  s.removeAllRanges();
  s.addRange(caret);
}
function insertText(s) { try { document.execCommand('insertText', false, s); } catch (e) { } }
function textPress(e) {
  if (!editing) return;
  const t = e.target && e.target.nodeType === 1 ? e.target : null;
  if (!t || !t.closest) return;
  /* a press on a control is the control's, not the text's */
  if (t.closest('input,textarea,button,select,option,a,label,.pop,.layout-panel,.layout-chip,.layout-grip')) return;
  setHost(hostFor(t));
}
function textInput(e) {
  if (!editing || !hostEl) return;
  const t = e.target;
  if (!(t === hostEl || (t && hostEl.contains(t)))) return;
  const type = e.inputType;
  if (type === 'insertParagraph' || type === 'insertLineBreak') {
    e.preventDefault();
    lineBreak();
  } else if (type === 'insertFromPaste' || type === 'insertFromDrop') {
    e.preventDefault();
    const dt = e.dataTransfer;
    const html = dt ? String(dt.getData('text/html') || '') : '';
    /* A HEADING COPIED FROM ANOTHER PAGE ARRIVES AS A HEADING, not as its text inside whatever the
       caret was in. engines/layout-editor.js owns where a section heading may stand, so it places it and records it
       on its own undo stack; anything else on the clipboard is the plain text below. */
    if (html && window.LayoutEditor && LayoutEditor.pasteHeading && LayoutEditor.pasteHeading(html, hostEl)) return;
    const txt = dt ? String(dt.getData('text/plain') || '') : '';
    txt.replace(/\r/g, '').split('\n').forEach(function (line, i) {
      if (i) lineBreak();
      if (line) insertText(line);
    });
  }
}
/* A SUMMARY'S SPACE AND ENTER ARE THE FOLD'S, NOT THE CARET'S. A `<summary>` answers Space and
   Enter by opening or shutting its `<details>`, so a title typed in edit mode lost every space — a
   section saved as "Authoranoptimallesson" instead of "Author an optimal lesson" — and Enter folded
   the section instead of breaking the line. The press is taken here, before the fold acts on it, and
   the character is written by hand: a real space (execCommand, so undo still walks back through it),
   a real break (the same `lineBreak()` the rest of the mode uses). */
function textFold(e) {
  if (!editing || !hostEl || hostEl.tagName !== 'SUMMARY') return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === ' ') { e.preventDefault(); insertText(' '); }
  else if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); lineBreak(); }
}
function textMode(on) {
  if (!on) { setHost(null); fmHide(); }
  const area = hostArea();
  if (!area || area.__textMode === !!on) return;
  area.__textMode = !!on;
  const add = on ? 'addEventListener' : 'removeEventListener';
  area[add]('pointerdown', textPress, true);
  area[add]('beforeinput', textInput, true);
  area[add]('keydown', textFold, true);
}

/* ---- FORMATTING: what the page already owns, from a hotkey or from the bar --------------------
   THE OUTPUT IS THE SHEET'S OWN VOCABULARY: <b>, <i>, <code>, <span data-native>, and one class from
   the editor's palette (.c-…, .f-…). Legacy pages also keep their <span lang="pt"> native spans.
   No inline colour and no inline font-family, for two reasons: `fullPageHTML()` strips both from a
   saved page, and a class is re-pointed by a dark look while an inline value is not. JUSTIFICATION IS
   THE ONE INLINE STYLE, on the item the caret is in — the same property engines/layout-editor.js's
   Alt+click centring writes, and the save keeps it.
   EVERY COMMAND IS THE BROWSER'S OWN (execCommand), so Ctrl+Z walks back through a format exactly as
   it walks back through typing — the page's structure is not touched. */
const FM_SW = [['c-ink', 'Ink'], ['c-ink2', 'Second ink'], ['c-dim', 'Grey'], ['c-ptw', 'Ochre'],
  ['c-accent', 'Accent'], ['c-blue', 'Blue'], ['c-green', 'Green'], ['c-err', 'Red'], ['c-warn', 'Amber']];
const FM_FAM = [['f-serif', 'Serif'], ['f-mono', 'Mono'], ['f-display', 'Display'], ['f-sans', 'Sans']];
const FM_ALIGN = [['left', 'Left'], ['center', 'Centre'], ['right', 'Right'], ['justify', 'Justify']];
const FM_KEEP = { B: 1, I: 1, EM: 1, STRONG: 1, CODE: 1, BR: 1 };
const FM_CLASS = /^(c-(ink2?|dim|ptw|accent|blue|green|err|warn)|f-(serif|mono|display|sans))$/;
let fmBar = null;
function fmVar(cls) { return cls === 'c-ink2' ? '--ink-2' : '--' + cls.slice(2); }
/* a fragment in, safe HTML out: the tags above, the native role, the palette classes, and text.
   Anything else — a wrapper div, a style, a foreign class — is unwrapped and its content kept. */
function fmClean(src, drop) {
  const box = document.createElement('div');
  (function walk(node, out) {
    for (let n = node.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3) { out.appendChild(document.createTextNode(n.nodeValue)); continue; }
      if (n.nodeType !== 1) continue;
      if (/^(SCRIPT|STYLE|IFRAME|OBJECT|TEMPLATE)$/.test(n.tagName)) continue;   /* never pasted in */
      if (n.tagName === 'SPAN') {
        /* `drop` takes the classes of the family being applied away from what is INSIDE the selection:
           a colour set over a paragraph has to win over the blue on three words of it, or the outer
           class is inherited and the inner one still paints. */
        const cls = String(n.getAttribute('class') || '').split(/\s+/)
          .filter(c => FM_CLASS.test(c) && !(drop && drop.test(c)));
        const native = n.hasAttribute('data-native');
        const legacyPt = !document.documentElement.hasAttribute('data-native-role') && n.getAttribute('lang') === 'pt';
        if (!cls.length && !native && !legacyPt) { walk(n, out); continue; }
        const sp = document.createElement('span');
        if (native) sp.setAttribute('data-native', '');
        if (legacyPt) sp.setAttribute('lang', 'pt');
        if (cls.length) sp.setAttribute('class', cls.join(' '));
        walk(n, sp); out.appendChild(sp); continue;
      }
      if (!FM_KEEP[n.tagName]) { walk(n, out); continue; }
      const el = document.createElement(n.tagName.toLowerCase());
      walk(n, el); out.appendChild(el);
    }
  })(src, box);
  return box.innerHTML;
}
function fmSel() { const s = window.getSelection(); return s && s.rangeCount ? s : null; }
function fmHost() { return window.editText && window.editText.host(); }
/* The native role is data-native on new pages. A legacy page has no role-marker contract, so its
   existing lang=pt spans remain native; the page marker keeps that fallback out of new tracks. */
function fmIsNative(n) {
  if (!n || !n.getAttribute) return false;
  if (n.hasAttribute('data-native')) return true;
  return !document.documentElement.hasAttribute('data-native-role') && n.getAttribute('lang') === 'pt';
}
/* the element of the selection that already carries this format, if any */
function fmInside(def) {
  const s = fmSel(), host = fmHost();
  if (!s) return null;
  let n = s.anchorNode;
  n = n && n.nodeType === 1 ? n : (n && n.parentElement);
  for (; n && n !== host; n = n.parentElement) {
    if (def.native && fmIsNative(n)) return n;
    if (def.tag && n.tagName === def.tag.toUpperCase()) return n;
    if (def.lang && n.getAttribute && n.getAttribute('lang') === def.lang) return n;
    if (def.cls && n.classList && n.classList.contains(def.cls)) return n;
  }
  return null;
}
function fmUnwrap(el) {
  const s = fmSel(); if (!s) return;
  const r = document.createRange();
  r.selectNode(el);
  s.removeAllRanges(); s.addRange(r);
  document.execCommand('insertHTML', false, fmClean(el));
}
function fmWrap(def) {
  const s = fmSel(); if (!s || s.isCollapsed) return false;
  /* a colour replaces a colour and a family replaces a family, across the whole selection */
  const drop = def.cls ? (/^c-/.test(def.cls) ? /^c-/ : /^f-/) : null;
  const body = fmClean(s.getRangeAt(0).cloneContents(), drop);
  const open = def.tag ? '<' + def.tag + '>'
    : def.native ? '<span data-native>'
      : def.lang ? '<span lang="' + def.lang + '">'
        : '<span class="' + def.cls + '">';
  document.execCommand('insertHTML', false, open + body + (def.tag ? '</' + def.tag + '>' : '</span>'));
  return true;
}
/* THE BAR IS PLACED OVER A RANGE, SO THE RANGE IS REMEMBERED. Anything on a lesson page may take the
   selection away between the bar appearing and a button being pressed — a stray focus change, or a
   press that lands on a control the browser hands focus to. `fmRestore()` puts the remembered range
   and the host's focus back before the command runs, so a format is applied to the text the teacher
   selected even when the live selection no longer says so. */
let fmLast = null;
function fmRestore() {
  const h = fmHost();
  if (!h) return false;
  try { h.focus({ preventScroll: true }); } catch (e) { try { h.focus(); } catch (e2) { } }
  const s = fmSel();
  if (s && !s.isCollapsed && s.anchorNode && h.contains(s.anchorNode)) return true;
  if (fmLast && fmLast.host === h && fmLast.range) {
    try {
      const sel = window.getSelection();
      sel.removeAllRanges(); sel.addRange(fmLast.range);
      return true;
    } catch (e) { }
  }
  return false;
}
/* IS EDIT MODE OPEN? `editing` is engine1.js's own global (`let editing=false`, engine1.js:41) and this
   file only ever assigns it (`editing=!editing`), so a read can meet a binding that is not there yet —
   a selection change fires during load, before engine1 has run. A read that throws is a read that says
   no, never an exception in a listener the browser calls on every selection. */
function fmOn() { try { return !!editing; } catch (e) { return false; } }
function fmApply(key) {
  if (!fmOn() || !fmHost()) { console.warn('[format] no editing host', { editing: fmOn(), host: !!fmHost() }); return; }
  fmRestore();
  if (key === 'b') document.execCommand('bold');
  else if (key === 'i') document.execCommand('italic');
  else {
    const def = key === 'code' ? { tag: 'code' } : key === 'native' ? { native: true } : { cls: key };
    const have = fmInside(def);
    if (have) fmUnwrap(have); else fmWrap(def);
  }
  fmPaint();
}
/* justification is the item's own property, never a box around it */
function fmAlign(dir) {
  const h = fmHost();
  if (!h) return false;
  h.style.textAlign = dir;
  if (!h.getAttribute('style')) h.removeAttribute('style');
  return true;
}
function fmBuild() {
  if (fmBar) return fmBar;
  fmBar = document.createElement('div');
  fmBar.className = 'fm-bar';
  fmBar.setAttribute('role', 'toolbar');
  fmBar.setAttribute('aria-label', 'formatting');
  let html = '<button type="button" data-fm="b" title="Bold — Alt+B"><b>B</b></button>' +
    '<button type="button" data-fm="i" title="Italic — Alt+I"><i>I</i></button>' +
    '<button type="button" data-fm="code" title="Code — Alt+C">&lt;/&gt;</button>' +
    '<button type="button" data-fm="native" title="Native language — Alt+P">N</button>' +
    '<span class="fm-sep"></span>';
  FM_SW.forEach(c => {
    html += '<button type="button" class="fm-sw" data-fm="' + c[0] + '" title="' + c[1] +
      '" aria-label="' + c[1] + '" style="background:var(' + fmVar(c[0]) + ')"></button>';
  });
  html += '<span class="fm-sep"></span>';
  FM_FAM.forEach(c => {
    html += '<button type="button" data-fm="' + c[0] + '" title="' + c[1] +
      '" style="font-family:var(' + fmVar(c[0]) + ')">Aa</button>';
  });
  html += '<span class="fm-sep"></span>';
  FM_ALIGN.forEach((a, i) => {
    html += '<button type="button" data-fm="al-' + a[0] + '" title="' + a[1] + ' — Alt+' + (i + 1) +
      '" aria-label="' + a[1] + '">' + a[1].slice(0, 1) + '</button>';
  });
  fmBar.innerHTML = html;
  /* THE PRESS IS TAKEN AT POINTERDOWN, NOT AT CLICK. A press that hides the bar (a stray selection
     change, a focus loss) never delivers a click to the button it started on, so the action would be
     lost with the bar; the press is the earliest event there is, and it cannot be taken away.
     A keyboard activation has no pointerdown, so `click` still runs it — after a grace period, so a
     real press is never applied twice. */
  let fmPressed = 0;
  const act = k => {
    if (k.indexOf('al-') === 0) { fmAlign(k.slice(3)); fmPaint(); } else fmApply(k);
  };
  fmBar.addEventListener('pointerdown', e => {
    const b = e.target && e.target.closest ? e.target.closest('[data-fm]') : null;
    e.preventDefault();                       /* keep the caret and the selection where they are */
    if (!b) return;
    fmPressed = Date.now();
    e.stopPropagation();
    act(b.getAttribute('data-fm'));
  });
  fmBar.addEventListener('mousedown', e => { e.preventDefault(); });
  fmBar.addEventListener('click', e => {
    const b = e.target && e.target.closest ? e.target.closest('[data-fm]') : null;
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    if (Date.now() - fmPressed < 800) return;  /* already done at the press */
    act(b.getAttribute('data-fm'));
  });
  document.body.appendChild(fmBar);
  return fmBar;
}
function fmHide() { if (fmBar) fmBar.style.display = 'none'; }
function fmPaint() {
  if (!fmBar) return;
  [].forEach.call(fmBar.querySelectorAll('[data-fm]'), b => {
    const k = b.getAttribute('data-fm');
    let on = false;
    if (k === 'b' || k === 'i') { try { on = document.queryCommandState(k === 'b' ? 'bold' : 'italic'); } catch (e) { } }
    else if (k === 'code') on = !!fmInside({ tag: 'code' });
    else if (k === 'native') on = !!fmInside({ native: true });
    else if (k.indexOf('al-') === 0) { const h = fmHost(); on = !!h && String(h.style.textAlign || '') === k.slice(3); }
    else on = !!fmInside({ cls: k });
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}
/* the bar rides the selection: it appears over a range of text and goes when the caret folds */
function fmPlace() {
  if (!fmBar || !fmOn() || !fmHost()) { fmHide(); return; }
  const s = fmSel();
  if (!s || s.isCollapsed) { fmHide(); return; }
  const r = s.getRangeAt(0).getBoundingClientRect();
  if (!r || (!r.width && !r.height)) { fmHide(); return; }
  /* the range the bar stands over, kept for the press — see fmRestore() */
  try { fmLast = { host: fmHost(), range: s.getRangeAt(0).cloneRange() }; } catch (e) { fmLast = null; }
  fmBar.style.display = 'flex';
  const b = fmBar.getBoundingClientRect();
  const left = Math.min(Math.max(8, r.left + r.width / 2 - b.width / 2), window.innerWidth - b.width - 8);
  let top = r.top - b.height - 8;
  if (top < 8) top = r.bottom + 8;
  fmBar.style.left = Math.round(left) + 'px';
  fmBar.style.top = Math.round(top) + 'px';
}
document.addEventListener('selectionchange', () => {
  if (!fmOn() || !fmHost()) { fmHide(); return; }
  fmBuild(); fmPlace(); fmPaint();
});
/* ALT+LETTER FORMATS, ALT+1–4 ALIGNS. Alt+E (edit mode) is read before this and is not touched. */
document.addEventListener('keydown', e => {
  if (!fmOn() || !fmHost() || !e.altKey || e.ctrlKey || e.metaKey) return;
  const k = String(e.key || '').toLowerCase();
  const fmt = { b: 'b', i: 'i', c: 'code', p: 'native' };
  if (fmt[k]) { e.preventDefault(); e.stopPropagation(); fmApply(fmt[k]); return; }
  const al = { '1': 'left', '2': 'center', '3': 'right', '4': 'justify' };
  if (al[k]) { e.preventDefault(); e.stopPropagation(); fmAlign(al[k]); fmPaint(); }
}, true);
function toggleEditMode(){
 if(STUDENT!==gate.email){toast("Switch to your own account to edit content.");return;}
 editing=!editing;
 document.body.classList.toggle("editing",editing);
 const ca=document.querySelector(".content-area"),eb=document.getElementById("editpage");
 if(editing){
  /* THE PAGE IS EDITED AS IT IS SOLVED. The solver's numbers stay on the live page while the layer is
     on — flex, width, the spacing margins and the data-eq mark — so what the teacher drags against is
     the geometry a reader gets, and a cell carries its own width when it moves. A drop re-solves the
     row it landed in (LayoutEditor.resolve), and Done re-solves the whole page. The reveal class has to
     be present: the sheet hides .content-area while it is missing. */
  if(window.EqualizeRows) document.documentElement.classList.add("eq-ready");
  savedLive=ca.innerHTML;

  nbkVal=(document.getElementById("feed")||{}).value||"";
  const cov=layer.find(r=>r.type==="content"&&r.data);
  if(cov)ca.innerHTML=contentAreaHTML(cov.data);
  else document.querySelectorAll("mark.nb").forEach(m=>{m.replaceWith(document.createTextNode(m.textContent))});
  wireListen();
  textMode(true);                     /* the item under the press becomes the editing host */
  hlReflow();ntReflow();
  loadLayout();editingOnly(true);      /* the drag layer rides with edit mode, and only with it */
  if(eb)eb.textContent="✔️ Done";
  toast(OPENPAGE
    ? "Edit mode — click to type, Shift+drag to move a block, Alt+click to centre one; 💾 Save to repo keeps it"
    : "Edit mode — click to type, Shift+drag to move a block, Alt+click to centre one; ✔️ Done saves");
 }else{
  textMode(false);                    /* drops the host, so nothing stays editable */
  unloadLayout();editingOnly(false);   /* disable() also strips the chip and the drag line, so the save is clean */
  if(eb)eb.textContent="✏️ Edit";
  saveContent();
  /* On a gate page the server holds the layout and the reload reads it from there, so the live page goes
     back to what it was before the edit. An OPEN page has no server: reverting here would throw away the
     arrangement the teacher just made, and nothing exists to load it back from. It keeps what it has. */
  if (!OPENPAGE) ca.innerHTML = savedLive;
  /* DONE RE-SOLVES: the widths are measured again for the page the teacher left, so the geometry is the
     solver's and not a sum of what the drags happened to carry. */
  if(window.EqualizeRows){ try{ EqualizeRows.clean(document); EqualizeRows.run(); }catch(e){} }
  eqRun=null;
  renderCompleteBtn();
  const fdn=document.getElementById("feed");if(fdn)fdn.value=nbkVal;
  toast(OPENPAGE
    ? "Layout kept in this tab. 💾 Save to repo writes it to the file."
    : "Saved");
 }
}
/* ALT+E TOGGLES EDIT MODE, FROM ANYWHERE. The hotkey lives here rather than in engines/layout-editor.js because
   engines/layout-editor.js is only loaded when the layer is; this file is on the page from the start, so the combo can
   ENTER edit mode as well as leave it. It runs the button's own function, so it does exactly what
   Edit / Done does — save, revert where the server holds the layout, and re-solve. */
document.addEventListener("keydown",function(e){
 if(!e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.key!=="e"&&e.key!=="E")return;
 e.preventDefault();e.stopPropagation();
 toggleEditMode();
},true);
/* shared notebook: a plain textarea, one per student+lesson, auto-saved (debounced) */
const nbId=()=>"notebook_"+STUDENT+"_"+L;
let nbTimer=null;
function nbSave(){const fd=document.getElementById("feed");if(!fd)return;send({action:"set",id:nbId(),type:"notebook",anchor:"",data:fd.value,track:TRACK});}
document.addEventListener("input",e=>{if(e.target&&e.target.id==="feed"){clearTimeout(nbTimer);nbTimer=setTimeout(nbSave,800);}});
/* ---- exercise answers (input.gap / radio / translation textareas) — type "answer" ------------
   THE NUMBER IS THE IDENTITY. A control carrying a number in `name` — `a1c1` for an item, `a1c1g1`
   for its first gap (FUNCTION.md [CONTENT]) — is keyed by that name alone: the number is unique on the
   page, so no ruler and no ordinal are needed, and rewording or reordering leaves every answer where
   it was. A control with no such name is keyed the LEGACY way, unchanged: anchor = the text the field
   answers (a gap's prompt, a question's stem, a translation box's prompt), with {b,o} (the highlight
   ruler) as the tie-breaker for duplicate text. Server stays the source of truth; an empty answer
   DELETES its row (no empty-row bloat); restore skips a control the student is currently typing in
   plus any row whose local write is still in flight. */
const ansNorm=s=>lineNorm(String(s==null?"":s)).replace(/\s+/g," ").trim();
const ANS_TYPED='input[data-answer], textarea[data-answer]';
function ansGroup(el){return el&&el.closest?el.closest('[data-group]'):null}
function ansOptText(el){const lab=el&&el.closest?el.closest('label'):null;return ansNorm(lab?lab.textContent:'')}
/* one authored data-group token per option group: stamp it onto every radio so the browser groups them */
function stampGroups(){
 document.querySelectorAll('[data-group]').forEach(function(g){
  const tok=(g.getAttribute('data-group')||'').trim();if(!tok)return;
  g.querySelectorAll('input[type="radio"]').forEach(function(r){r.setAttribute('name',tok)});
 });
}
/* the sheet sizes each gap from its own answer; an authored --gap-w still wins */
function sizeGaps(){
 document.querySelectorAll('input[data-answer]').forEach(function(el){
  if(el.style.getPropertyValue('--gap-w'))return;
  const longest=String(el.getAttribute('data-answer')||'').split('|')
   .reduce(function(m,s){return Math.max(m,s.trim().length)},0);
  el.style.setProperty('--gap-w','calc('+Math.max(3,longest+1)+'ch + 1.2em)');
 });
}
/* ENGINE2 SYNC: this item walk mirrors the qn counter increments and h2 reset in the
   NEW ANSWER / NUMBERING CONTRACT block of style.css. If those selectors change, change
   isAnswerItem/buildItemMap with them so the backend anchor matches the visible number. */
let ANS_ITEM_MAP=null;
function ansHasDirect(el,sel){for(let c=el.firstElementChild;c;c=c.nextElementSibling){if(c.matches&&c.matches(sel))return true}return false}
function ansIsItem(el){
 if(el.matches&&el.matches('table.qtable>tbody[data-group]'))return true;
 const tag=el.tagName;
 if((/^(P|LI|TD|TH)$/.test(tag)||(el.classList&&el.classList.contains('say')))&&ansHasDirect(el,'input[data-answer]'))return true;
 if(/^(P|LI|TD|TH|DIV)$/.test(tag)&&ansHasDirect(el,'textarea[data-answer]'))return true;
 return false;
}
function buildItemMap(){
 const map=new WeakMap();let sec=0,item=0;
 document.body.querySelectorAll('*').forEach(function(el){
  if(el.tagName==='H2'){sec++;item=0;return;}
  if(ansIsItem(el)){item++;map.set(el,'s'+sec+'i'+item);}
 });
 return map;
}
function itemMap(){if(!ANS_ITEM_MAP)ANS_ITEM_MAP=buildItemMap();return ANS_ITEM_MAP;}
function ansItemKeyOf(el){
 const box=el&&el.parentElement;if(!box)return null;
 const key=itemMap().get(box);if(!key)return null;
 const ct=[];for(let c=box.firstElementChild;c;c=c.nextElementSibling){if(c.matches&&c.matches(ANS_TYPED))ct.push(c);}
 if(ct.length>1){const i=ct.indexOf(el);if(i>=0)return key+'g'+(i+1);}
 return key;
}
stampGroups();sizeGaps();
/* THE TEXT A GAP ANSWERS = the nearest ancestor that carries text: its own parent for a normal prompt
   ("a ___ locker"), the ROW for a gap alone in a table cell (<td><input class="gap"></td>), the BLOCK for a
   lone .blanks line whose only text is the sibling native-role (`data-native`) gloss. (hlBlockOf is no help: a <div> IS a text
   block, so the empty wrapper would be the block.)

   ITS PLACE = the ordinal among the gaps sharing that anchor (-1, -2, …) whenever the parent holds more than
   one gap or carries no text, because such gaps share an anchor AND a text offset (an empty cell has no text
   node at all, so ansPos gives null and ansRowFor(anchor,null) returns the FIRST row) — the second answer
   used to overwrite the first (B-I12). A text offset is never negative, so an ordinal can never collide with
   one. A normal single-gap prompt keeps its exact old anchor and offset: nothing already saved is re-keyed. */
/* THE ANCHOR IS THE ITEM, NOT ITS NUMBER. A gap alone in a table cell used to take the CELL's text as its
   anchor, and the only text in that cell is the item number — so every such gap was keyed "1.", "2." …, the
   same strings the next block's items carry, and the only thing telling two of them apart was the {b,o}
   offset. That offset is an INDEX into the page's block list, and engine4 inserts a stage into every game
   block at load: a row saved while those stages existed is looked up at the next load before they do, the
   offset misses by a few, the answer does not come back — and then the unload's save wrote the empty field
   over the row. So a number-only ancestor is SKIPPED and the walk continues to the row/cell that carries
   the item's own words, which is unique and does not move. */
function ansNumberOnly(p){const t=ansNorm(p.textContent||"");return /^\d+\.?$/.test(t)}
function ansAnchorOf(el){let p=el.parentElement;
 while(p){const t=ansNorm(p.textContent);if(t&&!ansNumberOnly(p))return t;p=p.parentElement}
 return""}
/* the anchor the same control had before the rule above (its nearest ancestor, number and all) — read only
   as a FALLBACK by ansRowFor, so an answer saved under the old key is still found and migrates to the new
   one the next time the student answers it. Nothing is lost to the change. */
function ansAnchorLegacy(el){let p=el.parentElement;
 while(p){const t=ansNorm(p.textContent);if(t)return t;p=p.parentElement}
 return""}
function ansCellPos(el,a){const blk=hlBlockOf(el);if(!blk)return null;
 const b=hlBlocks().indexOf(blk);if(b<0)return null;
 let k=0;const gs=blk.querySelectorAll("input[data-answer], textarea[data-answer]");
 for(let i=0;i<gs.length;i++){const g=gs[i];
  if(g.id==="feed")continue;                     /* the notebook is not an item, so it is not counted */
  if(g===el)break;
  if(ansAnchorOf(g)===a)k++;}
 return{b:b,o:-1-k}}
/* TWO CONTROLS IN ONE CELL SHARE AN ANCHOR **and** a text offset (the cell's first text node), so they
   were written to the SAME row and the second answer silently replaced the first. The ordinal is
   therefore taken whenever the wrapper holds more than one control of EITHER kind — a gap or a
   textarea — not only more than one gap. A wrapper with a single control keeps the exact offset it
   always had, so nothing already saved is re-keyed. */
function ansGap(el,w){
 const a=ansAnchorOf(el);if(!a)return null;
 const many=w.querySelectorAll&&w.querySelectorAll("input[data-answer], textarea[data-answer]").length>1;
 if(!many&&ansNorm(w.textContent))return{anchor:a,posEl:w};
 return{anchor:a,posEl:w,pos:ansCellPos(el,a)}}
function ansPosOf(o){if(!o)return null;if(o.pos)return o.pos;return o.posEl?ansPos(o.posEl):null}
function ansOf(el){
 if(el.matches&&el.matches('input[type="radio"]')){
  /* a choice group is keyed by its numbered item (section+item) when it is a numbered item;
     an unnumbered group (tlx/game) falls back to its authored data-group token. */
  const g=ansGroup(el);if(!g)return null;
  const key=itemMap().get(g);
  if(key)return{anchor:key,posEl:null,pos:null};
  const tok=(g.getAttribute("data-group")||"").trim();if(!tok)return null;
  return{anchor:"group:"+tok,posEl:null,pos:null}}
 if(el.matches&&el.matches("input[data-answer]")){
  const key=ansItemKeyOf(el);if(key)return{anchor:key,posEl:null,pos:null};
  const w=el.parentElement;if(!w)return null;return ansWithAlt(el,ansGap(el,w))}
 if(el.matches&&el.matches("textarea[data-answer]")){
  const key=ansItemKeyOf(el);if(key)return{anchor:key,posEl:null,pos:null};
  const w=el.parentElement;if(!w)return null;
  return ansWithAlt(el,ansGap(el,w)||{anchor:ansNorm(w.textContent),posEl:w})}
 /* a numbered control is its own identity — see the header comment above. */
 const num=(typeof el.name==="string"&&/^a\d+[a-z]\d+(g\d+)?$/.test(el.name))?el.name:null;
 if(num)return{anchor:num,posEl:null,pos:null};
 return null}
/* the same control's PREVIOUS anchor (its nearest text ancestor, item number and all) is carried beside the
   stable one so a row saved under the old key is still found — see ansRowFor */
function ansWithAlt(el,o){
 if(!o||!o.anchor)return o;
 const a=ansAnchorLegacy(el);
 if(a&&a!==o.anchor)o.alt=a;
 return o}
function ansPos(posEl){const blk=hlBlockOf(posEl);if(!blk)return null;
 const b=hlBlocks().indexOf(blk);if(b<0)return null;
 const w=document.createTreeWalker(posEl,NodeFilter.SHOW_TEXT);const n=w.nextNode();
 const o=n?hlOffset(blk,n,0):-1;return o<0?null:{b,o}}
let ansLocal=[];
function ansRows(){
 const rows=layer.filter(r=>r.type==="answer");
 ansLocal=ansLocal.filter(r=>{const p=pendingFor(r.id);return !!p&&p.action!=="del"});
 ansLocal.forEach(r=>{const i=rows.findIndex(x=>x.id===r.id);if(i>=0)rows[i]=r;else rows.push(r)});
 return rows;
}
function ansValueOf(r){if(!r)return"";let j=null;try{j=JSON.parse(String(r.data||"{}"))}catch(e){return String(r.data||"")}
 return(j&&typeof j.v==="string")?j.v:""}
function ansRowFor(t,pos,alt){let rows=ansRows().filter(r=>r.anchor===t);
 if(!rows.length&&alt&&alt!==t)rows=ansRows().filter(r=>r.anchor===alt);  /* saved before the anchor rule */
 if(!rows.length)return null;
 if(!pos)return rows[0];
 /* AN ORDINAL IS THE IDENTITY. Two controls that share one anchor are told apart by the ordinal (-1, -2 …),
    and the ordinal counts SIBLING CONTROLS, so it does not move when the page around them changes — while
    `b` beside it is an index into the whole page's block list and does drift (a game inserts its stage at
    load). So an ordinal row is matched on the ordinal alone: the second field of a cell can neither take
    the first one's row nor lose its own to a moved index. */
 if(pos.o<0){
  const m=rows.filter(r=>{const p=nbDataPos(r.data);return p&&p.o===pos.o});
  return m.length===1?m[0]:null}
 const hit=rows.find(r=>{const p=nbDataPos(r.data);return p&&p.b===pos.b&&p.o===pos.o});
 if(hit)return hit;
 /* a text offset can drift too (a block is edited, a game inserts its stage): when the anchor names exactly
    ONE answer, that row IS this control's answer and a moved offset must not hide it */
 return rows.length===1?rows[0]:null}
function ansSet(t,v,pos,alt){
 const cur=ansRowFor(t,pos,alt);
 if(v===""){
  if(cur){layer=layer.filter(x=>x.id!==cur.id);ansLocal=ansLocal.filter(r=>r.id!==cur.id);send({action:"del",id:cur.id});}
  return;
 }
 if(cur&&ansValueOf(cur)===v)return;
 const id=cur?cur.id:(Date.now()+"_"+Math.floor(Math.random()*9999));
 const data=JSON.stringify(pos?{v:v,b:pos.b,o:pos.o}:{v:v});
 const row={id:id,type:"answer",anchor:t,author:who(),ts:new Date().toISOString(),data:data};
 const i=layer.findIndex(x=>x.id===id);
 const merged=i>=0?(layer[i]=Object.assign({},layer[i],row)):(layer.push(row),row);
 ansLocal=ansLocal.filter(r=>r.id!==id);ansLocal.push(merged);
 send({action:cur?"set":"add",id:id,type:"answer",anchor:t,data:data});
}
function ansSaveEl(el){const o=ansOf(el);if(!o||!o.anchor)return;
 const v=(el.matches&&el.matches('input[type="radio"]'))?ansOptText(el):el.value;
 ansSet(o.anchor,v,ansPosOf(o),o.alt);}
/* AN EMPTY FIELD IS NOT AN ERASED ANSWER. `ansSaveAll` (the unload flush) used to write EVERY field's
   current value, so a field the page had simply not restored yet — its row saved under a drifted offset,
   or read before the page finished building itself — was written back as "" and its row DELETED on the
   server. That is how the answers went one at a time on successive refreshes (owner report 2026-11-20).
   Only a field the STUDENT actually edited is saved from here on: `ansDirty` is marked by the input and
   change handlers, and an untouched field can never overwrite what the server holds. */
const ansDirty=new WeakSet();
function ansMarkDirty(el){if(el&&el.nodeType===1)ansDirty.add(el)}
/* THE DEBOUNCE IS PER FIELD. One shared timer meant that typing in a second field within 800 ms
   cancelled the first field's pending save outright — reported against a block that puts a
   listen-and-write field under each line of the same cell, where the second answer arrived and the
   first never did. Each field now carries its own timer, so nothing can cancel anything else. */
const ansTimers=new WeakMap();
document.addEventListener("input",e=>{const t=e.target;
 if(t&&t.matches&&t.matches(ANS_TYPED)){
  if(OPENPAGE){guestCry();return;}                /* a guest's words stay on the screen and go no further */
  ansMarkDirty(t);
  clearTimeout(ansTimers.get(t));
  ansTimers.set(t,setTimeout(()=>ansSaveEl(t),800));}});
/* a gap or a choice finishes its answer when the field is LEFT (blur / Tab / Enter) — a radio saves on
   its own change, and the notebook keeps its own debounce below */
document.addEventListener("change",e=>{const t=e.target;
 if(t&&t.matches&&(t.matches(ANS_TYPED)||t.matches('input[type="radio"]'))){
  if(OPENPAGE){guestCry();return;}                /* the choice shows on the page; it is not saved */
  ansMarkDirty(t);ansSaveEl(t);}
 else if(t&&t.id==="feed")nbSave();});
/* re-clicking an already-checked radio DE-SELECTS it (and clears its saved answer). The browser runs the
   PRE-CLICK activation first — it CHECKS the radio (unchecking its group) and only then dispatches the
   click — and reverts that if the click is cancelled. So `checked` inside a click handler is ALWAYS true
   and can never tell a first click from a re-click: testing it (the code before 2026-11-03) cancelled
   EVERY radio click, and the browser's revert put the group back on its previous option — reported as
   "the radios do not accept input" / "the picked choice reverts". The pre-click state is captured on
   pointerdown / mousedown / keydown (all run BEFORE the activation), and the de-select happens AFTER the
   click, because cancelling the click would only make the browser restore the very option being removed. */
let ansRadioPre=null;
function ansRadioTarget(el){
 if(!el||!el.closest)return null;
 if(el.matches&&el.matches('input[type="radio"]'))return el;
 const lab=el.closest("label");return lab&&lab.querySelector?lab.querySelector('input[type="radio"]'):null;
}
function ansArmRadio(el){const r=ansRadioTarget(el);ansRadioPre=r?{el:r,checked:r.checked}:null;}
document.addEventListener("pointerdown",e=>ansArmRadio(e.target),true);
document.addEventListener("mousedown",e=>ansArmRadio(e.target),true);
document.addEventListener("keydown",e=>{if(e.key===" "||e.key==="Spacebar"||e.key==="Enter")ansArmRadio(e.target)},true);
document.addEventListener("click",e=>{const t=ansRadioTarget(e.target);if(!t)return;
 const pre=ansRadioPre&&ansRadioPre.el===t?ansRadioPre.checked:false;ansRadioPre=null;
 if(!pre)return;                              /* a first click on this option: the browser's check stands */
 setTimeout(()=>{if(!t.checked)return;t.checked=false;
  if(OPENPAGE)return;                          /* a guest's choice clears on screen: there is no row to delete */
  const o=ansOf(t);if(o&&o.anchor)ansSet(o.anchor,"",ansPosOf(o));},0);
});
/* the leftover global timer and its listener are gone: the per-field debounce above replaced them */
function ansSaveAll(){document.querySelectorAll("input[data-answer], textarea[data-answer]").forEach(el=>{
 if(!ansDirty.has(el))return;                    /* untouched: it must never erase a row the page could not restore */
 ansSaveEl(el)});}
function flushNow(){ansSaveAll();nbSave();scheduleFlush()}
window.addEventListener("pagehide",flushNow);
document.addEventListener("visibilitychange",()=>{if(document.hidden)flushNow()});
/* A VIEW IS NOT A SAVE. A snapshot that arrives WITHOUT this control's row used to erase whatever the
   student had typed: the write may have been answered and then dropped by the backend, the row may have
   been deleted on another device, or the page may have been re-edited so the anchor moved. The value on
   the screen is still the student's answer, so it is written again instead of being wiped — once per
   anchor for the life of the page, so a genuinely deleted row cannot be resurrected in a loop and a
   second miss hands the snapshot the last word, exactly as before. */
const ansResent=new Set();
function ansResend(o,v,pos){
 if(!o||!o.anchor||ansResent.has(o.anchor))return;
 ansResent.add(o.anchor);
 ansSet(o.anchor,v,pos,o.alt);
}
function renderAnswers(){
 ANS_ITEM_MAP=null;
 const pending=new Set(ansRows().filter(r=>pendingFor(r.id)).map(r=>r.id));
 document.querySelectorAll("input[data-answer], textarea[data-answer]").forEach(el=>{
  const o=ansOf(el);if(!o||!o.anchor)return;
  const pos=ansPosOf(o);
  const row=ansRowFor(o.anchor,pos,o.alt);
  if(row&&pending.has(row.id))return;
  if(document.activeElement===el)return;
  if(!row){                                        /* no row: keep what is on the screen, and re-save it */
   if(el.value!=="")ansResend(o,el.value,pos);
   return;
  }
  const want=ansValueOf(row);
  if(el.value!==want)el.value=want;
 });
 document.querySelectorAll('input[type="radio"]').forEach(el=>{
  const o=ansOf(el);if(!o||!o.anchor)return;
  const pos=ansPosOf(o);
  const mine=ansOptText(el);
  const row=ansRowFor(o.anchor,pos,o.alt);
  if(row&&pending.has(row.id))return;
  if(!row){                                        /* the same rule for a choice: a checked one is re-sent */
   if(el.checked)ansResend(o,mine,pos);
   return;
  }
  const want=ansValueOf(row);
  const should=(want!=null&&mine===want);
  if(el.checked!==should)el.checked=should;
 });
 doneBlocks();
}
/* ---- a block reports its own progress (owner 2026-11-21) ------------------------------------
   EVERY QUESTION IN THE BLOCK HAS AN ANSWER ON IT — a gap with at least one character, a written
   field with text, one option picked in each radio group, at least one box ticked in each group of
   checkboxes — and the block carries data-state="done", which the sheet draws as its green frame
   (#80 STATE). A question that empties takes the state away again, so the block returns to its own
   look (red on a stripes block). A block is a question group this way: each `input.gap` and
   `textarea` is one on its own, a radio group is one (keyed by `name`), and a run of checkboxes is
   one (keyed by the `.qopts` / `.qitem` / `.opts` that holds them).
   Opted in per page by <html data-done>; an authored data-state on a block is kept and restored.
   fullPageHTML strips the state from the saved clone, so a file never keeps the report of the
   student who saved it. */
const doneAuthored=new WeakMap();
function doneUsed(el){
  if(el.type==="radio"){
    const grp=el.closest&&el.closest("[data-group]");
    if(grp)return [].some.call(grp.querySelectorAll('input[type="radio"]'),function(x){return x.checked;});
    const n=el.getAttribute("name");
    const g=n?el.ownerDocument.querySelectorAll('input[type="radio"][name="'+n.replace(/(["\\])/g,"\\$1")+'"]'):[el];
    return [].some.call(g,function(x){return x.checked;});
  }
  if(el.type==="checkbox"){
    const box=el.closest("[data-group],.qopts,.qitem,.opts")||el.parentElement;
    return [].some.call(box.querySelectorAll('input[type="checkbox"]'),function(x){return x.checked;});
  }
  return String(el.value||"").trim()!=="";
}
function doneBlocks(){
  renderProgress();
  if(!document.documentElement.hasAttribute("data-done"))return;
  document.querySelectorAll(".content-area .block").forEach(function(b){
    const ctrls=[].filter.call(b.querySelectorAll('input[data-answer],textarea[data-answer],input[type="radio"],input[type="checkbox"]'),
      function(el){return !(el.tagName==="TEXTAREA"&&el.id==="feed");});
    if(!ctrls.length)return;
    if(!doneAuthored.has(b))doneAuthored.set(b,b.getAttribute("data-state"));
    const ok=ctrls.every(doneUsed);
    const orig=doneAuthored.get(b);
    if(ok){if(b.getAttribute("data-state")!=="done")b.setAttribute("data-state","done");}
    else if(b.getAttribute("data-state")==="done"){if(orig)b.setAttribute("data-state",orig);else b.removeAttribute("data-state");}
  });
}
["input","change"].forEach(function(ev){document.addEventListener(ev,function(){doneBlocks();});});
/* a re-click de-selects a radio after the browser's own activation, so the report is taken once the
   whole click (and that timeout) has run */
document.addEventListener("click",function(){setTimeout(doneBlocks,0);});

/* ---- lesson progress: keyed answer units, not correctness ---------------------------------
   The ring counts one unit per typed gap/write, one per radio .qitem[data-a], and one per checkbox
   .qitem[data-a]. Quiz B is excluded. The ring shows the answered percentage; at 100%, or while the
   Complete tag is on, the meter replaces it. The meter stays grey/pulsing until a later teacher-correction
   flow supplies a score. */
function progressUnits(){
  const units=[];
  const skip=el=>el.closest&&el.closest('[data-quiz-b]');
  document.querySelectorAll('.content-area input[data-answer], .content-area textarea[data-answer]').forEach(el=>{
    if(skip(el))return;
    units.push({kind:'value',el:el});
  });
  document.querySelectorAll('.content-area [data-group]').forEach(q=>{
    if(skip(q))return;
    const radios=q.querySelectorAll('input[type="radio"]');
    if(radios.length){units.push({kind:'choice',els:radios});return;}
    const boxes=q.querySelectorAll('input[type="checkbox"]');
    if(boxes.length)units.push({kind:'choice',els:boxes});
  });
  return units;
}
function progressDone(u){
  if(u.kind==='value')return String(u.el.value||'').trim()!=='';
  return Array.prototype.some.call(u.els,x=>x.checked);
}
function renderProgress(){
  const host=document.getElementById('lessonprogress');
  if(!host)return;
  const units=progressUnits();
  const total=units.length;
  let done=0;
  for(const u of units)if(progressDone(u))done++;
  const pct=total?Math.round(done/total*100):0;
  const ring=host.querySelector('.ring');
  if(ring)ring.style.setProperty('--pct',pct);
  const show=!!completeNow||pct>=100;
  host.classList.toggle('show-meter',show);
  host.setAttribute('aria-label',show?(completeNow?'Lesson completed':'All activities answered'):'Lesson progress: '+pct+'%');
}

/* "Complete?" tag button (2026-10-22): a per-student+track+lesson tag with no other effect.
   Rendered for BOTH students and teachers; for a teacher it tags the currently selected student. */
function completeId(){return "complete_"+STUDENT+"_"+TRACK+"_"+L;}
function ensureCompleteBtn(){
 let row=document.getElementById("completerow");
 if(!row){
  row=document.createElement("div");
  row.id="completerow";row.className="complete-row";
  const fd=document.getElementById("feed");
  let anchor=fd;
  const prevEl=fd?fd.previousElementSibling:null;
  if(prevEl&&prevEl.tagName==="H2")anchor=prevEl;
  const pb=document.createElement("button");
  pb.type="button";pb.textContent="← Last";pb.disabled=L<=1;
  pb.onclick=()=>{if(L>1)goLesson(L-1)};
  const btn=document.createElement("button");
  btn.type="button";btn.id="completebtn";btn.className="complete-btn";
  const qb=document.createElement("button");
  qb.type="button";qb.id="quizbbtn";qb.className="quiz-b-btn";qb.textContent="Reveal Quiz B";qb.hidden=true;
  const nb=document.createElement("button");
  nb.type="button";nb.textContent="Next →";
  nb.onclick=()=>goLesson(L+1);
  row.appendChild(pb);row.appendChild(btn);row.appendChild(qb);row.appendChild(nb);
  if(anchor)anchor.parentNode.insertBefore(row,anchor);
  else{const ca=document.querySelector(".content-area");if(ca)ca.appendChild(row);}
 }
 const btn=document.getElementById("completebtn");
 btn.onclick=()=>{
  const pid=completeId();
  if(completeNow){send({action:"del",id:pid});layer=layer.filter(r=>r.type!=="complete");}
  else{send({action:"add",id:pid,type:"complete",anchor:"",data:"1",track:TRACK});layer.push({id:pid,type:"complete",anchor:"",data:"1"});}
  completeNow=!completeNow;renderCompleteBtn();
 };
 return btn;
}
/* QUIZ B IS A ONE-WAY, PER-STUDENT+LESSON REVEAL. The row lives in the same layer as everything else,
   so a teacher's click writes it for the currently selected student and the poll carries it back. There
   is no delete path: once revealed, the section stays revealed for that student. */
function quizBRevealId(){return "quiz_b_"+STUDENT+"_"+TRACK+"_"+L;}
function quizBRevealed(){
 const id=quizBRevealId();
 if(layer.some(r=>r.id===id&&r.type==="quiz_b"))return true;
 const p=pendingFor(id);
 return !!(p&&p.action!=="del");
}
function revealQuizB(){
 if(!document.querySelector("[data-quiz-b]")||quizBRevealed())return;
 const id=quizBRevealId();
 if(!layer.some(r=>r.id===id)){
  const row={id:id,type:"quiz_b",anchor:"",data:"1"};
  layer.push(row);
  send({action:"add",id:id,type:"quiz_b",anchor:"",data:"1",track:TRACK});
 }
 renderQuizB();
}
function renderQuizB(){
 const present=!!document.querySelector("[data-quiz-b]");
 const btn=document.getElementById("quizbbtn");
 if(!present){document.body.classList.remove("quiz-b-revealed");if(btn)btn.hidden=true;return;}
 const revealed=quizBRevealed();
 document.body.classList.toggle("quiz-b-revealed",revealed);
 if(btn){btn.hidden=revealed;btn.disabled=revealed;btn.onclick=revealQuizB;}
}
/* ---- reveal & lock: Complete shows each key and freezes the page, Clear takes both back ----
   The key lives in the page: data-answer on a typed control (pipes separate accepted forms), data-a on
   the .qitem for a radio group or a tick set (one place per pipe).
   An option the student ticked that the key does not name is marked wrong. Nothing here touches the backend, and the student's own answer stays an
   ordinary answer row - this only reads the page and marks it. */
function ansKeyText(el){
 const raw=el.getAttribute("data-answer")||"";
 return raw.split("|").map(s=>s.trim()).filter(Boolean).join(" / ");
}
function applyCompleted(on){
 document.body.classList.toggle("is-completed",!!on);
 const inQuizB=el=>!!(el&&el.closest&&el.closest("[data-quiz-b]"));
 document.querySelectorAll("input[data-answer], textarea[data-answer]").forEach(el=>{
  if(inQuizB(el))return;                              /* Quiz B is independent of Complete */
  const host=el.parentElement;if(!host)return;
  /* THE PILL IS THE CONTROL'S, NOT THE CELL'S. A cell can hold two fields — a gap and a written field, or
     two dictation boxes — and a host-wide lookup handed the second field the first one's pill and
     overwrote it: one answer shown, the other lost. Each control keeps its own pill on itself, and where a
     host holds more than one control every pill sits right after the control it belongs to; a host with a
     single control keeps the pill at the end of the cell, exactly as before. */
  let sp=el.__ans&&host.contains(el.__ans)?el.__ans:null;
  if(!on){if(sp){sp.remove();el.__ans=null}host.classList.remove("has-ans");return;}
  if(!sp){
   sp=document.createElement("span");sp.className="ans";
   if(host.querySelectorAll("[data-answer]").length>1)el.insertAdjacentElement("afterend",sp);
   else host.appendChild(sp);
   el.__ans=sp;
  }
  host.classList.add("has-ans");
  const v=ansKeyText(el);if(sp.textContent!==v)sp.textContent=v;
 });
 document.querySelectorAll("[data-group]").forEach(q=>{
  if(inQuizB(q))return;                              /* Quiz B keeps its own key/answer state */
  q.querySelectorAll('input[type="radio"],input[type="checkbox"]').forEach(inp=>{
   const lab=inp.closest&&inp.closest("label");if(!lab)return;
   const isKey=inp.hasAttribute("data-correct");
   lab.classList.toggle("correct",!!on&&isKey);
   /* THE KEY IS GREEN, THE STUDENT'S MISTAKE IS RED: an option the student ticked that is not the key
      is marked wrong, so an extra tick in a multi-place answer is visible rather than silent. */
   lab.classList.toggle("wrong",!!on&&!!inp.checked&&!isKey);
  });
 });
 document.querySelectorAll("input[data-answer], textarea[data-answer]").forEach(el=>{
  if(inQuizB(el))return;                             /* Complete never locks Quiz B */
  if(on)el.setAttribute("readonly","readonly");else el.removeAttribute("readonly");
 });
 document.querySelectorAll('input[type="radio"], [data-group] input[type="checkbox"]').forEach(el=>{
  if(inQuizB(el))return;                             /* nor disables its choices */
  el.disabled=!!on;
 });
}
function renderCompleteBtn(){
 const pid=completeId();
 const row=layer.find(r=>r.type==="complete");
 if(!pendingFor(pid))completeNow=!!row;
 const btn=ensureCompleteBtn();
 btn.textContent=completeNow?"Completed":"Complete?";
 btn.classList.toggle("is-done",completeNow);
 applyCompleted(completeNow);
 renderQuizB();
  renderProgress();
}
(async()=>{try{
 const bar=document.getElementById("controlbar");
 let extra="";
 if(gate.teacher){extra=' <select id="sel"><option value="'+gate.email+'">'+(gate.teacherName||gate.email)+'</option></select>';}
 const folder=String(TRACK),cap=folder.charAt(0).toUpperCase()+folder.slice(1);
 /* The bar (owner instruction 2026-11-09): Index is a BUTTON and comes FIRST; the current book gets its own
    lesson selector beside it, rendering the same .bookitem list the Index page does, with the number as plain
    text and the name as the only link; the identity and the book's name are gone from the bar. Glyphs are
    written as HTML entities so this file stays pure ASCII. */
 bar.innerHTML='<button type="button" id="idxbtn" title="Back to the index">&#8962; Index</button>'
  +'<div class="bookdrop barsel"><button type="button" class="bookbtn" id="barselbtn">'+cap+' &#9662;</button>'
  +'<div class="bookmenu" id="barselmenu" hidden></div></div>'
  +extra
  +' <button type="button" id="prevlesson"'+(L>1?'':' disabled')+' title="Lesson '+(L-1)+'">&#8592; Last</button>'
  +' <span id="lessonprogress" class="lesson-progress" role="img" aria-label="Lesson progress: 0%"><span class="ring"><b></b></span><span class="meter is-pending"><i></i></span></span>'
  +' <button type="button" id="nextlesson" title="Lesson '+(L+1)+'">Next &#8594;</button>';
 const ib=document.getElementById("idxbtn");if(ib)ib.onclick=()=>location.href=SITE+"index.html";
 /* the book's lessons, built on FIRST OPEN so a lesson page pays nothing for a list it may never open; the
    label and the swatch come from tracks.json and the items from lessons.json — the same two sources the
    Index page reads, so the two lists cannot drift apart. */
 const sb=document.getElementById("barselbtn"),sm=document.getElementById("barselmenu");
 const escT=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 let selLoaded=false;
 if(sb&&sm){
  fetch(SITE+"tracks.json").then(r=>r.ok?r.json():null).then(list=>{
   const m=(Array.isArray(list)?list:[]).find(x=>x&&x.name===folder);if(!m)return;
   if(m.label)sb.textContent=m.label+(m.icon?" "+m.icon:"")+" \u25BE";
   if(/^#[0-9a-f]{3,8}$/i.test(String(m.color||"")))sb.style.setProperty("--sw",m.color);
  }).catch(()=>{});
  sb.onclick=async e=>{
   e.stopPropagation();
   const wasOpen=!sm.hidden;sm.hidden=true;if(wasOpen)return;
   if(!selLoaded){
    let ls=[];
    try{const r=await fetch(SITE+"lessons.json");if(r.ok){const j=await r.json();ls=(j&&j[folder])||[];}}catch(err){}
    if(!ls.length){
     sm.innerHTML='<div class="bookitem"><span class="lnum">&mdash;</span><span class="ltitle dim">no lessons</span></div>';
    }else{
     selLoaded=true;
     sm.innerHTML=ls.map(le=>{
      const n=le.n,i=le.i,num=(i<10?"0":"")+i,t=le.title?escT(le.title):"&mdash;";

      /* the entry carries its FILENAME; an entry without one is a stale list and is not linked */
      const h=le.file?SITE+folder+"/"+encPath(le.file):"";
      return '<div class="bookitem'+(n===L?' cur':'')+'"><span class="lnum">'+num+'</span>'
       +(h?'<a class="ltitle" href="'+h+'" title="'+num+'. '+t+'"'+(n===L?' aria-current="page"':'')+'>'+t+'</a>'
           :'<span class="ltitle dim" title="'+t+'">'+t+'</span>')+'</div>';
     }).join("");
    }
   }
   sm.hidden=false;
  };
  document.addEventListener("click",e=>{if(!e.target.closest(".barsel"))sm.hidden=true;});
 }
 const pv=document.getElementById("prevlesson");if(pv&&L>1)pv.onclick=()=>goLesson(L-1);
 const nx=document.getElementById("nextlesson");if(nx)nx.onclick=()=>goLesson(L+1);
 const cp=document.createElement("button");cp.type="button";cp.id="clearpage";cp.textContent="\u{1F9F9} Clear page";
 if(cp)cp.onclick=async()=>{
  /* the site's own dialog, never the browser's (owner instruction 2026-11-09) */
  if(!(await eodConfirm({title:"Clear this page?",danger:true,body:"Delete ALL highlights, notes and recordings on this page? This cannot be undone.",confirm:"Clear page",cancel:"Keep it"})))return;
  send({action:"wipe"});                      /* network-last, like every other write */
  layer=[];hlList=[];ntList=[];sig="";wipeGuard=Date.now()+12000;
  document.querySelectorAll("mark.nb").forEach(m=>m.remove());
  hlReflow();ntReflow();
  /* Clear empties the page as well as the records: the typed answers, the reveal and the lock are this
     page's own state, and the wipe row has just deleted every answer row they were rendered from. */
  document.querySelectorAll("input[data-answer], textarea[data-answer]").forEach(el=>{el.value=""});
  document.querySelectorAll('input[type="radio"]').forEach(el=>{el.checked=false});
  completeNow=false;renderCompleteBtn();
 };
 const ppb=document.createElement("button");ppb.type="button";ppb.id="printpage";ppb.textContent="🖨 Print";
 ppb.onclick=()=>{if(typeof printLesson==="function")printLesson();else toast("Print unavailable.")};
 bar.appendChild(ppb);
 /* Clear page sits to the RIGHT of Print (owner instruction 2026-11-09). It is created here rather than
    written into the innerHTML above because the bar's order is Index · book selector · [extra] · Last ·
    progress · Next · Print · Clear page — a node appended after Print is what puts it in that place. */
 bar.appendChild(cp);
 if(gate.teacher){
  const eb=document.createElement("button");eb.type="button";eb.id="editpage";eb.textContent="✏️ Edit";eb.onclick=()=>toggleEditMode();bar.appendChild(eb);
  const rb=document.createElement("button");rb.type="button";rb.id="revertpage";rb.textContent="↩️ Revert";rb.onclick=async()=>{if(!(await eodConfirm({title:"Discard your edits?",danger:true,body:"Discard your saved edits and restore the original content?",confirm:"Revert",cancel:"Keep edits"})))return;send({action:"del",id:contentId()});toast("Reverting…");setTimeout(()=>location.reload(),900)};bar.appendChild(rb);
  /* the two buttons that finish an edit: they exist only for the teacher and show only inside edit
     mode, so the bar a reader sees never changes. Save downloads the page; the watcher places it. */
  const sb=document.createElement("button");sb.type="button";sb.id="saverepo";sb.textContent="💾 Save to repo";sb.hidden=true;sb.onclick=()=>saveToRepo();bar.appendChild(sb);
  const ib=document.createElement("button");ib.type="button";ib.id="clearink";ib.textContent="🧹 Clear ink";ib.hidden=true;ib.onclick=()=>clearInk();bar.appendChild(ib);
 }
 const selEl=document.getElementById("sel");
 if(gate.teacher&&selEl){selEl.onchange=()=>{
  STUDENT=selEl.value;sig="";
  const opt=selEl.selectedOptions&&selEl.selectedOptions[0];
  if(STUDENT===gate.email){delete gate.student;gate.name=gate.teacherName||"";}
  else{gate.student=STUDENT;gate.name=opt?(opt.textContent||""):"";}
  gate.sig=h(gate.email+gate.track+SECRET);
  try{sessionStorage.gate=JSON.stringify(gate);}catch(e){}
  if(gate.name)document.querySelectorAll(".stuname").forEach(el=>el.textContent=gate.name);
  loadLayer();
};}
 if(gate.teacher&&!OPENPAGE){
  (async()=>{
   let st=[];
   try{
    const j=await(await fetch(BACKPACK+"?action=students&track="+encodeURIComponent(TRACK)+"&t="+Date.now())).json();
    st=(j&&j.students)||[];
   }catch(e){st=[];}
   const el=document.getElementById("sel");
   if(el){el.innerHTML='<option value="'+gate.email+'">'+(gate.teacherName||gate.email)+'</option>'+st.map(s=>'<option value="'+s.email+'">'+(s.name||s.email)+"</option>").join("");el.value=STUDENT;}
  })();
 }
 loadLayer();renderCompleteBtn();
 /* ---- cross-session poll (owner spec 2026-10-12) — the ONLY re-check there is: add/set/del on
    either side (teacher or student) reach the other as fast as the adaptive poll allows. Each send()
    marks its own id+action "pending" for 12s (engine1.js notePending/pendingFor); renderLayer()
    below skips reverting/resurrecting anything that's still inside its own 12s pending window, so
    a snapshot that races ahead of the backend write can never revert-then-reapply a local action. This
    generic (by id+action, not by feature) pairing is the whole mechanism — any future action type
    that goes through send() is covered automatically, no per-action special-casing needed. */
  /* adaptive poll (owner 2026-10-14): 1s while visible and recently active (a user input or a poll change); 5s after 1 minute of neither; paused while hidden */
  let lastUserActivity=Date.now(),pollTimer=null;
  const pollDelay=()=>(Date.now()-Math.max(lastUserActivity,lastPollChange)>60000)?5000:1000;
 const schedulePoll=()=>{
  if(OPENPAGE)return;
  clearTimeout(pollTimer);pollTimer=null;
  if(document.hidden)return;
  pollTimer=setTimeout(async()=>{pollTimer=null;await loadLayer();schedulePoll();},pollDelay());
 };
  ["pointerdown","pointermove","keydown"].forEach(ev=>document.addEventListener(ev,()=>{lastUserActivity=Date.now()},{passive:true}));
  document.addEventListener("visibilitychange",()=>{if(document.hidden){clearTimeout(pollTimer);pollTimer=null;}else{lastUserActivity=Date.now();schedulePoll();}});
 schedulePoll();
}catch(e){let b=document.getElementById("errb");if(b)b.innerHTML+=" · control bar: "+e.message}})();

async function loadLayer(){
 if(OPENPAGE)return;
 let rows=null;
 try{
  const r=await fetch(BACKPACK+"?action=layer&email="+encodeURIComponent(STUDENT)+"&lesson="+L+"&ver="+LAYER_VER+"&t="+Date.now());
  if(r&&r.ok){const j=await r.json();if(j&&Array.isArray(j.rows))rows=j.rows;}
 }catch(e){rows=null;}
 /* A FAILED READ IS NOT AN EMPTY SERVER (owner report 2026-11-20: "the answers disappear from the page
    after about ten seconds"). The poll runs every second while the student works, so ONE dropped
    request — an Apps Script hiccup, a tunnel, a moment offline, a gateway page that is not JSON — used
    to arrive here as `rows=[]`, and `layer` was then rebuilt "from the server" as nothing: every field
    on the page blanked, and the render that follows is not undoable. Nothing is committed unless the
    snapshot was actually READ: on a failure `layer` keeps exactly what it had, no signature is touched,
    nothing re-renders, and the next poll (1s away) asks again. The server is still the source of truth
    — a successful read that is genuinely empty empties the page, as it must. */
 if(rows===null)return;
 layer=rows;
  const s=layer.map(x=>x.id).join(",");
  /* a change (add/del/edit/recolour) keeps the adaptive poll fast while the student watches */
  const full=layer.map(r=>r.id+"|"+r.type+"|"+r.anchor+"|"+r.data+"|"+r.ts).join("\n");
  if(full!==lastFull){lastFull=full;lastPollChange=Date.now();}
  if(s===sig)return;sig=s;
 if(Date.now()<wipeGuard)return;   /* a Clear-page wipe is still in flight — never resurrect its rows */
 renderLayer();
}

function renderLayer(){
 /* Clear the note/recording flags of every mark.nb — except the ones with a local action still in
    flight (nbAnyPending, engine1.js). A mark created or deleted a moment ago must keep EXACTLY the
    state the click gave it: stripping the class here and re-adding it on the next poll is precisely
    the "appearing and disappearing" the owner reported. Same id+action grace window as everything
    else — the rule is general, not special-cased. */
 document.querySelectorAll("mark.nb").forEach(m=>{if(!nbAnyPending(m.dataset.a))m.classList.remove("has-rec")});
 /* highlight layer (#hlLayer): the records are the only truth here, so a highlight whose server
    row is gone disappears and the ones still stored are rebuilt from their row (anchor + offsets,
    or the anchor text alone for old rows). The text DOM is never touched: highlights are painted
    over the text, notes/recordings are elements inside it.
    GENERIC PENDING GATE (owner spec 2026-10-12): if THIS id still has a local action in flight
    (pendingFor, engine1.js) — add, set (recolour) OR del — this poll's row is stale by
    definition: the UI already applied that action directly (hlApply/hlSetColor/hlDrop), so the
    row is skipped entirely rather than re-applied, which is what caused the old revert-then-
    reapply flicker. Works for ANY action type that goes through send()+notePending, not just
    highlights — a future feature needs no special-casing here, just call notePending(o) in its
    send() path (already automatic, since send() itself calls it). */
 layer.forEach(it=>{
  if(it.type==="hl"&&it.anchor){
   if(!pendingFor(it.id))hlRestore(it);
  }
  if(it.type==="rec"&&it.anchor){
   if(!pendingFor(it.id)){
    const pos=nbDataPos(it.data);
    if(nbMarksAt(it.anchor,pos).filter(m=>m.classList.contains("has-rec")).length)nbFlagAt(it.anchor,pos,"has-rec");
    else ensureMark(it.anchor,"rec",pos);
   }
  }
  if(it.type==="note"&&it.anchor){
   if(!pendingFor(it.id))ntRestore(it);
  }
  if(it.type==="key"&&it.anchor){
   if(!pendingFor(it.id))ntRestore(it);
  }
 });
 /* a highlight whose server row no longer exists leaves the layer (the server is the truth);
    one with a local action still pending (add/set/del) stays exactly as the UI left it until
    the pending window elapses or a later poll confirms the server agrees */
 const hlIds=new Set(layer.filter(it=>it.type==="hl"&&it.anchor).map(it=>it.id));
 hlList=hlList.filter(rec=>hlIds.has(rec.id)||pendingFor(rec.id));
 hlReflow();
 const ntIds=new Set(layer.filter(it=>(it.type==="note"||it.type==="key")&&it.anchor).map(it=>it.id));
 ntList=ntList.filter(rec=>ntIds.has(rec.id)||pendingFor(rec.id));
 ntReflow();
 const fdx=document.getElementById("feed");
 if(fdx&&document.activeElement!==fdx&&!pendingFor(nbId())){
   const nbk=layer.find(r=>r.type==="notebook");
   fdx.value=nbk?(nbk.data||""):"";
 }
  renderAnswers();
  renderCompleteBtn();
}

/* fallback: nenhum engine define window.showAnchor;
   sem isto, clique simples em uma frase marcada lançaria ReferenceError no handler de click.
   Reapresenta o popup de sete botões (▶ Hear / ▶ Play / ⏺ Record / 🔊 Delete / 📝 Note·Save /
   📖 Pronunciation 🔑 / 📝 Delete; os que não se aplicam ficam desabilitados) para a âncora clicada. Usa os
   mesmos helpers do popup de seleção (engine1.js), então os dois pontos de entrada — selecionar ou
   clicar na marca — se comportam igual. Passa a ÁREA da marca (um Range real), não r=null, para que
   openNbPopup resolva por SOBREPOSIÇÃO (nbPopState): clicar numa gravação que cruza uma nota apresenta
   OS DOIS, e ⏺ Record fica travado quando a marca já tem gravação. */
if(typeof window.showAnchor!=="function"){window.showAnchor=function(a,x,y){const area=nbAreaOf(a);openNbPopup(a,area?nbAreaRange(area):null,x,y);};}

window.__B=true;
