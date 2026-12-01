# CSCA Mathematics practice platform

A static website (works on GitHub Pages) for preparing students for the CSCA Mathematics exam:
48 single-answer questions, 60 minutes, 100 points, no calculator.

- **5 full mock tests** in a computer-based-test interface: timer, answer sheet, flags, crossing out options, autosave, auto-submit, scoring out of 100, review with step-by-step solutions.
- **14 topic practice sets** (20 questions each): check each answer, read the solution, submit.
- **Sign-in by name and class**, progress saved per student, results sent to a Google Sheet.
- **Teacher view** (PIN-protected): per student, per attempt, per question.

## Files
| Path | What it is |
|---|---|
| `index.html` | Home page with all mocks and practice sets |
| `mock.html?n=1` | A mock test (n = 1…5) |
| `practice.html?set=limits` | A practice set (ids in `js/catalog.js`) |
| `teacher.html` | Teacher view |
| `js/csca-store.js` | Sign-in, saved progress, sending results (**paste your Apps Script URL here**) |
| `js/catalog.js` | List of mocks and practice sets |
| `js/mock-engine.js`, `js/practice-engine.js` | Test logic |
| `data/` | Questions, answers and solutions |
| `apps-script/Code.gs` | Google Sheets backend |
| `SETUP.md` | How to connect Google Sheets and publish |

This is an independent practice site, not affiliated with the official CSCA organisers.
