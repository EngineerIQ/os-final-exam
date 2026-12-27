"use strict";
const { items: ITEMS } = window.EXAM;
const BY_ID = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
const GROUPS = { 1: "Chapter 1", 2: "Chapter 2", 3: "Chapter 3", 4: "Chapter 4" };
/** A question that mixes chapters is included only when all its chapters are chosen. */
const fits = (x, groups) => x.chapter.every((c) => groups.includes(String(c)));
const inChapter = (x, g) => x.chapter.includes(Number(g));
const FULL = 10;
const LEVELS = [[9, "Excellent", "good"], [7, "Good", "good"], [5, "Okay", "half"], [1, "Study it again", "miss"], [0, "Not known yet", "miss"]];
const levelOf = (score) => LEVELS.find(([min]) => score >= min);
const MAX_IMAGE = 20 * 1024 * 1024;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const app = $("#app");

/* ---------- language: English text is the key, ar.js holds the Arabic ---------- */
const isAr = () => document.documentElement.lang === "ar";
const T = (text, values = {}) => ((isAr() && window.AR[text]) || text).replace(/\{(\w+)\}/g, (_, k) => values[k]);
/** In Arabic the exam's English question stays visible, because the real exam is in English. */
const questionHtml = (x) => (isAr() ? `<div class="q">${x.qAr}</div><div class="q-en" lang="en" dir="ltr">${x.q}</div>` : `<div class="q">${x.q}</div>`);
const answerHtml = (x) => {
  const own = `<div class="ans-body" lang="en" dir="ltr">${x.a}</div>`;
  return isAr() && x.aAr ? `<div class="ans-body">${x.aAr}</div><details class="in-en"><summary>${T("The answer in English, as you write it in the exam")}</summary><div class="in">${own}</div></details>` : own;
};

/* ---------- saved state: text in localStorage, pictures in IndexedDB ---------- */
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
/** Pick n random questions spread evenly over the chosen chapters, then mix them all. */
function pick(groups, n) {
  const chosen = ITEMS.filter((i) => fits(i, groups)), parts = [...new Set(chosen.map((i) => String(i.chapter)))];
  const spread = parts.flatMap((p) => { const own = shuffle(chosen.filter((i) => String(i.chapter) === p)); return own.map((i, k) => [(k + rand(1000) / 1000) / own.length, i.id]); });
  return shuffle(spread.sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]));
}
const norm = (s) => ` ${s.toLowerCase().replace(/<[^>]+>|&nbsp;/g, " ").replace(/[^a-z0-9]+/g, " ").replace(/\bio\b/g, "i o").trim()} `;
const time = (t) => new Date(t).toLocaleTimeString(isAr() ? "ar-u-nu-latn" : "en-US", { hour: "numeric", minute: "2-digit" });
const long = (min) => {
  const h = Math.floor(min / 60), n = min % 60, whole = [h && `${h} h`, n && `${n} min`].filter(Boolean).join(" ");
  return !isAr() || window.AR[whole] ? T(whole) : h ? T("{h} h {n} min", { h, n }) : T("{n} min", { n });
};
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
const showTheme = () => (themeBtn.textContent = T(document.documentElement.dataset.theme === "dark" ? "Light theme" : "Dark theme"));
themeBtn.onclick = () => { const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = t; localStorage.setItem("os-theme", t); showTheme(); };

/** Text that stays on every page: header, windows and footer. */
function showLanguage() {
  document.title = T("OS Final: test yourself");
  $$("[data-text]").forEach((el) => (el.textContent = T(el.dataset.text)));
  $("#lang").setAttribute("aria-label", T("Language"));
  $$("[data-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === document.documentElement.lang)));
  showTheme();
}
async function setLanguage(l) {
  if (l === document.documentElement.lang) return;
  await stopVoice();
  Object.assign(document.documentElement, { lang: l, dir: l === "ar" ? "rtl" : "ltr" }); localStorage.setItem("os-lang", l);
  showLanguage();
  if ($("#setup")) start(); else if (exam.finished) results(); else resume();
}
$$("[data-lang]").forEach((b) => (b.onclick = () => setLanguage(b.dataset.lang)));

let urls = [];
/** Swap the page content; frees the old picture and sound links. */
/* ---------- pages: home, exam and score have their own address, so a reload or the Back button keeps the right one ---------- */
let routing = false;
function at(name) { if (location.hash !== `#/${name}`) history[routing ? "replaceState" : "pushState"](null, "", `#/${name}`); }
/** Open the page the address asks for. A new visit has no page in its address and opens the home page. */
function route() {
  if (exam && !exam.finished && Date.now() >= exam.end) return finish(T("Time ran out while the page was closed."));
  routing = true;
  if (!exam || !/^#\/(exam|score)$/.test(location.hash)) start(); else if (exam.finished) results(); else resume();
  routing = false;
}
window.onpopstate = async () => { $$("dialog[open]").forEach((d) => d.close()); await stopVoice(); route(); };
function page(html) { urls.forEach(URL.revokeObjectURL); urls = []; app.innerHTML = html; scrollTo(0, 0); app.focus({ preventScroll: true }); }
const link = (blob) => { const u = URL.createObjectURL(blob); urls.push(u); return u; };

/* ---------- start ---------- */
$("#home").onclick = async () => { await stopVoice(); start(); };
function start() {
  at("home");
  const running = exam && !exam.finished;
  const last = JSON.parse(localStorage.getItem("os-last") || "null");
  $("#deadline").hidden = $("#home").hidden = true;
  const radios = (name, list, on) => list.map(([v, t]) => `<label class="pick"><input type="radio" name="${name}" value="${v}" ${v === on ? "checked" : ""}><span>${t}</span></label>`).join("");
  page(`<div class="start"><div>
    <h1>${T("Test yourself before the final")}</h1>
    <p class="lead">${T("The theory questions from your PDF, in a new random order each time. Answer in your own words by typing, speaking, or adding a photo of your drawing. Each answer gets a score out of 10.")}</p>
    <div class="gantt" aria-hidden="true">${Object.keys(GROUPS).map((g, i) => `<span class="k${i + 1}" style="flex:${ITEMS.filter((x) => inChapter(x, g)).length}">${T("Ch {n}", { n: g })}</span>`).join("")}</div>
    <p class="soft small">${last ? T("Last exam: {pct}% on {n} questions.", last) : T("{n} questions in total.", { n: ITEMS.length })}</p>${exam?.finished ? `<p><button class="btn" id="review" type="button">${T("Review your answers")}</button></p>` : ""}
  </div><div>
    ${running ? `<div class="resume row"><p><b>${T("You have an exam running.")}</b><br>${T("It ends at {time}.", { time: time(exam.end) })}</p><div class="row push"><button class="btn" id="ignore" type="button">${T("Ignore")}</button><button class="btn primary" id="resume" type="button">${T("Continue")}</button></div></div>` : ""}
    <form class="setup" id="setup">
      <fieldset><legend>${T("What to include")}</legend>${Object.entries(GROUPS).map(([v, t]) => `<label class="pick"><input type="checkbox" name="g" value="${v}" checked><span>${T(t)}</span></label>`).join("")}</fieldset>
      <fieldset><legend>${T("Questions")}</legend><div id="counts"></div></fieldset>
      <fieldset><legend>${T("Time")}</legend>${radios("t", [30, 60, 90, 120, 180].map((m) => [m, long(m)]), 180)}</fieldset>
      <p id="plan" class="soft"></p>
      <button class="btn primary big">${T("Start exam")}</button>
    </form></div></div>`);
  const form = $("#setup"), groups = () => $$("[name=g]:checked", form).map((x) => x.value);
  const total = () => ITEMS.filter((i) => fits(i, groups())).length;
  const val = (n) => Number($(`[name=${n}]:checked`, form)?.value || 0);
  const counts = () => { const t = total(); $("#counts").innerHTML = radios("n", [[t, T("All {n}", { n: t })], ...[30, 20, 10].filter((n) => n < t).map((n) => [n, n])], t); };
  const plan = () => { const n = val("n"); $("#plan").textContent = n ? T("About {m} min for each question. If you start now, it ends at {time}.", { m: Math.max(1, Math.round(val("t") / n * 10) / 10), time: time(Date.now() + val("t") * 6e4) }) : T("Choose at least one part."); $("button.big", form).disabled = !n; };
  form.onchange = (e) => {
    if (e.target.name === "g") counts();
    if (e.target.name === "n") { const need = val("n") * 3, t = [30, 60, 90, 120, 180].find((x) => x >= need) || 180; $(`[name=t][value="${t}"]`, form).checked = true; }
    plan();
  };
  counts(); plan();
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (running && !(await ask(T("Start a new exam? The answers in the running exam will be deleted."), T("Start new exam")))) return;
    begin(pick(groups(), val("n")), val("t"));
  };
  if (exam?.finished) $("#review").onclick = results;
  if (running) {
    $("#resume").onclick = resume;
    $("#ignore").onclick = async () => {
      if (exam.order.some(isDone) && !(await ask(T("Ignore this exam? Its answers will be deleted."), T("Ignore")))) return;
      store("readwrite", (s) => s.clear()).catch(() => {}); // only old pictures; begin() clears them again and reports problems
      exam = null; localStorage.removeItem("os-exam"); start();
    };
  }
}
function begin(order, minutes) {
  store("readwrite", (s) => s.clear()).catch(() => toast(T("Pictures can't be saved in this browser.")));
  const now = Date.now();
  exam = { id: String(now), order, pos: 0, start: now, end: now + minutes * 6e4, warned: 0, answers: {}, finished: false };
  save(); resume();
}
/** The same questions again, also the ones answered right, in a new order and with the full time. */
async function repeat() {
  if (!(await ask(T("Repeat the exam with the same questions? Your answers and scores from this one will be deleted."), T("Repeat exam")))) return;
  await stopVoice();
  begin(shuffle(exam.order), Math.round((exam.end - exam.start) / 6e4));
}
function resume() { at("exam"); drawDeadline(); question(); }

/* ---------- deadline line ---------- */
function drawDeadline() {
  $("#deadline").hidden = $("#home").hidden = false;
  $("#deadline").innerHTML = `<div class="clock" role="timer"><span></span><small>${T("left")}</small></div><div><div class="track"><div class="left"></div><div class="now"></div><div class="end"></div></div><div class="ends"><span>${T("Started {time}", { time: time(exam.start) })}</span><b id="left"></b><span>${T("Ends at")} <b>${time(exam.end)}</b></span></div></div><div class="total"><b></b><small>${T("your score")}</small></div>`;
  tick();
}
function countLeft() { const n = exam.order.filter((id) => !isDone(id)).length; $("#left").textContent = n === 1 ? T("1 question left") : n ? T("{n} questions left", { n }) : T("All questions answered"); }
function tick() {
  if (!exam || exam.finished || $("#deadline").hidden) return;
  const ms = Math.max(0, exam.end - Date.now()), s = Math.ceil(ms / 1000), used = Math.min(1, 1 - ms / (exam.end - exam.start));
  $("#deadline").dataset.stage = used > 0.85 ? "danger" : used > 0.6 ? "warn" : "ok";
  $(".clock span").textContent = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((x) => String(x).padStart(2, "0")).join(":");
  $(".track .left").style.width = `${100 - used * 100}%`; $(".track .now").style.left = `${used * 100}%`;
  countLeft(); showTotal();
  const level = s <= 60 ? 2 : s <= 600 ? 1 : 0;
  if (level > exam.warned) { exam.warned = level; save(); if (s) toast(level === 2 ? T("Less than 1 minute left.") : T("10 minutes left.")); }
  if (!ms) finish(T("Time is up. Your exam has ended."));
}
setInterval(tick, 500);

/* ---------- voice: speech becomes text in the answer box ---------- */
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
const SPOKEN = { en: "en-US", ar: "ar-IQ" };
const VOICE_ERROR = {
  "not-allowed": "The microphone is blocked. Allow it from the icon beside the address, then try again.",
  "audio-capture": "No microphone was found.",
  network: "Turning speech into text needs internet. Check your connection and try again.",
};
/** Phones repeat words in one long session, so they listen sentence by sentence. */
const ONE_SENTENCE = /Android|iPhone|iPad/.test(navigator.userAgent);
let voice = null;
function startVoice(id, lang) {
  if (!Speech) return toast(T("This browser can't turn speech into text. Open the site in Chrome."));
  const v = (voice = { id, lang, on: true, before: answerOf(id).text.trim(), done: "", now: "", quick: 0, hint: "" }), r = (v.speech = new Speech());
  r.lang = SPOKEN[lang]; r.continuous = !ONE_SENTENCE; r.interimResults = true;
  v.ended = new Promise((ok) => {
    const start = () => { v.began = Date.now(); r.start(); };
    r.onresult = (e) => { v.now = [...e.results].map((x) => x[0].transcript.trim()).filter(Boolean).join(" "); v.hint = ""; writeSpeech(v); };
    r.onerror = (e) => {
      if (e.error === "no-speech") { v.hint = T("No words heard. Speak closer to the microphone."); return voiceUi(); }
      if (e.error === "aborted") return;
      v.on = false; toast(T(VOICE_ERROR[e.error] || "Your speech can't be turned into text right now. Try again, or type your answer."));
    };
    // Chrome ends a session after a silence, so listening starts again until the student presses stop
    r.onend = () => {
      v.done = [v.done, v.now].filter(Boolean).join(" "); v.now = "";
      v.quick = Date.now() - v.began < 400 ? v.quick + 1 : 0;
      if (v.on && v.quick < 4) { try { return start(); } catch { /* the microphone is busy: stop below */ } }
      if (v.on) toast(T("Your speech can't be turned into text right now. Try again, or type your answer."));
      if (voice === v) voice = null;
      ok(); voiceUi();
    };
    start();
  });
  voiceUi();
}
/** Show the words in the answer box while the student is speaking. */
function writeSpeech(v) {
  const a = answerOf(v.id), said = [v.done, v.now].filter(Boolean).join(" ");
  a.text = [v.before, said].filter(Boolean).join("\n"); save();
  const el = $("#text");
  if (el && exam.order[exam.pos] === v.id) { el.value = a.text; el.scrollTop = el.scrollHeight; refresh(); }
  voiceUi();
}
/** Stop listening and wait a moment for the last words. */
async function stopVoice() {
  const v = voice; if (!v) return;
  v.on = false; v.speech.stop();
  await Promise.race([v.ended, new Promise((ok) => setTimeout(ok, 2000))]);
  if (voice === v) { v.speech.onresult = null; v.speech.abort(); voice = null; }
}
function voiceUi() {
  if (!$("[data-speak]")) return;
  for (const b of $$("[data-speak]")) {
    const on = voice?.lang === b.dataset.speak;
    b.textContent = on ? T("Stop") : T(b.dataset.speak === "ar" ? "Speak in Arabic" : "Speak in English"); b.classList.toggle("rec", on); b.disabled = !!voice && !on;
  }
  $("#text").readOnly = !!voice; // typing and listening at the same time would overwrite each other
  $(".live").textContent = voice ? voice.hint || T("Listening. Your words appear in the answer box.") : "";
}

/* ---------- question ---------- */
/** The next question, or the first one without an answer after the last. */
function next() {
  if (exam.pos < exam.order.length - 1) return go(exam.pos + 1);
  const open = exam.order.findIndex((id) => !isDone(id));
  if (open < 0 || open === exam.pos) return askFinish();
  toast(T("That was the last one. Back to a question you skipped.")); return go(open);
}
async function askFinish() {
  const left = exam.order.filter((q) => !isDone(q)).length;
  if (await ask(left ? T("Questions with no answer yet: {n}. Finish the exam now?", { n: left }) : T("Finish the exam and see your score?"), T("Finish exam"))) finish();
}
async function showMedia(id, el, edit) {
  let list = [];
  try { list = await mediaOf(id); } catch { toast(T("Saved pictures could not be opened.")); }
  if (!el.isConnected) return;
  const spot = $("[data-media=image]", el); spot.innerHTML = "";
  for (const m of list.filter((x) => x.type === "image")) {
    const d = document.createElement("div"); d.className = "thumb";
    d.innerHTML = `<button class="view" type="button"><img alt="${T("Your picture")}"></button>`;
    $("img", d).src = link(m.blob);
    $(".view", d).onclick = () => { $("#zoom img").src = $("img", d).src; $("#zoom").showModal(); };
    if (edit) { const x = document.createElement("button"); x.type = "button"; x.className = "rm"; x.textContent = T("Remove"); x.onclick = async () => { await store("readwrite", (s) => s.delete(m.key)); answerOf(id).media--; save(); d.remove(); refresh(); }; d.append(x); }
    spot.append(d);
  }
}
async function addImages(id, files) {
  for (const f of files) {
    if (!f.type.startsWith("image/")) { toast(T("Please choose a picture file.")); continue; }
    if (f.size > MAX_IMAGE) { toast(T("That picture is too big. The limit is 20 MB.")); continue; }
    try { await createImageBitmap(f).then((b) => b.close()); } catch { toast(T("This picture can't be opened. Use JPG or PNG.")); continue; }
    try { await addMedia(id, "image", f); } catch { toast(T("The picture could not be saved.")); }
  }
  if (exam.order[exam.pos] === id && $("#work")) { showMedia(id, $("#work"), true); refresh(); }
}
function refresh() { countLeft(); showTotal(); }
async function go(i) { await stopVoice(); if (exam.finished) return; exam.pos = i; save(); question(); }

/** Clear only this question, so the student can answer it again. The rest of the exam stays as it is. */
async function repeatQuestion(id) {
  try { const old = await mediaOf(id); await store("readwrite", (s) => { old.forEach((m) => s.delete(m.key)); return {}; }); } catch { toast(T("Saved pictures could not be opened.")); }
  running.delete(id); delete exam.answers[id]; save(); question();
}

function question() {
  const id = exam.order[exam.pos], x = BY_ID[id], a = answerOf(id), edit = !a.shown;
  const picture = x.draw ? T("This question asks for a drawing. Draw it on paper and add a photo.") : T("Add a photo of your paper if you wrote or drew the answer.");
  page(`<section class="card exam">
    ${questionHtml(x)}
    <div id="work">
      ${x.blanks ? `<div class="ans-body" id="blanks" lang="en" dir="ltr">${x.blanks}</div>` : ""}
      <label class="lab-t" for="text">${x.blanks ? T("Notes (optional)") : T("Your answer")}</label>
      <textarea id="text" dir="auto" ${edit ? "" : "readonly"} placeholder="${edit ? T("Write what you understand, in your own words. You can also say it with the buttons below.") : T("No written answer")}"></textarea>
      <div class="media">
        <div class="box ${x.draw && edit ? "want" : ""}" id="drop"><h3>${T("Picture")}</h3>${edit ? `<p>${picture} ${T("You can also drop it here or paste it.")}</p><input type="file" id="file" accept="image/*" multiple hidden><button class="btn" id="choose" type="button">${T("Add picture")}</button>` : ""}<div class="thumbs" data-media="image"></div></div>
        ${edit ? `<div class="box"><h3>${T("Voice")}</h3><p>${T("Say your answer, and your words are written in the answer box. Chrome uses Google's speech service for this.")}</p><div class="row"><button class="btn" data-speak="en" type="button"></button><button class="btn" data-speak="ar" type="button"></button></div><p class="live" role="status"></p></div>` : ""}
      </div>
    </div>
    <div id="result"></div>
    <div class="row nav"><button class="btn" id="prev" type="button" ${exam.pos ? "" : "disabled"}>${T("Previous")}</button><button class="btn ${edit ? "" : "primary"}" id="next" type="button">${T("Next")}</button><button class="btn" id="finish" type="button">${T("Finish exam")}</button>${edit ? "" : `<button class="btn" id="redo" type="button">${T("Repeat question")}</button>`}${edit ? `<button class="btn push" id="done" type="button" aria-pressed="${a.done}">${a.done ? T("Marked as answered") : T("Mark as answered")}</button><button class="btn primary" id="show" type="button">${T("Show answer")}</button>` : `<button class="btn push" id="correct" type="button"></button>`}</div>
  </section>`);
  const text = $("#text"); text.value = a.text;
  text.oninput = () => { a.text = text.value; save(); refresh(); };
  $$("#work .blank").forEach((el, i) => { el.value = a.blanks[i] || ""; el.readOnly = !edit; el.setAttribute("aria-label", T("Blank {n}", { n: i + 1 })); el.oninput = () => { a.blanks[i] = el.value; save(); refresh(); }; });
  if (edit) {
    const drop = $("#drop"), file = $("#file");
    $("#choose").onclick = () => file.click();
    file.onchange = () => addImages(id, [...file.files]);
    drop.ondragover = (e) => { e.preventDefault(); drop.classList.add("over"); };
    drop.ondragleave = () => drop.classList.remove("over");
    drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove("over"); addImages(id, [...e.dataTransfer.files]); };
    $$("[data-speak]").forEach((b) => (b.onclick = () => (voice ? stopVoice() : startVoice(id, b.dataset.speak))));
    voiceUi();
    $("#done").onclick = () => { a.done = !a.done; save(); if (a.done) return next(); question(); };
    $("#show").onclick = async () => { $("#show").disabled = true; await stopVoice(); if (exam.finished) return; a.shown = true; save(); question(); $(".result").scrollIntoView({ block: "start" }); };
  } else { drawResult($("#result"), id); markInputs($("#work"), x, a); if (a.score === null) score(id); $("#correct").onclick = () => toggleCorrect(id); $("#redo").onclick = () => repeatQuestion(id); correctUi(a); }
  $("#prev").onclick = () => go(exam.pos - 1);
  $("#next").onclick = next;
  $("#finish").onclick = askFinish;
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
  online: "This score counts the main ideas found in your answer. It only looks for English words.",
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
    const r = await fetch("/api/grade", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, text: a.text.slice(0, 9000), blanks, images, lang: document.documentElement.lang }) });
    const d = await r.json();
    got = r.ok ? { score: d.score, by: "claude", good: d.good, missing: d.missing } : { score: estimate(x, a), by: "ideas", why: d.error };
  } catch { got = { score: estimate(x, a), by: "ideas", why: "failed" }; }
  if (own !== exam || exam.answers[id] !== a || a.by === "me") return; // the question may have been repeated meanwhile
  Object.assign(a, got); save(); update(id);
}
/** The student says the answer was right: full marks. Pressing again brings the earlier score back. */
const isCorrect = (a) => a.by === "me" && a.score === FULL;
function toggleCorrect(id) {
  const a = answerOf(id);
  if (isCorrect(a)) { Object.assign(a, a.earlier || { score: null, by: "" }); delete a.earlier; }
  else { a.earlier = { score: a.score, by: a.by }; a.score = FULL; a.by = "me"; }
  save(); update(id);
  if (a.score === null && a.by !== "self") score(id);
}
function correctUi(a) {
  const b = $("#correct"); if (!b) return;
  b.textContent = T(isCorrect(a) ? "Marked as correct" : "Mark as correct"); b.setAttribute("aria-pressed", String(isCorrect(a))); b.classList.toggle("right", isCorrect(a));
}
/** Redraw this question's score wherever it is on the screen. */
function update(id) {
  if (exam.finished) { const d = $(`details[data-id="${id}"]`); if (d && $(".result", d)) drawResult($("[data-result]", d), id); if ($("#score")) summary(); }
  else { if (exam.order[exam.pos] === id && $(".result")) { drawResult($("#result"), id); correctUi(answerOf(id)); } showTotal(); }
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

Reply in ${isAr() ? "simple Arabic, but keep the technical terms in English," : "simple English"} with: the score out of ${FULL}, what I got right, and what I should add or fix.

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
  try { await navigator.clipboard.writeText(text); toast(T(photos ? "Copied. Paste it into ChatGPT, Gemini or Claude and attach your photo, then choose the score here." : "Copied. Paste it into ChatGPT, Gemini or Claude, then choose the score here.")); }
  catch { const d = $("#copy"); $("textarea", d).value = text; d.showModal(); $("textarea", d).select(); }
}
function scoreCard(x, a) {
  if (a.score === null && a.by !== "self") return `<div class="grade wait" role="status"><b class="pts">…</b><div><h3>${T("Scoring your answer")}</h3><p>${T("You can read the correct answer now, or go to the next question.")}</p></div></div>`;
  const change = `<label class="change">${T("Change my score")} <select>${a.score === null ? `<option selected disabled>${T("Choose")}</option>` : ""}${Array.from({ length: FULL + 1 }, (_, i) => `<option ${i === a.score ? "selected" : ""}>${i}</option>`).join("")}</select></label>`;
  if (a.score === null) return `<div class="grade half"><b class="pts">?</b><div><h3>${T("Score yourself")}</h3><p>${T("There is no written answer to check. Compare what you had in mind with the correct answer, then choose a score.")}</p>${change}</div></div>`;
  const ai = a.by !== "claude" && hasAnswer({ ...a, media: 0 });
  const [, name, tone] = levelOf(a.score);
  const text = a.by === "none" ? `<p>${T("You did not answer this question.")}</p>` : a.by === "me" ? `<p>${T("You chose this score.")}</p>` : a.by === "ideas" ? `<p>${T(WHY[a.why] || WHY.failed)}</p>` : `<p data-t="good"></p><p data-t="missing"></p>`;
  const list = a.by === "ideas" && x.keys.length ? `<p><b>${T("Did you say one of these in your own words? Tap it to count it.")}</b></p><div class="ideas">${ideas(x, a).map(([k, ok], i) => `<button type="button" data-idea="${i}" lang="en" dir="ltr" aria-pressed="${ok}">${k}</button>`).join("")}</div>` : "";
  return `<div class="grade ${tone}"><b class="pts">${a.score}<small>/${FULL}</small></b><div><h3>${T(a.by === "ideas" && !a.score ? "Check the meaning" : name)}</h3>${text}${list}<div class="row">${ai ? `<button class="btn" type="button" data-ai>${T("Check with AI")}</button>` : ""}${change}</div>${ai ? `<p class="small">${T("Copies the question, the correct answer and your answer. Paste it into any AI chat, then choose the score it gives you.")}</p>` : ""}</div></div>`;
}
function drawResult(el, id) {
  const x = BY_ID[id], a = answerOf(id);
  el.innerHTML = `<div class="result">${scoreCard(x, a)}<h2>${T("Correct answer")}</h2><span class="tag">${x.chapter.length > 1 ? T("Chapters {list}", { list: x.chapter.join(isAr() ? "، " : ", ") }) : T(GROUPS[x.chapter[0]])}</span>${answerHtml(x)}</div>`;
  $$("[data-t]", el).forEach((p) => { const t = a[p.dataset.t]; if (t) p.textContent = T(p.dataset.t === "good" ? "Right: " : "To add or fix: ") + t; else p.remove(); });
  $$("[data-idea]", el).forEach((b) => (b.onclick = () => {
    const i = Number(b.dataset.idea), said = (a.said ??= []);
    if (said.includes(i)) said.splice(said.indexOf(i), 1); else if (b.getAttribute("aria-pressed") === "false") said.push(i); else return;
    a.score = estimate(x, a); save(); update(id); $(`[data-idea="${i}"]`, el).focus({ preventScroll: true });
  }));
  if ($("[data-ai]", el)) $("[data-ai]", el).onclick = () => copyForAi(id);
  if ($("select", el)) $("select", el).onchange = (e) => { a.score = Number(e.target.value); a.by = "me"; delete a.earlier; save(); update(id); $("select", el).focus({ preventScroll: true }); };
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
  at("score");
  $("#deadline").hidden = true; $("#home").hidden = false;
  page(`<div class="score" id="score"></div><h2 style="font-size:1.7rem;margin-bottom:6px">${T("Review your answers")}</h2><p class="soft">${T("Open a question to compare your answer with the correct one.")}</p>
    ${exam.order.map((id) => `<details data-id="${id}"><summary><span></span></summary><div class="in"></div></details>`).join("")}`);
  $$("details[data-id]").forEach((d) => {
    const id = d.dataset.id, x = BY_ID[id], t = document.createElement("template"); t.innerHTML = isAr() ? x.qAr : x.q; $$("table", t.content).forEach((e) => e.remove()); $$("li,br", t.content).forEach((e) => e.after(" "));
    const plain = t.content.textContent.replace(/\s+/g, " ").trim();
    $("summary", d).prepend(plain.length > 130 ? plain.slice(0, 130) + "…" : plain);
    d.ontoggle = () => {
      if (!d.open || $(".in", d).childElementCount) return;
      const a = answerOf(id), box = $(".in", d);
      box.innerHTML = `${questionHtml(x)}<div class="lab-t">${T("Your answer")}</div><div class="mine" dir="auto"></div>${x.blanks ? `<div class="ans-body" lang="en" dir="ltr">${x.blanks}</div>` : ""}<div class="thumbs" data-media="image"></div><div data-result></div>`;
      drawResult($("[data-result]", box), id);
      $(".mine", box).textContent = a.text || (isDone(id) ? "" : T("You did not answer this question."));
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
  $("#score").innerHTML = `<div class="pct">${pct}%</div><div><h1 style="font-size:2rem">${T("{a} out of {b} points", { a: points(ids), b: ids.length * FULL })}</h1>
    <p class="soft">${T("Time used: {time}.", { time: long(mins) })}${wait ? " " + T("Answers not scored yet: {n}.", { n: wait }) : ""}</p>
    <div class="bars">${Object.keys(GROUPS).map((g, i) => { const own = ids.filter((id) => inChapter(BY_ID[id], g)); if (!own.length) return ""; const p = percent(own); return `<span>${T(GROUPS[g])}</span><div class="bar"><i style="width:${p}%;background:var(${["--c1", "--c2", "--c3", "--c4"][i]})"></i></div><b>${p}%</b>`; }).join("")}</div>
    <div class="row">${again.length ? `<button class="btn primary" id="again" type="button">${T("Practice the {n} below 7", { n: again.length })}</button>` : ""}<button class="btn ${again.length ? "" : "primary"}" id="repeat" type="button">${T("Repeat exam")}</button><button class="btn" id="new" type="button">${T("New exam")}</button></div></div>`;
  $$("details[data-id]").forEach((d) => { const v = answerOf(d.dataset.id).score; d.className = v === null ? "" : levelOf(v)[2]; $("summary span", d).textContent = v === null ? T("Not scored yet") : `${v}/${FULL}, ${T(levelOf(v)[1])}`; });
  if (again.length) $("#again").onclick = () => begin(shuffle(again), Math.min(180, Math.max(10, again.length * 3)));
  $("#repeat").onclick = repeat;
  $("#new").onclick = start;
}

if (!LOCAL) $("#local-note").remove();
showLanguage();
route();
