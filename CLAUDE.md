# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A practice exam for an Operating Systems course: 52 theory questions, English and Arabic. Plain HTML, CSS and JavaScript with no framework, no dependencies and no build step for the page itself. GitHub Pages publishes the root of `main`, so **a push to `main` is a release**.

Live site: https://engineeriq.github.io/os-final-exam/

## Commands

```bash
python server.py            # local site at http://localhost:8090 (optional: another port as an argument)
node --check app.js         # syntax check; also run it for ar.js
```

There is no linter and no test suite in the repository. Check changes in a browser, in both languages, both themes, and at phone width (390 px).

The questions are generated outside this repository, in a sibling folder `../source` that exists only on the author's PC:

```powershell
cd ../source; $env:PYTHONUTF8 = 1; python build_site.py    # rewrites data.js and figures/
```

Restart `server.py` after `data.js` changes, because it reads the questions once at startup.

## Architecture

**Two ways to run, one code base.** `LOCAL` in `app.js` is true only on localhost. There, answers go to `POST /api/grade` in `server.py`, which runs the user's own `claude` CLI and returns a score by meaning. On GitHub Pages there is no server, so `estimate()` counts the main ideas (`keys` in `data.js`), and "Check with AI" copies a prompt for any chat. If the CLI fails, the local site falls back to `estimate()` too, and `WHY` explains the reason.

**Script order matters:** `data.js` (`window.EXAM`), then `ar.js` (`window.AR`), then `app.js`.

**State.** One global `exam` object, saved to localStorage as `os-exam` on every change. It holds the question order, the end time and the answers by question id. `answer.by` says where a score came from: `claude`, `ideas`, `me` (chosen by the student), `none` (no answer) or `self` (waiting for the student to choose). A low `ideas` score is shown in a neutral color, never red, because counting words can't prove an answer wrong. A score with `by: "me"` must never be overwritten by automatic scoring.

**Pages.** `start()`, `list()`, `resume()` and `results()` draw home, all questions, exam and score into `#app`. Each sets its own hash (`#/home`, `#/questions`, `#/exam`, `#/score`) through `at()`, and `route()` picks the page after a reload or the Back button. Anything that leaves a question must `await stopVoice()` first, so the last spoken words are saved.

**Languages.** The English sentence is the key: `T("text {n}", { n })` looks it up in `ar.js`, and fixed text in `index.html` uses `data-text`. Changing an English sentence means changing its key in `ar.js` as well; a missing key silently shows English. Question content has its own fields, `qAr` and `aAr`. `aAr` is null for fill-in-the-blank questions, which stay in English. In Arabic, the English question stays visible because the real exam is in English. Use logical CSS properties (`margin-inline-start`), and keep drawings and the deadline line left to right.

**Voice.** Speech recognition writes straight into the answer box; no sound is recorded. Phones use one session per sentence (`ONE_SENTENCE`), because they repeat words in long sessions.

**Local server.** `server.py` serves only the files in the `PUBLIC` pattern and only to localhost addresses. A new file that the page loads must be added to `PUBLIC`, or it returns 404 locally while working online.

## Rules of this project

- Before every push that changes `app.js`, `ar.js`, `data.js` or `style.css`, raise the number in all four `?v=` addresses in `index.html`. Browsers keep these files for 10 minutes, and an old script with a new page breaks the site.
- Never edit `data.js` or `figures/` by hand; the next build overwrites them.
- `item.chapter` is a list. A question that mixes chapters appears only when all of them are chosen.
- Do not show question numbers or ids anywhere, including the address. Students must not remember an answer by its place. The only label is the chapter, also on the All questions page, which is the one place with a fixed order.
- Theory only: no scheduling calculations and no C++ questions.
- Students answer in their own words. Scoring is about meaning, never about spelling or matching the book.
- No emojis in the interface.
- The MIT license covers the code, not the course content in `data.js` and `figures/`.
