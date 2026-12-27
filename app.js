"use strict";
const { items: ITEMS, chapters: CHAPTERS } = window.EXAM;
const BY_ID = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
const GROUPS = { 1: "Chapter 1", 2: "Chapter 2", 3: "Chapter 3", 4: "Chapter 4", exam: "Predicted final" };
const FULL = 10;
const LEVELS = [[9, "Excellent", "good"], [7, "Good", "good"], [5, "Okay", "half"], [1, "Study it again", "miss"], [0, "Not known yet", "miss"]];
const levelOf = (score) => LEVELS.find(([min]) => score >= min);
const MAX_IMAGE = 20 * 1024 * 1024;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const app = $("#app");

/* ---------- saved state: text in localStorage, pictures and recordings in IndexedDB ---------- */
let exam = null;
try { exam = JSON.parse(localStorage.getItem("os-exam")); } catch { /* damaged save: start fresh */ }
if (exam) exam.order = exam.order?.filter((id) => BY_ID[id]);
if (!exam?.order?.length) exam = null;
else exam.pos = Math.min(exam.pos, exam.order.length - 1);
const save = () => localStorage.setItem("os-exam", JSON.stringify(exam));
const answerOf = (id) => (exam.answers[id] ??= { text: "", blanks: [], shown: false, done: false, score: null, by: "", media: 0 });

const db = new Promise((ok, fail) => {
  const r = indexedDB.open("os-exam-media", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("media", { keyPath: "key", autoIncrement: true }).createIndex("q", "q");
  r.onsuccess = () => ok(r.result);
  r.onerror = () => fail(r.error);
});
async function store(mode, run) {
  const tx = (await db).transaction("media", mode);
  const req = run(tx.objectStore("media"));
  return new Promise((ok, fail) => { tx.oncomplete = () => ok(req.result); tx.onerror = tx.onabort = () => fail(tx.error); });
}
const mediaOf = (id) => store("readonly", (s) => s.index("q").getAll(`${exam.id}:${id}`));
async function addMedia(id, type, blob) {
  await store("readwrite", (s) => s.add({ q: `${exam.id}:${id}`, type, blob }));
  answerOf(id).media++; save();
}

/* ---------- helpers ---------- */
const rand = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
function shuffle(a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/** Pick n random questions spread evenly over the chosen groups, then mix them all. */
function pick(groups, n) {
  const spread = groups.flatMap((g) => { const own = shuffle(ITEMS.filter((i) => String(i.chapter) === g)); return own.map((i, k) => [(k + rand(1000) / 1000) / own.length, i.id]); });
  return shuffle(spread.sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]));
}
const norm = (s) => ` ${s.toLowerCase().replace(/<[^>]+>|&nbsp;/g, " ").replace(/[^a-z0-9]+/g, " ").replace(/\bio\b/g, "i o").trim()} `;
const time = (t) => new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const long = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}`);
const isDone = (id) => { const a = exam.answers[id]; return !!a && (a.shown || a.done || hasAnswer(a)); };
const hasAnswer = (a) => !!(a.text.trim() || a.media > 0 || a.blanks.some(Boolean));
let toastTimer;
function toast(msg) { $("#toast").textContent = msg; clearTimeout(toastTimer); toastTimer = setTimeout(() => ($("#toast").textContent = ""), 7000); }
function ask(text, yes) {
  const d = $("#ask"); $("p", d).textContent = text; $("[value=yes]", d).textContent = yes; d.returnValue = ""; d.showModal();
  return new Promise((ok) => (d.onclose = () => ok(d.returnValue === "yes")));
}
$$("#ask button").forEach((b) => (b.onclick = () => $("#ask").close(b.value)));
$("#copy button").onclick = () => $("#copy").close();
$("#zoom button").onclick = () => $("#zoom").close();

const themeBtn = $("#theme");
const showTheme = () => (themeBtn.textContent = document.documentElement.dataset.theme === "dark" ? "Light theme" : "Dark theme");
themeBtn.onclick = () => { const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = t; localStorage.setItem("os-theme", t); showTheme(); };
showTheme();

let urls = [];
/** Swap the page content; frees the old picture and sound links. */
function page(html) { urls.forEach(URL.revokeObjectURL); urls = []; app.innerHTML = html; scrollTo(0, 0); app.focus({ preventScroll: true }); }
const link = (blob) => { const u = URL.createObjectURL(blob); urls.push(u); return u; };

/* ---------- start ---------- */
function start() {
  const running = exam && !exam.finished;
  const last = JSON.parse(localStorage.getItem("os-last") || "null");
  $("#deadline").hidden = true;
  const radios = (name, list, on) => list.map(([v, t]) => `<label class="pick"><input type="radio" name="${name}" value="${v}" ${v === on ? "checked" : ""}><span>${t}</span></label>`).join("");
  page(`<div class="start"><div>
    <h1>Test yourself before the final</h1>
    <p class="lead">The theory questions from your PDF, in a new random order each time. Answer in your own words by typing, speaking, or adding a photo of your drawing. Each answer gets a score out of 10.</p>
    <div class="gantt" aria-hidden="true">${Object.keys(GROUPS).map((g, i) => `<span class="k${i + 1}" style="flex:${Math.max(8, ITEMS.filter((x) => String(x.chapter) === g).length)}">${g === "exam" ? "Final" : "Ch " + g}</span>`).join("")}</div>
    <p class="soft small">${last ? `Last exam: ${last.pct}% on ${last.n} questions.` : `${ITEMS.length} questions in total.`}</p>
  </div><div>
    ${running ? `<div class="resume row"><p><b>You have an exam running.</b><br>It ends at ${time(exam.end)}.</p><button class="btn primary push" id="resume" type="button">Continue</button></div>` : ""}
    <form class="setup" id="setup">
      <fieldset><legend>What to include</legend>${Object.entries(GROUPS).map(([v, t]) => `<label class="pick"><input type="checkbox" name="g" value="${v}" checked><span>${t}</span></label>`).join("")}</fieldset>
      <fieldset><legend>Questions</legend><div id="counts"></div></fieldset>
      <fieldset><legend>Time</legend>${radios("t", [[30, "30 min"], [60, "1 h"], [90, "1 h 30 min"], [120, "2 h"], [180, "3 h"]], 180)}</fieldset>
      <p id="plan" class="soft"></p>
      <button class="btn primary big">Start exam</button>
    </form></div></div>`);
  const form = $("#setup"), groups = () => $$("[name=g]:checked", form).map((x) => x.value);
  const total = () => ITEMS.filter((i) => groups().includes(String(i.chapter))).length;
  const val = (n) => Number($(`[name=${n}]:checked`, form)?.value || 0);
  const counts = () => { const t = total(); $("#counts").innerHTML = radios("n", [[t, `All ${t}`], ...[30, 20, 10].filter((n) => n < t).map((n) => [n, n])], t); };
  const plan = () => { const n = val("n"); $("#plan").textContent = n ? `About ${Math.max(1, Math.round(val("t") / n * 10) / 10)} min for each question. If you start now, it ends at ${time(Date.now() + val("t") * 6e4)}.` : "Choose at least one part."; $("button.big", form).disabled = !n; };
  form.onchange = (e) => {
    if (e.target.name === "g") counts();
    if (e.target.name === "n") { const need = val("n") * 3, t = [30, 60, 90, 120, 180].find((x) => x >= need) || 180; $(`[name=t][value="${t}"]`, form).checked = true; }
    plan();
  };
  counts(); plan();
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (running && !(await ask("Start a new exam? The answers in the running exam will be deleted.", "Start new exam"))) return;
    begin(pick(groups(), val("n")), val("t"));
  };
  if (running) $("#resume").onclick = resume;
}
function begin(order, minutes) {
  store("readwrite", (s) => s.clear()).catch(() => toast("Pictures and recordings can't be saved in this browser."));
  const now = Date.now();
  exam = { id: String(now), order, pos: 0, start: now, end: now + minutes * 6e4, warned: 0, answers: {}, finished: false };
  save(); resume();
}
/** The same questions again, also the ones answered right, in a new order and with the full time. */
async function repeat() {
  const n = exam.order.length;
  if (!(await ask(`Repeat the exam with ${n === 1 ? "the same question" : `all ${n} questions`}? Your answers and scores from this one will be deleted.`, "Repeat exam"))) return;
  await stopVoice();
  begin(shuffle(exam.order), Math.round((exam.end - exam.start) / 6e4));
}
function resume() { drawDeadline(); question(); }

/* ---------- deadline line ---------- */
function drawDeadline() {
  $("#deadline").hidden = false;
  $("#deadline").innerHTML = `<div class="clock" role="timer"><span></span><small>left</small></div><div><div class="track"><div class="left"></div><div class="now"></div><div class="end"></div></div><div class="ends"><span>Started ${time(exam.start)}</span><b id="left"></b><span>Ends at <b>${time(exam.end)}</b></span></div></div><div class="total"><b></b><small>your score</small></div>`;
  tick();
}
function countLeft() { const n = exam.order.filter((id) => !isDone(id)).length; $("#left").textContent = n ? `${n} question${n === 1 ? "" : "s"} left` : "All questions answered"; }
function tick() {
  if (!exam || exam.finished || $("#deadline").hidden) return;
  const ms = Math.max(0, exam.end - Date.now()), s = Math.ceil(ms / 1000), used = Math.min(1, 1 - ms / (exam.end - exam.start));
  $("#deadline").dataset.stage = used > 0.85 ? "danger" : used > 0.6 ? "warn" : "ok";
  $(".clock span").textContent = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((x) => String(x).padStart(2, "0")).join(":");
  $(".track .left").style.width = `${100 - used * 100}%`; $(".track .now").style.left = `${used * 100}%`;
  countLeft(); showTotal();
  const level = s <= 60 ? 2 : s <= 600 ? 1 : 0;
  if (level > exam.warned) { exam.warned = level; save(); if (s) toast(level === 2 ? "Less than 1 minute left." : "10 minutes left."); }
  if (!ms) finish("Time is up. Your exam has ended.");
}
setInterval(tick, 500);

/* ---------- voice ---------- */
let voice = null;
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
async function startVoice(id) {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast("This browser can't record sound. Open the site in Chrome.");
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch (e) { return toast(e.name === "NotFoundError" ? "No microphone was found." : "The microphone is blocked. Allow it from the icon beside the address, then try again."); }
  if (voice || exam.finished || exam.order[exam.pos] !== id || answerOf(id).shown) return stream.getTracks().forEach((t) => t.stop());
  const v = (voice = { id, words: [], on: true, note: "" }), chunks = [];
  v.rec = new MediaRecorder(stream);
  v.rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  v.saved = new Promise((ok) => (v.rec.onstop = async () => {
    stream.getTracks().forEach((t) => t.stop());
    try { if (chunks.length) await addMedia(id, "audio", new Blob(chunks, { type: v.rec.mimeType })); } catch { toast("The recording could not be saved."); }
    ok();
  }));
  v.rec.start(1000);
  v.heard = Promise.resolve();
  if (Speech) {
    const r = (v.speech = new Speech());
    r.lang = "en-US"; r.continuous = true; r.interimResults = true;
    v.heard = new Promise((ok) => {
      r.onresult = (e) => { let now = ""; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript.trim(); if (e.results[i].isFinal) v.words.push(t); else now += t + " "; } live([...v.words, now].join(" ")); };
      r.onerror = (e) => { if (e.error !== "no-speech" && e.error !== "aborted") { v.dead = true; v.note = "Your voice is being recorded, but it can't be turned into text right now."; live(v.words.join(" ") || v.note); } };
      r.onend = () => { if (v.on && !v.dead) { try { r.start(); return; } catch { v.dead = true; } } if (!v.on) ok(); else v.onDead = ok; };
      try { r.start(); } catch { v.dead = true; ok(); }
    });
  } else v.note = "Your voice is being recorded. This browser can't turn it into text.";
  voiceUi();
}
function live(t) { const el = $(".live"); if (el) el.textContent = t; }
/** Stop recording and wait until the sound and the last words are saved. */
async function stopVoice() {
  const v = voice; if (!v) return;
  if (v.stopping) return v.stopping;
  return (v.stopping = (async () => {
    v.on = false; v.onDead?.();
    try { v.speech?.stop(); } catch { /* it had already stopped */ }
    if (v.rec.state !== "inactive") v.rec.stop();
    await Promise.all([v.saved, Promise.race([v.heard, new Promise((ok) => setTimeout(ok, 2000))])]);
    const said = v.words.join(" ").trim();
    if (said) { const a = answerOf(v.id); a.text = [a.text.trim(), said].filter(Boolean).join("\n"); save(); }
    voice = null;
  })());
}
function voiceUi() {
  const b = $("#mic"); if (!b) return;
  b.textContent = voice ? "Stop recording" : "Record my answer"; b.classList.toggle("rec", !!voice);
  live(voice ? voice.note || "Listening. Speak in English." : "");
}

/* ---------- question ---------- */
/** The next question, or the first one without an answer after the last. */
function next() {
  if (exam.pos < exam.order.length - 1) return go(exam.pos + 1);
  const open = exam.order.findIndex((id) => !isDone(id));
  if (open < 0 || open === exam.pos) return askFinish();
  toast("That was the last one. Back to a question you skipped."); return go(open);
}
async function askFinish() {
  const left = exam.order.filter((q) => !isDone(q)).length;
  if (await ask(left ? `${left} question${left === 1 ? " has" : "s have"} no answer yet. Finish the exam now?` : "Finish the exam and see your score?", "Finish exam")) finish();
}
async function showMedia(id, el, edit) {
  let list = [];
  try { list = await mediaOf(id); } catch { toast("Saved pictures and recordings could not be opened."); }
  if (!el.isConnected) return;
  for (const kind of ["image", "audio"]) {
    const spot = $(`[data-media=${kind}]`, el); spot.innerHTML = "";
    for (const m of list.filter((x) => x.type === kind)) {
      const d = document.createElement("div"); d.className = "thumb";
      if (kind === "image") {
        d.innerHTML = `<button class="view" type="button"><img alt="Your picture"></button>`;
        $("img", d).src = link(m.blob);
        $(".view", d).onclick = () => { $("#zoom img").src = $("img", d).src; $("#zoom").showModal(); };
      } else { d.innerHTML = `<audio controls></audio>`; $("audio", d).src = link(m.blob); d.style.width = "100%"; }
      if (edit) { const x = document.createElement("button"); x.type = "button"; x.className = "rm"; x.textContent = "Remove"; x.onclick = async () => { await store("readwrite", (s) => s.delete(m.key)); answerOf(id).media--; save(); d.remove(); refresh(); }; d.append(x); }
      spot.append(d);
    }
  }
}
async function addImages(id, files) {
  for (const f of files) {
    if (!f.type.startsWith("image/")) { toast("Please choose a picture file."); continue; }
    if (f.size > MAX_IMAGE) { toast("That picture is too big. The limit is 20 MB."); continue; }
    try { await createImageBitmap(f).then((b) => b.close()); } catch { toast("This picture can't be opened. Use JPG or PNG."); continue; }
    try { await addMedia(id, "image", f); } catch { toast("The picture could not be saved."); }
  }
  if (exam.order[exam.pos] === id && $("#work")) { showMedia(id, $("#work"), true); refresh(); }
}
function refresh() { countLeft(); showTotal(); }
async function go(i) { await stopVoice(); if (exam.finished) return; exam.pos = i; save(); question(); }

function question() {
  const id = exam.order[exam.pos], x = BY_ID[id], a = answerOf(id), edit = !a.shown;
  const picture = x.draw ? "This question asks for a drawing. Draw it on paper and add a photo." : "Add a photo of your paper if you wrote or drew the answer.";
  page(`<section class="card exam">
    <div class="q">${x.q}</div>
    <div id="work">
      ${x.blanks ? `<div class="ans-body" id="blanks">${x.blanks}</div>` : ""}
      <label class="lab-t" for="text">${x.blanks ? "Notes (optional)" : "Your answer"}</label>
      <textarea id="text" ${edit ? "" : "readonly"} placeholder="${edit ? "Write what you understand, in your own words. You can also record your voice below." : "No written answer"}"></textarea>
      <div class="media">
        <div class="box ${x.draw && edit ? "want" : ""}" id="drop"><h3>Picture</h3>${edit ? `<p>${picture} You can also drop it here or paste it.</p><input type="file" id="file" accept="image/*" multiple hidden><button class="btn" id="choose" type="button">Add picture</button>` : ""}<div class="thumbs" data-media="image"></div></div>
        <div class="box"><h3>Voice</h3>${edit ? `<p>Explain the answer out loud. Your words are added to your answer as text. Chrome uses Google's speech service for this.</p><button class="btn" id="mic" type="button">Record my answer</button><p class="live" aria-live="off"></p>` : ""}<div class="thumbs" data-media="audio"></div></div>
      </div>
    </div>
    <div id="result"></div>
    <div class="row nav"><button class="btn" id="prev" type="button" ${exam.pos ? "" : "disabled"}>Previous</button><button class="btn ${edit ? "" : "primary"}" id="next" type="button">Next</button><button class="btn" id="finish" type="button">Finish exam</button><button class="btn" id="repeat" type="button">Repeat exam</button>${edit ? `<button class="btn push" id="done" type="button" aria-pressed="${a.done}">${a.done ? "Marked as answered" : "Mark as answered"}</button><button class="btn primary" id="show" type="button">Show answer</button>` : ""}</div>
  </section>`);
  const text = $("#text"); text.value = a.text;
  text.oninput = () => { a.text = text.value; save(); refresh(); };
  $$("#work .blank").forEach((el, i) => { el.value = a.blanks[i] || ""; el.readOnly = !edit; el.setAttribute("aria-label", `Blank ${i + 1}`); el.oninput = () => { a.blanks[i] = el.value; save(); refresh(); }; });
  if (edit) {
    const drop = $("#drop"), file = $("#file");
    $("#choose").onclick = () => file.click();
    file.onchange = () => addImages(id, [...file.files]);
    drop.ondragover = (e) => { e.preventDefault(); drop.classList.add("over"); };
    drop.ondragleave = () => drop.classList.remove("over");
    drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove("over"); addImages(id, [...e.dataTransfer.files]); };
    $("#mic").onclick = async () => {
      const b = $("#mic"); b.disabled = true;
      if (voice) { await stopVoice(); if (text.isConnected) { text.value = a.text; showMedia(id, $("#work"), true); refresh(); } } else await startVoice(id);
      b.disabled = false; voiceUi();
    };
    $("#done").onclick = () => { a.done = !a.done; save(); if (a.done) return next(); question(); };
    $("#show").onclick = async () => { $("#show").disabled = true; await stopVoice(); if (exam.finished) return; a.shown = true; save(); question(); $(".result").scrollIntoView({ block: "start" }); };
  } else { drawResult($("#result"), id); markInputs($("#work"), x, a); if (a.score === null) score(id); }
  $("#prev").onclick = () => go(exam.pos - 1);
  $("#next").onclick = next;
  $("#finish").onclick = askFinish;
  $("#repeat").onclick = repeat;
  showMedia(id, $("#work"), edit); refresh();
}
document.addEventListener("paste", (e) => {
  const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith("image/"));
  if (files.length && $("#file")) { e.preventDefault(); addImages(exam.order[exam.pos], files); }
});

/* ---------- checking ---------- */
/** Compare each blank with the answers of its own row, in any order. */
function checkBlanks(x, given) {
  const tpl = (h) => { const t = document.createElement("template"); t.innerHTML = h; return $$("tr", t.content); };
  const right = tpl(x.a).map((r) => $$(".ans", r).map((b) => norm(b.textContent).trim())), out = [];
  let k = 0;
  tpl(x.blanks).forEach((r, i) => {
    const pool = [...right[i]];
    $$(".blank", r).forEach(() => {
      const t = norm(given[k++] || "").trim(), j = t.length < 2 ? -1 : pool.findIndex((p) => p === t || ` ${t} `.includes(` ${p} `) || (t.length > 3 && ` ${p} `.includes(` ${t} `)));
      if (j >= 0) pool.splice(j, 1);
      out.push(j >= 0);
    });
  });
  return out;
}
function markInputs(el, x, a) { if (x.blanks) checkBlanks(x, a.blanks).forEach((ok, i) => $$(".blank", el)[i].classList.add(ok ? "yes" : "no")); }

/** Which main ideas appear in the text; ideas the student ticked as "said in my own words" count too. */
const ideas = (x, a) => { const t = norm(a.text); return x.keys.map(([k, alts], i) => [k, alts.some((w) => t.includes(norm(w).trimEnd())) || !!a.said?.includes(i)]); };
/** Backup score without Claude. The idea lists are detailed, so 80% of them is a full answer. */
function estimate(x, a) {
  if (x.blanks) { const r = checkBlanks(x, a.blanks); return Math.round(r.filter(Boolean).length / r.length * FULL); }
  const f = ideas(x, a); return Math.min(FULL, Math.round(f.filter((i) => i[1]).length / (f.length * 0.8) * FULL));
}
/** Scoring by Claude goes through server.py, so it only exists when the site runs on the student's own PC. */
const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
const WHY = {
  online: "This score counts the main ideas found in your answer.",
  login: "Smart scoring is off because Claude is not signed in on this PC, so this score only counts the main ideas.",
  missing: "Smart scoring is off because Claude Code was not found on this PC, so this score only counts the main ideas.",
  limit: "Claude's usage limit is reached, so this score only counts the main ideas.",
  slow: "Claude took too long, so this score only counts the main ideas.",
  failed: "Claude could not be reached, so this score only counts the main ideas.",
};
async function photo(blob) {
  const b = await createImageBitmap(blob), k = Math.min(1, 1400 / Math.max(b.width, b.height)), c = document.createElement("canvas");
  c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height); b.close();
  return c.toDataURL("image/jpeg", 0.85).split(",")[1];
}
const running = new Map();
/** Score one answer out of 10 by its meaning. Repeated calls share the same request. */
function score(id) {
  if (!running.has(id)) running.set(id, work(id).finally(() => running.delete(id)));
  return running.get(id);
}
async function work(id) {
  const own = exam, x = BY_ID[id], a = answerOf(id);
  let media = [];
  try { media = await mediaOf(id); } catch { /* the text can still be graded */ }
  const pics = media.filter((m) => m.type === "image").slice(0, 3);
  let got;
  if (!a.text.trim() && !a.blanks.some((b) => b?.trim()) && !pics.length) got = media.length || a.done ? { score: null, by: "self" } : { score: 0, by: "none" };
  else if (!LOCAL) got = { score: estimate(x, a), by: "ideas", why: "online" };
  else try {
    const images = await Promise.all(pics.map((m) => photo(m.blob)));
    const blanks = x.blanks ? checkBlanks(x, a.blanks).map((_, i) => a.blanks[i] || "") : [];
    const r = await fetch("/api/grade", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, text: a.text.slice(0, 9000), blanks, images }) });
    const d = await r.json();
    got = r.ok ? { score: d.score, by: "claude", good: d.good, missing: d.missing } : { score: estimate(x, a), by: "ideas", why: d.error };
  } catch { got = { score: estimate(x, a), by: "ideas", why: "failed" }; }
  if (own !== exam || a.by === "me") return;
  Object.assign(a, got); save(); update(id);
}
/** Redraw this question's score wherever it is on the screen. */
function update(id) {
  if (exam.finished) { const d = $(`details[data-id="${id}"]`); if (d && $(".result", d)) drawResult($("[data-result]", d), id); if ($("#score")) summary(); }
  else { if (exam.order[exam.pos] === id && $(".result")) drawResult($("#result"), id); showTotal(); }
}
/** Page markup as readable text, one line for each row or point. */
function plain(html) {
  const t = document.createElement("template"); t.innerHTML = html;
  $$(".blank", t.content).forEach((el) => el.replaceWith("____"));
  $$("td,th", t.content).forEach((el) => el.after(" | "));
  $$("p,li,tr,div,br", t.content).forEach((el) => el.after("\n"));
  return t.content.textContent.replace(/[^\S\n]+/g, " ").replace(/ ?\n\s*/g, "\n").trim();
}
/** A message the student can paste into any AI chat to get the meaning scored. */
function aiMessage(x, a, photos) {
  const blanks = x.blanks ? checkBlanks(x, a.blanks).map((_, i) => `Blank ${i + 1}: ${a.blanks[i] || "(empty)"}`) : [];
  const drawing = !x.draw ? "" : photos ? " The question asks for a drawing. I will attach a photo of mine, so score it too." : " The question asks for a drawing, but I have no photo, so score only my text and remind me to practice the drawing.";
  return `Score my answer to this operating systems exam question from 0 to ${FULL}.

I answered from my own understanding, so score the meaning, not the book's words. Don't take marks off for grammar, spelling or simple words. The correct answer has more detail than I need, so look for the main ideas. If the question says to choose some parts, score only that many. Take marks off for main ideas that are missing or wrong.${drawing}

Reply in simple English with: the score out of ${FULL}, what I got right, and what I should add or fix.

QUESTION
${plain(x.q)}${x.blanks ? "\n" + plain(x.blanks) : ""}

CORRECT ANSWER
${plain(x.a)}

MY ANSWER
${[a.text.trim(), ...blanks].filter(Boolean).join("\n")}`;
}
async function copyForAi(id) {
  let photos = 0;
  try { photos = (await mediaOf(id)).filter((m) => m.type === "image").length; } catch { /* the text is enough */ }
  const text = aiMessage(BY_ID[id], answerOf(id), photos);
  try { await navigator.clipboard.writeText(text); toast(`Copied. Paste it into ChatGPT, Gemini or Claude${photos ? " and attach your photo" : ""}, then choose the score here.`); }
  catch { const d = $("#copy"); $("textarea", d).value = text; d.showModal(); $("textarea", d).select(); }
}
function scoreCard(x, a) {
  if (a.score === null && a.by !== "self") return `<div class="grade wait" role="status"><b class="pts">…</b><div><h3>Scoring your answer</h3><p>You can read the correct answer now, or go to the next question.</p></div></div>`;
  const change = `<label class="change">Change my score <select>${a.score === null ? "<option selected disabled>Choose</option>" : ""}${Array.from({ length: FULL + 1 }, (_, i) => `<option ${i === a.score ? "selected" : ""}>${i}</option>`).join("")}</select></label>`;
  if (a.score === null) return `<div class="grade half"><b class="pts">?</b><div><h3>Score yourself</h3><p>There is no written answer to check. Compare what you had in mind, or what you recorded, with the correct answer, then choose a score.</p>${change}</div></div>`;
  const ai = a.by !== "claude" && hasAnswer({ ...a, media: 0 });
  const [, name, tone] = levelOf(a.score);
  const text = a.by === "none" ? "<p>You did not answer this question.</p>" : a.by === "me" ? "<p>You chose this score.</p>" : a.by === "ideas" ? `<p>${WHY[a.why] || WHY.failed}</p>` : `<p data-t="good"></p><p data-t="missing"></p>`;
  const list = a.by === "ideas" && x.keys.length ? `<p><b>Did you say one of these in your own words? Tap it to count it.</b></p><div class="ideas">${ideas(x, a).map(([k, ok], i) => `<button type="button" data-idea="${i}" aria-pressed="${ok}">${k}</button>`).join("")}</div>` : "";
  return `<div class="grade ${tone}"><b class="pts">${a.score}<small>/${FULL}</small></b><div><h3>${a.by === "ideas" && !a.score ? "Check the meaning" : name}</h3>${text}${list}<div class="row">${ai ? `<button class="btn" type="button" data-ai>Check with AI</button>` : ""}${change}</div>${ai ? `<p class="small">Copies the question, the correct answer and your answer. Paste it into any AI chat, then choose the score it gives you.</p>` : ""}</div></div>`;
}
function drawResult(el, id) {
  const x = BY_ID[id], a = answerOf(id);
  el.innerHTML = `<div class="result">${scoreCard(x, a)}<h2>Correct answer</h2><span class="tag">${GROUPS[x.chapter]}</span><div class="ans-body">${x.a}</div></div>`;
  $$("[data-t]", el).forEach((p) => { const t = a[p.dataset.t]; if (t) p.textContent = (p.dataset.t === "good" ? "Right: " : "To add or fix: ") + t; else p.remove(); });
  $$("[data-idea]", el).forEach((b) => (b.onclick = () => {
    const i = Number(b.dataset.idea), said = (a.said ??= []);
    if (said.includes(i)) said.splice(said.indexOf(i), 1); else if (b.getAttribute("aria-pressed") === "false") said.push(i); else return;
    a.score = estimate(x, a); save(); update(id); $(`[data-idea="${i}"]`, el).focus({ preventScroll: true });
  }));
  if ($("[data-ai]", el)) $("[data-ai]", el).onclick = () => copyForAi(id);
  if ($("select", el)) $("select", el).onchange = (e) => { a.score = Number(e.target.value); a.by = "me"; save(); update(id); $("select", el).focus({ preventScroll: true }); };
}
const points = (ids) => ids.reduce((t, id) => t + (exam.answers[id]?.score || 0), 0);
function showTotal() { const ids = exam.order.filter((id) => exam.answers[id]?.shown && exam.answers[id].score !== null); $(".total b").textContent = ids.length ? `${points(ids)}/${ids.length * FULL}` : "–"; }

/* ---------- score ---------- */
async function finish(msg) {
  if (exam.finished) return;
  exam.finished = true; exam.closed = Math.min(Date.now(), exam.end); save();
  $$("dialog[open]").forEach((d) => d.close());
  await stopVoice();
  if (msg) toast(msg);
  results();
}
const percent = (ids) => Math.round(points(ids) / (ids.length * FULL) * 100);
function results() {
  $("#deadline").hidden = true;
  page(`<div class="score" id="score"></div><h2 style="font-size:1.7rem;margin-bottom:6px">Review your answers</h2><p class="soft">Open a question to compare your answer with the correct one.</p>
    ${exam.order.map((id) => `<details data-id="${id}"><summary><span></span></summary><div class="in"></div></details>`).join("")}`);
  $$("details").forEach((d) => {
    const id = d.dataset.id, x = BY_ID[id], t = document.createElement("template"); t.innerHTML = x.q; $$("table", t.content).forEach((e) => e.remove()); $$("li,br", t.content).forEach((e) => e.after(" "));
    const plain = t.content.textContent.replace(/\s+/g, " ").trim();
    $("summary", d).prepend(plain.length > 130 ? plain.slice(0, 130) + "…" : plain);
    d.ontoggle = () => {
      if (!d.open || $(".in", d).childElementCount) return;
      const a = answerOf(id), box = $(".in", d);
      box.innerHTML = `<div class="q">${x.q}</div><div class="lab-t">Your answer</div><div class="mine"></div>${x.blanks ? `<div class="ans-body">${x.blanks}</div>` : ""}<div class="thumbs" data-media="image"></div><div class="thumbs" data-media="audio"></div><div data-result></div>`;
      drawResult($("[data-result]", box), id);
      $(".mine", box).textContent = a.text || (isDone(id) ? "" : "You did not answer this question.");
      $$(".blank", box).forEach((el, k) => { el.value = a.blanks[k] || ""; el.readOnly = true; });
      markInputs(box, x, a); showMedia(id, box, false);
    };
  });
  summary(); scoreRest();
}
/** Score the answers that were written but never checked, a few at a time. */
async function scoreRest() {
  const own = exam, rest = exam.order.filter((id) => answerOf(id).score === null && answerOf(id).by !== "self");
  await Promise.all([0, 1, 2].map(async () => { while (rest.length && own === exam) await score(rest.shift()); }));
}
function summary() {
  const ids = exam.order, pct = percent(ids), wait = ids.filter((id) => answerOf(id).score === null).length;
  localStorage.setItem("os-last", JSON.stringify({ pct, n: ids.length }));
  const again = ids.filter((id) => (answerOf(id).score ?? 0) < 7), mins = Math.max(1, Math.round((exam.closed - exam.start) / 6e4));
  $("#score").innerHTML = `<div class="pct">${pct}%</div><div><h1 style="font-size:2rem">${points(ids)} out of ${ids.length * FULL} points</h1>
    <p class="soft">Time used: ${long(mins)}.${wait ? ` ${wait} answer${wait === 1 ? " is" : "s are"} not scored yet.` : ""}</p>
    <div class="bars">${Object.keys(GROUPS).map((g, i) => { const own = ids.filter((id) => String(BY_ID[id].chapter) === g); if (!own.length) return ""; const p = percent(own); return `<span>${GROUPS[g]}</span><div class="bar"><i style="width:${p}%;background:var(${["--c1", "--c2", "--c3", "--c4", "--gold", "--bad"][i]})"></i></div><b>${p}%</b>`; }).join("")}</div>
    <div class="row">${again.length ? `<button class="btn primary" id="again" type="button">Practice the ${again.length} below 7</button>` : ""}<button class="btn ${again.length ? "" : "primary"}" id="repeat" type="button">Repeat exam</button><button class="btn" id="new" type="button">New exam</button></div></div>`;
  $$("details").forEach((d) => { const v = answerOf(d.dataset.id).score; d.className = v === null ? "" : levelOf(v)[2]; $("summary span", d).textContent = v === null ? "Not scored yet" : `${v}/${FULL}, ${levelOf(v)[1]}`; });
  if (again.length) $("#again").onclick = () => begin(shuffle(again), Math.min(180, Math.max(10, again.length * 3)));
  $("#repeat").onclick = repeat;
  $("#new").onclick = start;
}

if (exam?.finished) results();
else if (exam && Date.now() >= exam.end) finish("Time ran out while the page was closed.");
else start();
