# PureCut

Repository: https://github.com/hussainhht/PureCut, supplied by the owner on 2026-12-28. Evidence cut: `main` at `f9dae00`. **VERIFIED** = read in code or docs, or run here. **STATED** = the repo's own measurement, not repeated here.

## Identity

- VERIFIED: public, Apache-2.0, 7 commits by `hussainali7`, 26–27 Dec 2026. No other author. Small parts are adapted from PureFrame (MIT); see `THIRD_PARTY_NOTICES.md`.
- VERIFIED: an Agent Skill plus a local engine that makes a family-friendly copy of a film. Works with Claude Code, Codex, OpenCode and Gemini CLI, or from the command line. The original is only read. The engine uploads nothing.
- OPEN: how much of the code an AI wrote. The repo has an `AGENTS.md` and no co-author lines, so nothing is claimed on the page. Ask the owner.

## How it works

- Analyse (shots, pictures, speech, subtitles) → `signals/*.json` → planner with the content policy → `edl.json` → FFmpeg → check → report (`docs/ARCHITECTURE.md`).
- First pass: two pictures a second through three fast models. Close look: five a second, each person alone. No model decides alone.
- Errors hide more, not less. Every result is stored, so a run can be resumed.
- Review Studio: plain ES modules, served by Python on 127.0.0.1. A verdict becomes a task for an agent.

## Measurements (`docs/RESEARCH.md`, STATED)

| What | Result | Conditions |
|---|---|---|
| Sound against picture after cuts | within 5 ms | generated videos |
| Words written wrong | English 6.5%, Arabic 16%, Hindi 27% | first 20 FLEURS clips per language |
| The Kiss (1896) | found in both versions | |
| Tears of Steel | 8 false alarms for gore, then 0 | the film was used to correct them |
| One-hour episode | about 1 h 50 min | Ryzen 7 5700U laptop, no usable GPU |
| Nudity, explicit scenes | not measured | |

## Run here on 2026-12-28

- A reel of 3:03 (Tears of Steel, The Kiss, the Sintel trailer) with `purecut edit`: 8 decisions. The kiss (0.91), three swear words (beeped, starred in the subtitle), and one false alarm for gore in the last second of The Kiss (0.73). The false alarm was rejected with `purecut review --reject` and the copy made again. The checks passed on the first copy.
- **Defect found in PureCut:** with the default blur, a large hidden area shows green bars. FFmpeg's `gblur` corrupts very narrow planes. `render.py` guards against that, but by the width of the brightness plane; the colour planes are half as wide. Reproduced with FFmpeg 7.1.1: 36×24 shows the bars, 72×48 does not. Likely fix in `src/purecut/adapters/ffmpeg/render.py`, `_blur`: `factor = max(4, math.ceil(64 / bw))` instead of `32 / bw`. PureCut was not changed. The footage uses its own `--blur-style pixelate`, which has no such problem.

## Rights

The owner's screenshots show Game of Thrones. It is not used. The Kiss is in the public domain; Tears of Steel and Sintel are © Blender Foundation, CC BY 3.0, credited. No sound is published.
