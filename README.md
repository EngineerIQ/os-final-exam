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
| **Random exam** | A new order every time, with no question numbers, so you can't remember an answer by its place |
| **Deadline line** | Shows the time left, the exact end time and the questions left. It goes from green to orange to red |
| **Voice** | Explain the answer out loud, and your words become text |
| **Picture** | Add a photo of your drawing and compare it with the correct one |
| **Score** | Out of 10 for each answer, and a percentage for each chapter |
| **Check with AI** | Copies the question and both answers, ready to paste into any AI chat |
| **Repeat** | Do the whole exam again, or only the questions below 7 |

---

## Questions

| Part | Topics | Questions |
|---|---|---|
| **Chapter 1** | Introduction, OS services and system calls | 15 |
| **Chapter 2** | Processes | 11 |
| **Chapter 3** | CPU scheduling (theory) | 11 |
| **Chapter 4** | Main memory, up to 4.8 Paging | 11 |
| **Predicted final** | Mixed questions from all chapters | 4 |

The predicted questions are guesses, not real exam questions. To practice the scheduling calculations, use [CPU Scheduling Practice](https://engineeriq.github.io/cpu-scheduling-practice/).

---

## How to Use It

1. Choose the chapters, the number of questions and the time, then press **Start exam**.
2. Answer in your own words. Type, record your voice, or add a photo of your drawing.
3. Press **Show answer** to see the correct answer and your score. If you only thought about the answer, press **Mark as answered**.
4. Press **Finish exam** to see your result for each chapter and review every answer.

---

## How the Score Works

| Case | Score |
|---|---|
| **Written or spoken answer** | The website looks for the main ideas in your text, in English |
| **You said an idea in your own words** | Tap the idea to count it |
| **You want the meaning checked** | Press **Check with AI**, paste the text into any AI chat, then enter the score it gives you. It works for answers in Arabic too |
| **Fill in the blanks** | Each blank is compared with the correct answer |
| **You disagree** | Change the score yourself |

If your lecturer says something different, follow your lecturer.

---

## Project Structure

```
.
├── index.html          # page, footer and windows
├── style.css           # themes, phone layout, right-to-left
├── app.js              # exam, timer, voice, pictures and scores
├── ar.js               # Arabic text of the buttons and messages
├── data.js             # questions and answers in both languages
├── figures/            # course drawings
├── logo.svg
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

**Optional AI scoring:** on your own computer, [Claude Code](https://code.claude.com/docs) can score the meaning of your answers with your own account. Sign in once with `claude auth login`. Your answers and photos are then sent to Claude.

---

## Privacy and Security

- No accounts, no ads and no visitor tracking.
- Answers, photos and recordings are saved only in the visitor's own browser. Starting a new exam deletes the old ones.
- The voice button may send the sound to the browser's speech service, to turn it into text.
- **Check with AI** only copies text. The visitor chooses where to paste it.
- The site is hosted on GitHub Pages, so GitHub may record technical data such as IP addresses.

---

## License

The code is under the [MIT License](LICENSE): you may use, change and share it if you keep the copyright notice.

The license does not cover the course content: the questions and answers in `data.js`, and the drawings in `figures/`. The GitHub logo in the footer belongs to GitHub.

---

<div align="center">

**This project is open source: [EngineerIQ on GitHub](https://github.com/EngineerIQ)**

</div>
