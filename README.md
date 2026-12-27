<div align="center">

<img src="logo.svg" alt="OS Final Exam logo" width="120">

# OS Final Exam
### Operating Systems · Theory Practice Exam with Answers and Scores

A free website for students: get random questions, answer in your own words, and see the correct answer and your score out of 10.

**[Open the website](https://engineeriq.github.io/os-final-exam/)** · English · Arabic

![HTML](https://img.shields.io/badge/HTML-5-E34F26?logo=html5&logoColor=white)
![CSS](https://img.shields.io/badge/CSS-3-1572B6)
![JavaScript](https://img.shields.io/badge/JavaScript-no%20framework-F7DF1E?logo=javascript&logoColor=black)
![Dependencies](https://img.shields.io/badge/dependencies-none-2f5bea)
[![License](https://img.shields.io/badge/license-MIT-007a58)](LICENSE)

</div>

---

## Overview

| | |
|---|---|
| **For** | Students preparing for an Operating Systems final exam |
| **Content** | 52 theory questions, chapters 1 to 4 (up to 4.8 Paging) |
| **Languages** | English (default) and Arabic (right-to-left) |
| **Themes** | Light (default) and dark |
| **Devices** | Phone, tablet and computer |
| **Privacy** | No accounts, no ads, no tracking. Answers stay in your browser |

---

## Features

| Feature | What it does |
|---|---|
| **All questions** | Every question in chapter order, labeled CH1 to CH4. Press the arrow to see its answer |
| **Random exam** | A new order every time, with no question numbers, so you can't remember an answer by its place |
| **Deadline line** | Shows the time left, the exact end time and the questions left. It goes from green to orange to red |
| **Voice** | Say the answer in English or Arabic, and your words are written in the answer box |
| **Score** | Out of 10 for each answer, and a percentage for each chapter |
| **Mark as correct** | Gives full marks when your answer was right in your own words |
| **Check with AI** | Copies the question and both answers, ready to paste into any AI chat |
| **Repeat** | Answer one question again, repeat the whole exam at the end, or practice only the questions below 7 |
| **Saved progress** | A reload keeps you on the same question, with your answers and the time left. **Home** leaves the exam, and **Continue** returns to it |

---

## Questions

| Part | Topics | Questions |
|---|---|---|
| **Chapter 1** | Introduction, OS services and system calls | 15 |
| **Chapter 2** | Processes | 11 |
| **Chapter 3** | CPU scheduling (theory) | 11 |
| **Chapter 4** | Main memory, up to 4.8 Paging | 11 |
| **Mixed** | Questions that join several chapters | 4 |

A mixed question appears when all of its chapters are chosen. To practice the scheduling calculations, use [CPU Scheduling Practice](https://engineeriq.github.io/cpu-scheduling-practice/).

---

## How to Use It

1. Choose the chapters, the number of questions and the time, then press **Start exam**.
2. Answer in your own words. Type, or press a microphone button and speak. For a drawing question, draw on paper and compare.
3. Press **Show answer** to see the correct answer and your score. If yours was right, press **Mark as correct**. If you only thought about the answer, press **Mark as answered**.
4. Press **Finish exam** to see your result for each chapter and review every answer. **Cancel exam** deletes the exam and returns to the home page, with no score.

---

## How the Score Works

| Case | Score |
|---|---|
| **Written or spoken answer** | The website looks for the main ideas in your text, in English |
| **The card is blue: Check the meaning** | Few of the expected words were found. It does not mean your answer is wrong |
| **You said an idea in your own words** | Tap the idea to count it |
| **You want the meaning checked** | Press **Check with AI**, paste the text into any AI chat, then enter the score it gives you. It works for answers in Arabic too |
| **Fill in the blanks** | Each blank is compared with the correct answer |
| **You disagree** | Press **Mark as correct** for full marks, or choose another score |

If your lecturer says something different, follow your lecturer.

---

## Project Structure

```
.
├── index.html          # page, footer and windows
├── style.css           # themes, phone layout, right-to-left
├── app.js              # exam, timer, voice and scores
├── ar.js               # Arabic text of the buttons and messages
├── data.js             # questions and answers in both languages
├── figures/            # course drawings
├── logo.svg
├── CLAUDE.md           # notes for working on the code with Claude Code
├── server.py           # small local server with optional AI scoring
└── Start Exam.bat      # starts the server on Windows
```

---

## Getting Started

> Requirements: **Python 3.9+**. Nothing else to install.

```bash
# Run the website (http://localhost:8090)
python server.py
```

On Windows you can also double-click `Start Exam.bat`.

**Optional AI scoring:** on your own computer, [Claude Code](https://code.claude.com/docs) can score the meaning of your answers with your own account. Sign in once with `claude auth login`. Your answers are then sent to Claude.

---

## Privacy and Security

- No accounts, no ads and no visitor tracking.
- Answers are saved only in the visitor's own browser. Starting a new exam deletes the old ones.
- The voice buttons send the sound to the browser's speech service, to turn it into text. The website does not keep the sound.
- **Check with AI** only copies text. The visitor chooses where to paste it.
- The site is hosted on GitHub Pages, so GitHub may record technical data such as IP addresses.

---

## License

The code is under the [MIT License](LICENSE): you may use, change and share it if you keep the copyright notice.

The license does not cover the course content: the questions and answers in `data.js`, and the drawings in `figures/`. The GitHub logo in the footer belongs to GitHub.
